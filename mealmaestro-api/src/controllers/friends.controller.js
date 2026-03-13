const { Op, fn, col, literal } = require('sequelize');
const { v4: uuidv4 } = require('uuid');
const { sequelize, User, UserProfile, Friendship, RecipeInvitation, Recipe, RecipeIngredient, RecipeStep, Ingredient, Household } = require('../models');
const { catchAsync, ApiError } = require('../utils');
const { parseJsonSafely, computeNutritionPerServingFromIngredients } = require('../services/recipe/recipeLogic.service');
const { duplicateImageFile } = require('../services/recipe/recipeImage.service');

// ----------------------------------------------------------------
// 1. searchUsers — GET /users/search?q=
// ----------------------------------------------------------------
const searchUsers = catchAsync(async (req, res) => {
    const { q } = req.query;
    if (!q || q.trim().length < 2) {
        throw ApiError.badRequest('Le terme de recherche doit comporter au moins 2 caractères');
    }

    const currentUserId = req.user.id;

    const users = await User.findAll({
        where: {
            id: { [Op.ne]: currentUserId },
            [Op.or]: [
                { email: q.trim() },
                { name: { [Op.like]: `%${q.trim()}%` } }
            ]
        },
        attributes: ['id', 'name', 'email', 'avatar_url'],
        limit: 20
    });

    // Récupère les friendships existantes avec ces utilisateurs
    const userIds = users.map(u => u.id);
    if (userIds.length === 0) {
        return res.json({ success: true, data: [] });
    }
    const friendships = await Friendship.findAll({
        where: {
            [Op.or]: [
                { requester_id: currentUserId, receiver_id: { [Op.in]: userIds } },
                { receiver_id: currentUserId, requester_id: { [Op.in]: userIds } }
            ]
        }
    });

    const friendshipMap = {};
    for (const f of friendships) {
        const otherId = f.requester_id === currentUserId ? f.receiver_id : f.requester_id;
        friendshipMap[otherId] = { id: f.id, status: f.status, isRequester: f.requester_id === currentUserId };
    }

    const result = users.map(u => ({
        id: u.id,
        name: u.name,
        email: u.email,
        avatar_url: u.avatar_url,
        friendship: friendshipMap[u.id] || null
    }));

    res.json({ success: true, data: result });
});

// ----------------------------------------------------------------
// 2. getFriends — GET /users/me/friends
// ----------------------------------------------------------------
const getFriends = catchAsync(async (req, res) => {
    const currentUserId = req.user.id;

    const friendships = await Friendship.findAll({
        where: {
            status: 'accepted',
            [Op.or]: [
                { requester_id: currentUserId },
                { receiver_id: currentUserId }
            ]
        },
        include: [
            {
                model: User,
                as: 'requester',
                attributes: ['id', 'name', 'email', 'avatar_url'],
                include: [{ model: Household, as: 'households', attributes: ['id', 'name'] }]
            },
            {
                model: User,
                as: 'receiver',
                attributes: ['id', 'name', 'email', 'avatar_url'],
                include: [{ model: Household, as: 'households', attributes: ['id', 'name'] }]
            }
        ]
    });

    const friends = friendships.map(f => {
        const friend = f.requester_id === currentUserId ? f.receiver : f.requester;
        return { friendship_id: f.id, ...friend.toJSON() };
    });

    res.json({ success: true, data: friends });
});

// ----------------------------------------------------------------
// 3. sendFriendRequest — POST /users/me/friends/request
// ----------------------------------------------------------------
const sendFriendRequest = catchAsync(async (req, res) => {
    const currentUserId = req.user.id;
    const { receiver_id } = req.body;

    if (receiver_id === currentUserId) {
        throw ApiError.badRequest('Vous ne pouvez pas vous ajouter vous-même');
    }

    const receiver = await User.findByPk(receiver_id);
    if (!receiver) throw ApiError.notFound('Utilisateur introuvable');

    // Vérifier si une friendship existe déjà (dans les deux sens)
    const existing = await Friendship.findOne({
        where: {
            [Op.or]: [
                { requester_id: currentUserId, receiver_id },
                { requester_id: receiver_id, receiver_id: currentUserId }
            ]
        }
    });

    if (existing) {
        if (existing.status === 'accepted') {
            throw ApiError.conflict('Vous êtes déjà amis');
        }
        if (existing.status === 'pending') {
            throw ApiError.conflict('Une demande est déjà en attente');
        }
        // declined : réactiver
        existing.status = 'pending';
        existing.requester_id = currentUserId;
        existing.receiver_id = receiver_id;
        await existing.save();
        return res.json({ success: true, data: existing });
    }

    const friendship = await Friendship.create({
        id: uuidv4(),
        requester_id: currentUserId,
        receiver_id,
        status: 'pending'
    });

    res.status(201).json({ success: true, data: friendship });
});

