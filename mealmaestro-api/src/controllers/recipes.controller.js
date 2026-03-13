const fs = require('fs');
const {
    Recipe, RecipeIngredient, RecipeStep, Ingredient,
    User, Favorite, SharedRecipe, HouseholdMember, MealPlanItem
} = require('../models');
const { catchAsync, ApiError } = require('../utils');
const logger = require('../utils/logger');
const resolveIngredientByName = require('../utils/resolveIngredient');
const { Op, fn, col, literal } = require('sequelize');
const { v4: uuidv4 } = require('uuid');
const openrouterService = require('../services/ai/openrouter.service');
const { sanitizeImageUrl, deleteRecipeImage, duplicateImageFile } = require('../services/recipe/recipeImage.service');
const { computeNutritionPerServingFromIngredients, formatRecipe } = require('../services/recipe/recipeLogic.service');

// Importation des utilitaires liés à l'image et la logique métier de Recipe

/**
 * Récupérer mes recettes
 * GET /api/v1/recipes
 */
const getMyRecipes = catchAsync(async (req, res) => {
    const { category, limit = 20, offset = 0, search } = req.query;

    const where = { author_id: req.userId };

    if (category) {
        where.category = category;
    }

    if (search) {
        where[Op.or] = [
            { title: { [Op.like]: `%${search}%` } },
            { description: { [Op.like]: `%${search}%` } }
        ];
    }

    const { count, rows: recipes } = await Recipe.findAndCountAll({
        where,
        include: [
            {
                model: Ingredient,
                as: 'ingredients',
                through: { attributes: ['quantity', 'unit', 'is_optional'] }
            },
            {
                model: User,
                as: 'author',
                attributes: ['id', 'name', 'avatar_url']
            }
        ],
        limit: parseInt(limit, 10),
        offset: parseInt(offset, 10),
        order: [['created_at', 'DESC']]
    });

    if (recipes.length === 0) {
        return res.json({
            success: true,
            data: [],
            meta: { total: count, limit: parseInt(limit, 10), offset: parseInt(offset, 10) }
        });
    }

    // Ajouter is_favorite et favorites_count pour chaque recette
    const recipeIds = recipes.map(r => r.id);
    const favorites = await Favorite.findAll({
        where: {
            user_id: req.userId,
            recipe_id: { [Op.in]: recipeIds }
        }
    });
    const favoriteIds = new Set(favorites.map(f => f.recipe_id));

    // Compter les favoris par recette
    const favCounts = await Favorite.findAll({
        attributes: ['recipe_id', [fn('COUNT', col('id')), 'count']],
        where: { recipe_id: { [Op.in]: recipeIds } },
        group: ['recipe_id'],
        raw: true
    });
    const favCountMap = {};
    favCounts.forEach(fc => { favCountMap[fc.recipe_id] = parseInt(fc.count, 10); });

    const recipesWithFavorite = recipes.map(recipe => ({
        ...recipe.toJSON(),
        is_favorite: favoriteIds.has(recipe.id),
        favorites_count: favCountMap[recipe.id] || 0
    }));

    res.json({
        success: true,
        data: recipesWithFavorite,
        meta: { total: count, limit: parseInt(limit, 10), offset: parseInt(offset, 10) }
    });
});

/**
 * Récupérer une recette par ID
 * GET /api/v1/recipes/:id
 */
