const {
    Household, HouseholdMember, User, Recipe, SharedRecipe,
    StockItem, Ingredient, Friendship
} = require('../models');
const { Op } = require('sequelize');
const { catchAsync, ApiError } = require('../utils');
const { v4: uuidv4 } = require('uuid');

/**
 * Récupérer mes foyers
 * GET /api/v1/households
 */
const getMyHouseholds = catchAsync(async (req, res) => {
    const memberships = await HouseholdMember.findAll({
        where: { user_id: req.userId },
        include: [{
            model: Household,
            as: 'household'
        }]
    });

    const households = memberships.map(m => ({
        ...m.household.toJSON(),
        role: m.role,
        is_active: m.is_active_household
    }));

    res.json({
        success: true,
        data: households
    });
});

/**
 * Créer un foyer
 * POST /api/v1/households
 */
const create = catchAsync(async (req, res) => {
    const { name } = req.body;

    if (!name) {
        throw ApiError.badRequest('Name is required');
    }

    const household = await Household.create({
        id: uuidv4(),
        name,
        invite_code: Household.generateInviteCode(),
        created_by: req.userId
    });

    // Ajouter le créateur comme admin
    await HouseholdMember.create({
        id: uuidv4(),
        household_id: household.id,
        user_id: req.userId,
        role: 'admin',
        is_active_household: true
    });

    res.status(201).json({
        success: true,
        data: household
    });
});

/**
 * Récupérer un foyer par ID
 * GET /api/v1/households/:id
 */
const getById = catchAsync(async (req, res) => {
    const household = await Household.findByPk(req.params.id, {
        include: [{
            model: User,
            as: 'members',
            attributes: ['id', 'name', 'email', 'avatar_url'],
            through: { attributes: ['role', 'is_active_household', 'joined_at'] }
        }]
    });

    if (!household) {
        throw ApiError.notFound('Household not found');
    }

    res.json({
        success: true,
        data: household
    });
});

/**
 * Mettre à jour un foyer
 * PUT /api/v1/households/:id
 */
const update = catchAsync(async (req, res) => {
    const household = await Household.findByPk(req.params.id);

    if (!household) {
        throw ApiError.notFound('Household not found');
    }

    const { name } = req.body;

    await household.update({
        name: name || household.name
    });

    res.json({
        success: true,
        data: household
    });
});

/**
 * Supprimer un foyer
 * DELETE /api/v1/households/:id
 */
const deleteHousehold = catchAsync(async (req, res) => {
    const household = await Household.findByPk(req.params.id);

    if (!household) {
        throw ApiError.notFound('Household not found');
    }

    await household.destroy();

    res.json({
        success: true,
        message: 'Household deleted successfully'
    });
});

/**
 * Récupérer les membres d'un foyer
 * GET /api/v1/households/:id/members
 */
const getMembers = catchAsync(async (req, res) => {
    const members = await HouseholdMember.findAll({
        where: { household_id: req.params.id },
        include: [{
            model: User,
            as: 'user',
            attributes: ['id', 'name', 'email', 'avatar_url']
        }]
    });

    res.json({
        success: true,
        data: members.map(m => ({
            ...m.user.toJSON(),
            role: m.role,
            joined_at: m.joined_at
        }))
    });
});

/**
 * Mettre à jour le rôle d'un membre
 * PUT /api/v1/households/:id/members/:userId
 */
const updateMemberRole = catchAsync(async (req, res) => {
    const { role } = req.body;

    if (!['admin', 'member', 'child'].includes(role)) {
        throw ApiError.badRequest('Invalid role. Must be admin, member or child');
    }

    const membership = await HouseholdMember.findOne({
        where: {
            household_id: req.params.id,
            user_id: req.params.userId
        }
    });

    if (!membership) {
        throw ApiError.notFound('Member not found');
    }

    await membership.update({ role });

    res.json({
        success: true,
        message: 'Member role updated'
    });
});

/**
 * Retirer un membre
 * DELETE /api/v1/households/:id/members/:userId
 */