// ----------------------------------------------------------------
// 4. getFriendRequests — GET /users/me/friends/requests
// ----------------------------------------------------------------
const getFriendRequests = catchAsync(async (req, res) => {
    const currentUserId = req.user.id;

    const requests = await Friendship.findAll({
        where: {
            receiver_id: currentUserId,
            status: 'pending'
        },
        include: [
            { model: User, as: 'requester', attributes: ['id', 'name', 'email', 'avatar_url'] }
        ],
        order: [['created_at', 'DESC']]
    });

    res.json({ success: true, data: requests });
});

// ----------------------------------------------------------------
// 5. acceptFriendRequest — PATCH /users/me/friends/:id/accept
// ----------------------------------------------------------------
const acceptFriendRequest = catchAsync(async (req, res) => {
    const currentUserId = req.user.id;
    const { id } = req.params;

    const friendship = await Friendship.findOne({
        where: { id, receiver_id: currentUserId, status: 'pending' }
    });

    if (!friendship) throw ApiError.notFound('Demande introuvable');

    friendship.status = 'accepted';
    await friendship.save();

    res.json({ success: true, data: friendship });
});

// ----------------------------------------------------------------
// 6. removeFriend — DELETE /users/me/friends/:id
// ----------------------------------------------------------------
const removeFriend = catchAsync(async (req, res) => {
    const currentUserId = req.user.id;
    const { id } = req.params;

    const friendship = await Friendship.findOne({
        where: {
            id,
            [Op.or]: [
                { requester_id: currentUserId },
                { receiver_id: currentUserId }
            ]
        }
    });

    if (!friendship) throw ApiError.notFound('Amitié introuvable');

    await friendship.destroy();

    res.json({ success: true, message: 'Supprimé' });
});

// ----------------------------------------------------------------
// 7. sendRecipe — POST /recipes/:id/send
// ----------------------------------------------------------------
const sendRecipe = catchAsync(async (req, res) => {
    const currentUserId = req.user.id;
    const { id: recipeId } = req.params;
    const { receiver_id, message } = req.body;

    const recipe = await Recipe.findByPk(recipeId);
    if (!recipe) throw ApiError.notFound('Recette introuvable');
    if (recipe.author_id !== currentUserId) {
        throw ApiError.forbidden('Vous ne pouvez envoyer que vos propres recettes');
    }

    // Vérifier que les deux utilisateurs sont amis
    const friendship = await Friendship.findOne({
        where: {
            status: 'accepted',
            [Op.or]: [
                { requester_id: currentUserId, receiver_id },
                { requester_id: receiver_id, receiver_id: currentUserId }
            ]
        }
    });
    if (!friendship) {
        throw ApiError.badRequest('Vous devez être amis pour envoyer une recette');
    }

    // Bloquer l'envoi si une invitation pending existe déjà pour cette recette/destinataire
    const existing = await RecipeInvitation.findOne({
        where: { recipe_id: recipeId, sender_id: currentUserId, receiver_id, status: 'pending' }
    });
    if (existing) {
        throw ApiError.conflict('Vous avez déjà envoyé cette recette à cet ami');
    }

    const invitation = await RecipeInvitation.create({
        id: uuidv4(),
        recipe_id: recipeId,
        sender_id: currentUserId,
        receiver_id,
        message: message || null,
        status: 'pending'
    });

    res.status(201).json({ success: true, data: invitation });
});

// ----------------------------------------------------------------
// 8. getReceivedRecipes — GET /users/me/received-recipes
// ----------------------------------------------------------------
const getReceivedRecipes = catchAsync(async (req, res) => {
    const currentUserId = req.user.id;

    const invitations = await RecipeInvitation.findAll({
        where: { receiver_id: currentUserId, status: 'pending' },
        include: [
            {
                model: Recipe,
                as: 'recipe',
                attributes: ['id', 'title', 'description', 'image_url', 'category', 'difficulty', 'prep_time_min', 'cook_time_min']
            },
            {
                model: User,
                as: 'sender',
                attributes: ['id', 'name', 'avatar_url']
            }
        ],
        order: [['created_at', 'DESC']]
    });

    // Marquer comme vus (seen_at)
    const unseenIds = invitations.filter(i => !i.seen_at).map(i => i.id);
    if (unseenIds.length > 0) {
        await RecipeInvitation.update(
            { seen_at: new Date() },
            { where: { id: { [Op.in]: unseenIds } } }
        );
    }

    res.json({ success: true, data: invitations });
});