const getById = catchAsync(async (req, res) => {
    const recipe = await Recipe.findByPk(req.params.id, {
        include: [
            {
                model: User,
                as: 'author',
                attributes: ['id', 'name', 'avatar_url']
            },
            {
                model: RecipeIngredient,
                as: 'recipeIngredients',
                include: [{
                    model: Ingredient,
                    as: 'ingredient'
                }]
            },
            {
                model: RecipeStep,
                as: 'steps',
                order: [['step_number', 'ASC']]
            }
        ]
    });

    if (!recipe) {
        throw ApiError.notFound('Recipe not found');
    }

    // Vérifier l'accès (auteur ou recette publique ou partagée dans un foyer commun)
    if (recipe.author_id !== req.userId && !recipe.is_public) {
        // Vérifier si partagée dans un foyer commun
        const userHouseholds = await HouseholdMember.findAll({
            where: { user_id: req.userId },
            attributes: ['household_id']
        });

        const householdIds = userHouseholds.map(h => h.household_id);

        if (householdIds.length === 0) {
            throw ApiError.forbidden('You do not have access to this recipe');
        }

        const shared = await SharedRecipe.findOne({
            where: {
                recipe_id: recipe.id,
                household_id: { [Op.in]: householdIds }
            }
        });

        if (!shared) {
            throw ApiError.forbidden('You do not have access to this recipe');
        }
    }

    // Vérifier si c'est un favori + compter les favoris
    const [isFavorite, favCount] = await Promise.all([
        Favorite.findOne({ where: { user_id: req.userId, recipe_id: recipe.id } }),
        Favorite.count({ where: { recipe_id: recipe.id } })
    ]);

    res.json({
        success: true,
        data: {
            ...formatRecipe(recipe),
            is_favorite: !!isFavorite,
            favorites_count: favCount
        }
    });
});

/**
 * Créer une recette
 * POST /api/v1/recipes
 */
const create = catchAsync(async (req, res) => {
    const {
        title, description, image_url, video_url, category, cuisine_type,
        difficulty, prep_time_min, cook_time_min, servings,
        nutrition_per_serving, source_type, source_url, is_public,
        ingredients, steps
    } = req.body;

    if (!title) {
        throw ApiError.badRequest('Title is required');
    }

    // Map French difficulty values to English for database ENUM
    const difficultyMap = {
        'facile': 'easy',
        'moyen': 'medium',
        'difficile': 'hard',
        'easy': 'easy',
        'medium': 'medium',
        'hard': 'hard'
    };
    const normalizedDifficulty = difficultyMap[(difficulty || 'medium').toLowerCase()] || 'medium';

    // Créer la recette
    const recipe = await Recipe.create({
        id: uuidv4(),
        author_id: req.userId,
        title,
        description,
        image_url: sanitizeImageUrl(image_url),
        video_url: video_url || null,
        category: category || 'plat',
        cuisine_type,
        difficulty: normalizedDifficulty,
        prep_time_min: prep_time_min || 0,
        cook_time_min: cook_time_min || 0,
        servings: servings || 1,
        nutrition_per_serving,
        source_type: source_type || 'manual',
        source_url,
        is_public: is_public || false
    });

    // Ajouter les ingrédients
    const nutritionComputationItems = [];

    if (ingredients && ingredients.length > 0) {
        for (let i = 0; i < ingredients.length; i++) {
            const ing = ingredients[i];
            let resolvedIngredientId = ing.ingredient_id;
            let resolvedIngredient = null;

            // Si l'ID est temporaire (généré par l'IA) ou manquant, résoudre par fuzzy match
            if (!ing.ingredient_id || ing.ingredient_id.startsWith('temp_')) {
                const ingredientName = ing.ingredient_name || ing.name || '';
                const existingIngredient = await resolveIngredientByName(ingredientName);

                if (!existingIngredient) {
                    logger.warn(`[Recipe] Ingrédient ignoré (absent de la BD): "${ingredientName}"`);
                    continue;
                }

                resolvedIngredientId = existingIngredient.id;
                resolvedIngredient = existingIngredient;
            }

            if (!resolvedIngredient && resolvedIngredientId) {
                resolvedIngredient = await Ingredient.findByPk(resolvedIngredientId);
            }

            await RecipeIngredient.create({
                id: uuidv4(),
                recipe_id: recipe.id,
                ingredient_id: resolvedIngredientId,
                quantity: ing.quantity,
                unit: ing.unit,
                is_optional: ing.is_optional || false,
                notes: ing.notes,
                display_order: i
            });

            nutritionComputationItems.push({
                quantity: ing.quantity,
                unit: ing.unit,
                nutrition_per_100g: resolvedIngredient?.nutrition_per_100g || null
            });
        }
    }

    // Recalcul robuste côté serveur pour garantir la cohérence nutritionnelle
    if (nutritionComputationItems.length > 0) {
        const computedNutrition = computeNutritionPerServingFromIngredients(
            nutritionComputationItems,
            recipe.servings
        );

        if (computedNutrition) {
            await recipe.update({ nutrition_per_serving: computedNutrition });
        }
    }

    // Ajouter les étapes
    if (steps && steps.length > 0) {
        for (let i = 0; i < steps.length; i++) {
            const step = steps[i];
            await RecipeStep.create({
                id: uuidv4(),
                recipe_id: recipe.id,
                step_number: i + 1,
                instruction: step.instruction,
                image_url: step.image_url,
                duration_min: step.duration_min
            });
        }
    }

    // Récupérer la recette complète
    const fullRecipe = await Recipe.findByPk(recipe.id, {
        include: [
            { model: RecipeIngredient, as: 'recipeIngredients', include: [{ model: Ingredient, as: 'ingredient' }] },
            { model: RecipeStep, as: 'steps' }
        ]
    });

    res.status(201).json({
        success: true,
        data: formatRecipe(fullRecipe)
    });
});