const removeMember = catchAsync(async (req, res) => {
    const result = await HouseholdMember.destroy({
        where: {
            household_id: req.params.id,
            user_id: req.params.userId
        }
    });

    if (result === 0) {
        throw ApiError.notFound('Member not found');
    }

    res.json({
        success: true,
        message: 'Member removed'
    });
});

/**
 * Rejoindre un foyer avec un code
 * POST /api/v1/households/join
 */
const joinByCode = catchAsync(async (req, res) => {
    const { code } = req.body;

    if (!code) {
        throw ApiError.badRequest('Invite code is required');
    }

    const household = await Household.findOne({
        where: { invite_code: code.toUpperCase() }
    });

    if (!household) {
        throw ApiError.notFound('Invalid invite code');
    }

    // Vérifier si déjà membre
    const existing = await HouseholdMember.findOne({
        where: {
            household_id: household.id,
            user_id: req.userId
        }
    });

    if (existing) {
        throw ApiError.conflict('You are already a member of this household');
    }

    // Vérifier la limite de membres (10)
    const memberCount = await HouseholdMember.count({
        where: { household_id: household.id }
    });

    if (memberCount >= 10) {
        throw ApiError.badRequest('This household has reached the maximum number of members');
    }

    await HouseholdMember.create({
        id: uuidv4(),
        household_id: household.id,
        user_id: req.userId,
        role: 'member'
    });

    res.json({
        success: true,
        data: household,
        message: 'Successfully joined household'
    });
});

/**
 * Rejoindre le foyer d'un ami
 * POST /api/v1/households/:id/join-friend
 */
const joinFriendHousehold = catchAsync(async (req, res) => {
    const householdId = req.params.id;
    const currentUserId = req.userId;

    const household = await Household.findByPk(householdId);
    if (!household) {
        throw ApiError.notFound('Foyer introuvable');
    }

    const existing = await HouseholdMember.findOne({
        where: {
            household_id: household.id,
            user_id: currentUserId
        }
    });

    if (existing) {
        throw ApiError.conflict('Vous êtes déjà membre de ce foyer');
    }

    // Récupérer les membres du foyer
    const members = await HouseholdMember.findAll({
        where: { household_id: household.id }
    });

    const memberIds = members.map(m => m.user_id);

    // Vérifier l'amitié (l'un des membres doit être un ami confirmé)
    if (memberIds.length === 0) {
        throw ApiError.forbidden('Ce foyer n\'a aucun membre actif');
    }

    const friendship = await Friendship.findOne({
        where: {
            status: 'accepted',
            [Op.or]: [
                { requester_id: currentUserId, receiver_id: { [Op.in]: memberIds } },
                { receiver_id: currentUserId, requester_id: { [Op.in]: memberIds } }
            ]
        }
    });

    if (!friendship) {
        throw ApiError.forbidden('Vous devez être ami avec un membre de ce foyer pour le rejoindre');
    }

    if (members.length >= 10) {
        throw ApiError.badRequest('Ce foyer a atteint le nombre maximum de membres');
    }

    await HouseholdMember.create({
        id: uuidv4(),
        household_id: household.id,
        user_id: currentUserId,
        role: 'member'
    });

    res.json({
        success: true,
        data: household,
        message: 'Vous avez rejoint le foyer'
    });
});

/**
 * Quitter un foyer
 * POST /api/v1/households/:id/leave
 */
const leave = catchAsync(async (req, res) => {
    const membership = req.householdMembership;

    // Vérifier si c'est le seul admin
    if (membership.role === 'admin') {
        const adminCount = await HouseholdMember.count({
            where: {
                household_id: req.params.id,
                role: 'admin'
            }
        });

        if (adminCount === 1) {
            throw ApiError.badRequest('You cannot leave: you are the only admin. Transfer ownership first or delete the household.');
        }
    }

    await membership.destroy();

    res.json({
        success: true,
        message: 'You have left the household'
    });
});

/**
 * Régénérer le code d'invitation
 * POST /api/v1/households/:id/regenerate-code
 */