// ----------------------------------------------------------------
// 9. copyReceivedRecipe — POST /users/me/received-recipes/:id/copy
// Copie complète inline : bypass des contrôles public/household car
// l'invitation constitue l'autorisation d'accès.
// source_name est figé au moment de la copie (indépendant des
// modifications futures de l'auteur original).
// ----------------------------------------------------------------
const copyReceivedRecipe = catchAsync(async (req, res) => {
    const currentUserId = req.user.id;
    const { id } = req.params;

    const invitation = await RecipeInvitation.findOne({
        where: { id, receiver_id: currentUserId, status: 'pending' }
    });
    if (!invitation) throw ApiError.notFound('Invitation introuvable');

    // Charger la recette originale avec auteur, ingrédients (+ nutrition) et étapes
    const original = await Recipe.findByPk(invitation.recipe_id, {
        include: [
            { model: User, as: 'author', attributes: ['id', 'name'] },
            {
                model: RecipeIngredient,
                as: 'recipeIngredients',
                include: [{ model: Ingredient, as: 'ingredient' }]
            },
            { model: RecipeStep, as: 'steps' }
        ]
    });
    if (!original) throw ApiError.notFound('Recette originale introuvable');

    const newRecipeId = uuidv4();
    const newImageUrl = duplicateImageFile(original.image_url);

    await sequelize.transaction(async (t) => {
        // Créer la copie de la recette
        await Recipe.create({
            id: newRecipeId,
            author_id: currentUserId,
            title: original.title,
            description: original.description,
            image_url: newImageUrl,
            video_url: original.video_url,
            category: original.category,
            cuisine_type: original.cuisine_type,
            difficulty: original.difficulty,
            prep_time_min: original.prep_time_min,
            cook_time_min: original.cook_time_min,
            servings: original.servings,
            nutrition_per_serving: parseJsonSafely(original.nutrition_per_serving)
                ?? computeNutritionPerServingFromIngredients(original.recipeIngredients, original.servings),
            source_type: 'import',
            source_url: original.source_url,
            source_name: original.author ? original.author.name : null,
            copied_from_id: original.id,
            is_public: false,
            copy_count: 0
        }, { transaction: t });

        // Copier les ingrédients
        if (original.recipeIngredients && original.recipeIngredients.length > 0) {
            await RecipeIngredient.bulkCreate(
                original.recipeIngredients.map(ri => ({
                    id: uuidv4(),
                    recipe_id: newRecipeId,
                    ingredient_id: ri.ingredient_id,
                    quantity: ri.quantity,
                    unit: ri.unit,
                    is_optional: ri.is_optional,
                    notes: ri.notes,
                    display_order: ri.display_order
                })),
                { transaction: t }
            );
        }

        // Copier les étapes
        if (original.steps && original.steps.length > 0) {
            await RecipeStep.bulkCreate(
                original.steps.map(s => ({
                    id: uuidv4(),
                    recipe_id: newRecipeId,
                    step_number: s.step_number,
                    instruction: s.instruction,
                    image_url: duplicateImageFile(s.image_url),
                    duration_min: s.duration_min
                })),
                { transaction: t }
            );
        }

        // Incrémenter le compteur de copies sur l'original
        await Recipe.increment('copy_count', { where: { id: original.id }, transaction: t });

        // Marquer l'invitation comme acceptée
        invitation.status = 'accepted';
        await invitation.save({ transaction: t });
    });

    res.json({ success: true, data: { recipe_id: newRecipeId } });
});

// ----------------------------------------------------------------
// 10. declineRecipeInvitation — DELETE /users/me/received-recipes/:id
// ----------------------------------------------------------------
const declineRecipeInvitation = catchAsync(async (req, res) => {
    const currentUserId = req.user.id;
    const { id } = req.params;

    const invitation = await RecipeInvitation.findOne({
        where: { id, receiver_id: currentUserId, status: 'pending' }
    });
    if (!invitation) throw ApiError.notFound('Invitation introuvable');

    invitation.status = 'declined';
    await invitation.save();

    res.json({ success: true, message: 'Invitation refusée' });
});

// ----------------------------------------------------------------
// 11. getBadgeCount — GET /users/me/friends/badge
// ----------------------------------------------------------------
const getBadgeCount = catchAsync(async (req, res) => {
    const currentUserId = req.user.id;

    const [pendingRequests, unseenRecipes] = await Promise.all([
        Friendship.count({ where: { receiver_id: currentUserId, status: 'pending' } }),
        RecipeInvitation.count({ where: { receiver_id: currentUserId, status: 'pending', seen_at: null } })
    ]);

    res.json({ success: true, data: { pendingRequests, unseenRecipes, total: pendingRequests + unseenRecipes } });
});

module.exports = {
    searchUsers,
    getFriends,
    sendFriendRequest,
    getFriendRequests,
    acceptFriendRequest,
    removeFriend,
    sendRecipe,
    getReceivedRecipes,
    copyReceivedRecipe,
    declineRecipeInvitation,
    getBadgeCount
};