/**
 * Mettre à jour une recette
 * PUT /api/v1/recipes/:id
 */
const update = catchAsync(async (req, res) => {
    const recipe = await Recipe.findByPk(req.params.id);

    if (!recipe) {
        throw ApiError.notFound('Recipe not found');
    }

    if (recipe.author_id !== req.userId) {
        throw ApiError.forbidden('You can only edit your own recipes');
    }

    const {
        title, description, image_url, video_url, category, cuisine_type,
        difficulty, prep_time_min, cook_time_min, servings,
        nutrition_per_serving, is_public, ingredients, steps
    } = req.body;

    await recipe.update({
        title: title || recipe.title,
        description: description !== undefined ? description : recipe.description,
        image_url: image_url !== undefined ? sanitizeImageUrl(image_url) : recipe.image_url,
        video_url: video_url !== undefined ? video_url : recipe.video_url,
        category: category || recipe.category,
        cuisine_type: cuisine_type !== undefined ? cuisine_type : recipe.cuisine_type,
        difficulty: difficulty || recipe.difficulty,
        prep_time_min: prep_time_min !== undefined ? prep_time_min : recipe.prep_time_min,
        cook_time_min: cook_time_min !== undefined ? cook_time_min : recipe.cook_time_min,
        servings: servings !== undefined ? servings : recipe.servings,
        nutrition_per_serving: nutrition_per_serving !== undefined ? nutrition_per_serving : recipe.nutrition_per_serving,
        is_public: is_public !== undefined ? is_public : recipe.is_public
    });

    // Mettre à jour les ingrédients si fournis
    if (ingredients) {
        await RecipeIngredient.destroy({ where: { recipe_id: recipe.id } });
        const nutritionComputationItems = [];

        for (let i = 0; i < ingredients.length; i++) {
            const ing = ingredients[i];
            let resolvedIngredientId = ing.ingredient_id;
            let resolvedIngredient = null;

            // Si l'ID est temporaire (généré par l'IA) ou manquant, résoudre par fuzzy match
            if (!ing.ingredient_id || ing.ingredient_id.startsWith('temp_')) {
                const ingredientName = ing.ingredient_name || ing.name || '';
                const existingIngredient = await resolveIngredientByName(ingredientName);

                if (!existingIngredient) {
                    logger.warn(`[Recipe Update] Ingrédient ignoré (absent de la BD): "${ingredientName}"`);
                    continue;
                }

                resolvedIngredientId = existingIngredient.id;
                resolvedIngredient = existingIngredient;
            }

            if (!resolvedIngredient && resolvedIngredientId) {
                resolvedIngredient = await Ingredient.findByPk(resolvedIngredientId);
            }

            await RecipeIngredient.create({
                id: uuidv4(),
                recipe_id: recipe.id,
                ingredient_id: resolvedIngredientId,
                quantity: ing.quantity,
                unit: ing.unit,
                is_optional: ing.is_optional || false,
                notes: ing.notes,
                display_order: i
            });

            nutritionComputationItems.push({
                quantity: ing.quantity,
                unit: ing.unit,
                nutrition_per_100g: resolvedIngredient?.nutrition_per_100g || null
            });
        }

        const computedNutrition = computeNutritionPerServingFromIngredients(
            nutritionComputationItems,
            servings !== undefined ? servings : recipe.servings
        );

        if (computedNutrition) {
            await recipe.update({ nutrition_per_serving: computedNutrition });
        }
    }

    // Mettre à jour les étapes si fournies
    if (steps) {
        await RecipeStep.destroy({ where: { recipe_id: recipe.id } });
        for (let i = 0; i < steps.length; i++) {
            const step = steps[i];
            await RecipeStep.create({
                id: uuidv4(),
                recipe_id: recipe.id,
                step_number: i + 1,
                instruction: step.instruction,
                image_url: step.image_url,
                duration_min: step.duration_min
            });
        }
    }

    const fullRecipe = await Recipe.findByPk(recipe.id, {
        include: [
            { model: RecipeIngredient, as: 'recipeIngredients', include: [{ model: Ingredient, as: 'ingredient' }] },
            { model: RecipeStep, as: 'steps' }
        ]
    });

    res.json({
        success: true,
        data: formatRecipe(fullRecipe)
    });
});