const regenerateInviteCode = catchAsync(async (req, res) => {
    const household = await Household.findByPk(req.params.id);

    const newCode = Household.generateInviteCode();
    await household.update({ invite_code: newCode });

    res.json({
        success: true,
        data: { invite_code: newCode }
    });
});

/**
 * Récupérer les recettes partagées du foyer
 * GET /api/v1/households/:id/recipes
 */
const getSharedRecipes = catchAsync(async (req, res) => {
    const sharedRecipes = await SharedRecipe.findAll({
        where: { household_id: req.params.id },
        include: [{
            model: Recipe,
            as: 'recipe',
            include: [{
                model: User,
                as: 'author',
                attributes: ['id', 'name', 'avatar_url']
            }]
        }]
    });

    const recipes = sharedRecipes.map(sr => sr.recipe);

    res.json({
        success: true,
        data: recipes
    });
});

/**
 * Récupérer le stock du foyer
 * GET /api/v1/households/:id/stock
 */
const getStock = catchAsync(async (req, res) => {
    const { location, expiring_soon } = req.query;

    const where = { household_id: req.params.id };

    if (location) {
        where.location = location;
    }

    const stockItems = await StockItem.findAll({
        where,
        include: [{
            model: Ingredient,
            as: 'ingredient'
        }],
        order: [['expiry_date', 'ASC']]
    });

    let items = stockItems;

    // Filtrer les articles qui expirent bientôt
    if (expiring_soon === 'true') {
        items = stockItems.filter(item => item.expiresSoon(3));
    }

    res.json({
        success: true,
        data: items
    });
});

/**
 * Ajouter un article au stock
 * POST /api/v1/households/:id/stock
 */
const addStockItem = catchAsync(async (req, res) => {
    const { ingredient_id, quantity, unit, expiry_date, location } = req.body;

    if (!ingredient_id || !quantity || !unit) {
        throw ApiError.badRequest('ingredient_id, quantity and unit are required');
    }

    const item = await StockItem.create({
        id: uuidv4(),
        household_id: req.params.id,
        ingredient_id,
        quantity,
        unit,
        expiry_date,
        location: location || 'pantry',
        added_by: req.userId
    });

    const fullItem = await StockItem.findByPk(item.id, {
        include: [{ model: Ingredient, as: 'ingredient' }]
    });

    res.status(201).json({
        success: true,
        data: fullItem
    });
});

/**
 * Mettre à jour un article du stock
 * PUT /api/v1/households/:id/stock/:itemId
 */
const updateStockItem = catchAsync(async (req, res) => {
    const item = await StockItem.findOne({
        where: {
            id: req.params.itemId,
            household_id: req.params.id
        }
    });

    if (!item) {
        throw ApiError.notFound('Stock item not found');
    }

    const { quantity, unit, expiry_date, location } = req.body;

    await item.update({
        quantity: quantity !== undefined ? quantity : item.quantity,
        unit: unit || item.unit,
        expiry_date: expiry_date !== undefined ? expiry_date : item.expiry_date,
        location: location || item.location
    });

    const fullItem = await StockItem.findByPk(item.id, {
        include: [{ model: Ingredient, as: 'ingredient' }]
    });

    res.json({
        success: true,
        data: fullItem
    });
});

/**
 * Supprimer un article du stock
 * DELETE /api/v1/households/:id/stock/:itemId
 */
const deleteStockItem = catchAsync(async (req, res) => {
    const result = await StockItem.destroy({
        where: {
            id: req.params.itemId,
            household_id: req.params.id
        }
    });

    if (result === 0) {
        throw ApiError.notFound('Stock item not found');
    }

    res.json({
        success: true,
        message: 'Stock item deleted'
    });
});

module.exports = {
    getMyHouseholds,
    create,
    getById,
    update,
    delete: deleteHousehold,
    getMembers,
    updateMemberRole,
    removeMember,
    joinByCode,
    joinFriendHousehold,
    leave,
    regenerateInviteCode,
    getSharedRecipes,
    getStock,
    addStockItem,
    updateStockItem,
    deleteStockItem
};