/**
 * Supprimer une recette
 * DELETE /api/v1/recipes/:id
 */
const deleteRecipe = catchAsync(async (req, res) => {
    const recipe = await Recipe.findByPk(req.params.id);

    if (!recipe) {
        throw ApiError.notFound('Recipe not found');
    }

    if (recipe.author_id !== req.userId) {
        throw ApiError.forbidden('You can only delete your own recipes');
    }

    // Suppression en cascade dans une transaction atomique
    const imageUrl = recipe.image_url;
    await Recipe.sequelize.transaction(async (t) => {
        await RecipeIngredient.destroy({ where: { recipe_id: recipe.id }, transaction: t });
        await RecipeStep.destroy({ where: { recipe_id: recipe.id }, transaction: t });
        await SharedRecipe.destroy({ where: { recipe_id: recipe.id }, transaction: t });
        await Favorite.destroy({ where: { recipe_id: recipe.id }, transaction: t });
        await MealPlanItem.destroy({ where: { recipe_id: recipe.id }, transaction: t });
        await Recipe.update({ copied_from_id: null }, { where: { copied_from_id: recipe.id }, transaction: t });
        await recipe.destroy({ transaction: t });
    });

    // Suppression de l'image après commit de la transaction
    deleteRecipeImage(imageUrl);

    res.json({
        success: true,
        message: 'Recipe deleted successfully'
    });
});

/**
 * Copier une recette publique dans ses propres recettes
 * POST /api/v1/recipes/:id/copy
 */
const copyRecipe = catchAsync(async (req, res) => {
    const originalRecipe = await Recipe.findByPk(req.params.id, {
        include: [
            {
                model: RecipeIngredient,
                as: 'recipeIngredients',
                include: [{ model: Ingredient, as: 'ingredient' }]
            },
            { model: RecipeStep, as: 'steps' }
        ]
    });

    if (!originalRecipe) {
        throw ApiError.notFound('Recipe not found');
    }

    // Vérifier que la recette est publique ou que l'utilisateur y a accès
    if (!originalRecipe.is_public && originalRecipe.author_id !== req.userId) {
        // Vérifier si partagée dans un foyer commun
        const userHouseholds = await HouseholdMember.findAll({
            where: { user_id: req.userId },
            attributes: ['household_id']
        });
        const householdIds = userHouseholds.map(h => h.household_id);

        if (householdIds.length === 0) {
            throw ApiError.forbidden('You cannot copy this recipe');
        }

        const shared = await SharedRecipe.findOne({
            where: {
                recipe_id: originalRecipe.id,
                household_id: { [Op.in]: householdIds }
            }
        });

        if (!shared) {
            throw ApiError.forbidden('You cannot copy this recipe');
        }
    }

    // Empêcher de copier sa propre recette
    if (originalRecipe.author_id === req.userId) {
        throw ApiError.badRequest('You cannot copy your own recipe');
    }

    // Créer la copie
    const newRecipeId = uuidv4();
    const newImageUrl = duplicateImageFile(originalRecipe.image_url);

    const copiedRecipe = await Recipe.create({
        id: newRecipeId,
        author_id: req.userId,
        title: originalRecipe.title,
        description: originalRecipe.description,
        image_url: newImageUrl,
        video_url: originalRecipe.video_url,
        category: originalRecipe.category,
        cuisine_type: originalRecipe.cuisine_type,
        difficulty: originalRecipe.difficulty,
        prep_time_min: originalRecipe.prep_time_min,
        cook_time_min: originalRecipe.cook_time_min,
        servings: originalRecipe.servings,
        nutrition_per_serving: originalRecipe.nutrition_per_serving,
        source_type: 'import',
        source_url: null,
        is_public: false, // La copie est privée par défaut
        copied_from_id: originalRecipe.id
    });

    // Copier les ingrédients
    if (originalRecipe.recipeIngredients && originalRecipe.recipeIngredients.length > 0) {
        for (const ri of originalRecipe.recipeIngredients) {
            await RecipeIngredient.create({
                id: uuidv4(),
                recipe_id: newRecipeId,
                ingredient_id: ri.ingredient_id,
                quantity: ri.quantity,
                unit: ri.unit,
                is_optional: ri.is_optional,
                notes: ri.notes,
                display_order: ri.display_order
            });
        }
    }

    // Copier les étapes
    if (originalRecipe.steps && originalRecipe.steps.length > 0) {
        for (const step of originalRecipe.steps) {
            await RecipeStep.create({
                id: uuidv4(),
                recipe_id: newRecipeId,
                step_number: step.step_number,
                instruction: step.instruction,
                image_url: duplicateImageFile(step.image_url),
                duration_min: step.duration_min
            });
        }
    }

    // Incrémenter le compteur de copies de la recette originale
    await originalRecipe.increment('copy_count');

    // Récupérer la recette complète
    const fullRecipe = await Recipe.findByPk(newRecipeId, {
        include: [
            { model: RecipeIngredient, as: 'recipeIngredients', include: [{ model: Ingredient, as: 'ingredient' }] },
            { model: RecipeStep, as: 'steps' }
        ]
    });

    res.status(201).json({
        success: true,
        message: 'Recipe copied successfully',
        data: formatRecipe(fullRecipe)
    });
});

/**
 * Ajouter aux favoris
 * POST /api/v1/recipes/:id/favorite
 */
const addToFavorites = catchAsync(async (req, res) => {
    const recipe = await Recipe.findByPk(req.params.id);

    if (!recipe) {
        throw ApiError.notFound('Recipe not found');
    }

    const existing = await Favorite.findOne({
        where: { user_id: req.userId, recipe_id: recipe.id }
    });

    if (existing) {
        throw ApiError.conflict('Recipe is already in favorites');
    }

    await Favorite.create({
        id: uuidv4(),
        user_id: req.userId,
        recipe_id: recipe.id
    });

    res.json({
        success: true,
        message: 'Added to favorites'
    });
});

/**
 * Retirer des favoris
 * DELETE /api/v1/recipes/:id/favorite
 */
const removeFromFavorites = catchAsync(async (req, res) => {
    const result = await Favorite.destroy({
        where: { user_id: req.userId, recipe_id: req.params.id }
    });

    if (result === 0) {
        throw ApiError.notFound('Recipe was not in favorites');
    }

    res.json({
        success: true,
        message: 'Removed from favorites'
    });
});

/**
 * Récupérer les favoris
 * GET /api/v1/recipes/favorites/list
 */
const getFavorites = catchAsync(async (req, res) => {
    const favorites = await Favorite.findAll({
        where: { user_id: req.userId },
        include: [{
            model: Recipe,
            as: 'recipe',
            include: [{
                model: User,
                as: 'author',
                attributes: ['id', 'name', 'avatar_url']
            }]
        }],
        order: [['created_at', 'DESC']]
    });

    const recipes = favorites.map(f => f.recipe).filter(Boolean);

    if (recipes.length === 0) {
        return res.json({
            success: true,
            data: []
        });
    }

    const recipeIds = recipes.map(r => r.id);

    // Compter les favoris par recette
    const favCounts = await Favorite.findAll({
        attributes: ['recipe_id', [fn('COUNT', col('id')), 'count']],
        where: { recipe_id: { [Op.in]: recipeIds } },
        group: ['recipe_id'],
        raw: true
    });
    const favCountMap = {};
    favCounts.forEach(fc => { favCountMap[fc.recipe_id] = parseInt(fc.count, 10); });

    const recipesWithCount = recipes.map(r => ({
        ...r.toJSON(),
        is_favorite: true,
        favorites_count: favCountMap[r.id] || 0
    }));

    res.json({
        success: true,
        data: recipesWithCount
    });
});

/**
 * Partager une recette au foyer
 * POST /api/v1/recipes/:id/share
 */
const shareToHousehold = catchAsync(async (req, res) => {
    const { household_id } = req.body;

    if (!household_id) {
        throw ApiError.badRequest('household_id is required');
    }

    const recipe = await Recipe.findByPk(req.params.id);

    if (!recipe) {
        throw ApiError.notFound('Recipe not found');
    }

    if (recipe.author_id !== req.userId) {
        throw ApiError.forbidden('You can only share your own recipes');
    }

    // Vérifier que l'utilisateur est membre du foyer
    const membership = await HouseholdMember.findOne({
        where: { user_id: req.userId, household_id }
    });

    if (!membership) {
        throw ApiError.forbidden('You are not a member of this household');
    }

    // Vérifier si déjà partagé
    const existing = await SharedRecipe.findOne({
        where: { recipe_id: recipe.id, household_id }
    });

    if (existing) {
        throw ApiError.conflict('Recipe is already shared with this household');
    }

    await SharedRecipe.create({
        id: uuidv4(),
        recipe_id: recipe.id,
        household_id,
        shared_by: req.userId
    });

    res.json({
        success: true,
        message: 'Recipe shared with household'
    });
});

/**
 * Récupérer les recettes publiques
 * GET /api/v1/recipes/public
 */
const getPublicRecipes = catchAsync(async (req, res) => {
    const { category, limit = 20, offset = 0, search } = req.query;

    const where = { is_public: true };

    if (category) {
        where.category = category;
    }

    if (search) {
        where[Op.or] = [
            { title: { [Op.like]: `%${search}%` } },
            { description: { [Op.like]: `%${search}%` } }
        ];
    }

    const { count, rows: recipes } = await Recipe.findAndCountAll({
        where,
        include: [{
            model: User,
            as: 'author',
            attributes: ['id', 'name', 'avatar_url']
        }],
        limit: parseInt(limit, 10),
        offset: parseInt(offset, 10),
        order: [['created_at', 'DESC']]
    });

    if (recipes.length === 0) {
        return res.json({
            success: true,
            data: [],
            meta: { total: count, limit: parseInt(limit, 10), offset: parseInt(offset, 10) }
        });
    }

    // Ajouter is_favorite et favorites_count pour chaque recette
    const recipeIds = recipes.map(r => r.id);

    // Compter les favoris par recette
    const favCounts = await Favorite.findAll({
        attributes: ['recipe_id', [fn('COUNT', col('id')), 'count']],
        where: { recipe_id: { [Op.in]: recipeIds } },
        group: ['recipe_id'],
        raw: true
    });
    const favCountMap = {};
    favCounts.forEach(fc => { favCountMap[fc.recipe_id] = parseInt(fc.count, 10); });

    let recipesWithFavorite = recipes.map(r => ({
        ...r.toJSON(),
        favorites_count: favCountMap[r.id] || 0
    }));

    if (req.userId) {
        const userFavorites = await Favorite.findAll({
            where: {
                user_id: req.userId,
                recipe_id: { [Op.in]: recipeIds }
            }
        });
        const favoriteIds = new Set(userFavorites.map(f => f.recipe_id));
        recipesWithFavorite = recipesWithFavorite.map(recipe => ({
            ...recipe,
            is_favorite: favoriteIds.has(recipe.id)
        }));
    }

    res.json({
        success: true,
        data: recipesWithFavorite,
        meta: { total: count, limit: parseInt(limit, 10), offset: parseInt(offset, 10) }
    });
});

/**
 * Récupérer une recette publique par ID
 * GET /api/v1/recipes/public/:id
 */
const getPublicRecipeById = catchAsync(async (req, res) => {
    const recipe = await Recipe.findOne({
        where: { id: req.params.id, is_public: true },
        include: [
            { model: User, as: 'author', attributes: ['id', 'name', 'avatar_url'] },
            { model: RecipeIngredient, as: 'recipeIngredients', include: [{ model: Ingredient, as: 'ingredient' }] },
            { model: RecipeStep, as: 'steps' }
        ]
    });

    if (!recipe) {
        throw ApiError.notFound('Recipe not found');
    }

    res.json({
        success: true,
        data: formatRecipe(recipe)
    });
});

/**
 * Import depuis image (IA)
 * POST /api/v1/recipes/import/image
 */
const importFromImage = catchAsync(async (req, res) => {
    if (!req.file) {
        throw ApiError.badRequest('Image file is required');
    }

    try {
        const recipeData = await openrouterService.extractRecipeFromFile(
            req.file.path
        );

        res.json({
            success: true,
            data: recipeData
        });
    } catch (error) {
        logger.error('AI Import Error:', error);
        throw ApiError.internal('Failed to analyze image with AI');
    } finally {
        fs.unlink(req.file.path, (err) => {
            if (err) logger.warn(`[Upload] Impossible de supprimer le fichier temp: ${req.file.path}`);
        });
    }
});

/**
 * Génère une recette depuis une description textuelle (IA)
 * POST /api/v1/recipes/generate/text
 */
const generateFromText = catchAsync(async (req, res) => {
    const { description } = req.body;

    if (!description || description.trim().length < 3) {
        throw ApiError.badRequest('Description is required (min 3 characters)');
    }

    try {
        const recipeData = await openrouterService.generateRecipeFromText(description);

        res.json({
            success: true,
            data: recipeData
        });
    } catch (error) {
        logger.error('AI Text Generation Error:', error);
        throw ApiError.internal('Failed to generate recipe from text with AI');
    }
});

module.exports = {
    getMyRecipes,
    getById,
    create,
    update,
    delete: deleteRecipe,
    copyRecipe,
    addToFavorites,
    removeFromFavorites,
    getFavorites,
    shareToHousehold,
    getPublicRecipes,
    getPublicRecipeById,
    importFromImage,
    generateFromText
};
