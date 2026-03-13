/**
 * Contrôleur Shopping - Gestion des listes de courses
 */

const { ShoppingList, ShoppingItem, Ingredient, User, Household, MealPlanItem, Recipe, RecipeIngredient, StockItem } = require('../models');
const { catchAsync, ApiError } = require('../utils');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');
const { Op, literal } = require('sequelize');

/**
 * Calcule le prix médian historique d'un ingrédient à partir des achats passés.
 * Retourne null si aucun historique.
 */
const getMedianPrice = async (ingredientId) => {
    const prices = await ShoppingItem.findAll({
        where: {
            ingredient_id: ingredientId,
            actual_price: { [Op.not]: null, [Op.gt]: 0 }
        },
        attributes: ['actual_price'],
        order: [['actual_price', 'ASC']],
        raw: true
    });
    if (prices.length === 0) return null;
    const vals = prices.map(p => parseFloat(p.actual_price));
    const mid = Math.floor(vals.length / 2);
    const median = vals.length % 2 === 0
        ? (vals[mid - 1] + vals[mid]) / 2
        : vals[mid];
    return Math.round(median * 100) / 100;
};

/**
 * Calcule les prix médians pour un lot d'ingrédients en une seule requête.
 * Retourne un Map<ingredientId, medianPrice>.
 */
const getMedianPricesBatch = async (ingredientIds) => {
    if (!ingredientIds || ingredientIds.length === 0) return new Map();
    const prices = await ShoppingItem.findAll({
        where: {
            ingredient_id: { [Op.in]: ingredientIds },
            actual_price: { [Op.not]: null, [Op.gt]: 0 }
        },
        attributes: ['ingredient_id', 'actual_price'],
        order: [['ingredient_id', 'ASC'], ['actual_price', 'ASC']],
        raw: true
    });
    // Grouper par ingredient_id
    const grouped = new Map();
    for (const p of prices) {
        if (!grouped.has(p.ingredient_id)) grouped.set(p.ingredient_id, []);
        grouped.get(p.ingredient_id).push(parseFloat(p.actual_price));
    }
    // Calculer la médiane pour chaque
    const result = new Map();
    for (const [id, vals] of grouped) {
        const mid = Math.floor(vals.length / 2);
        const median = vals.length % 2 === 0
            ? (vals[mid - 1] + vals[mid]) / 2
            : vals[mid];
        result.set(id, Math.round(median * 100) / 100);
    }
    return result;
};

/**
 * Récupérer toutes les listes de courses d'un foyer
 * GET /api/v1/households/:householdId/shopping
 */
const getLists = catchAsync(async (req, res) => {
    const { householdId } = req.params;

    const lists = await ShoppingList.findAll({
        where: { household_id: householdId },
        attributes: {
            include: [
                [literal('(SELECT COUNT(*) FROM shopping_items WHERE shopping_items.list_id = ShoppingList.id)'), 'item_count'],
                [literal('(SELECT COUNT(*) FROM shopping_items WHERE shopping_items.list_id = ShoppingList.id AND shopping_items.is_checked = 1)'), 'checked_count']
            ]
        },
        include: [{
            model: User,
            as: 'creator',
            attributes: ['id', 'name', 'avatar_url']
        }],
        order: [['created_at', 'DESC']]
    });

    res.json({
        success: true,
        data: lists
    });
});

/**
 * Récupérer une liste avec ses items
 * GET /api/v1/households/:householdId/shopping/:listId
 */
const getListById = catchAsync(async (req, res) => {
    const { householdId, listId } = req.params;

    const list = await ShoppingList.findOne({
        where: { id: listId, household_id: householdId },
        include: [
            {
                model: ShoppingItem,
                as: 'items',
                include: [{
                    model: Ingredient,
                    as: 'ingredient',
                    attributes: ['id', 'name', 'category', 'default_unit', 'nutrition_per_100g']
                }]
            },
            {
                model: User,
                as: 'creator',
                attributes: ['id', 'name']
            }
        ]
    });

    if (!list) {
        throw ApiError.notFound('Liste non trouvée');
    }

    res.json({
        success: true,
        data: list
    });
});

/**
 * Récupérer la liste active du foyer
 * GET /api/v1/households/:householdId/shopping/active
 */
const getActiveList = catchAsync(async (req, res) => {
    const { householdId } = req.params;

    let list = await ShoppingList.findOne({
        where: { household_id: householdId, status: 'active' },
        include: [
            {
                model: ShoppingItem,
                as: 'items',
                include: [{
                    model: Ingredient,
                    as: 'ingredient',
                    attributes: ['id', 'name', 'category', 'default_unit', 'nutrition_per_100g']
                }]
            }
        ],
        order: [[{ model: ShoppingItem, as: 'items' }, 'is_checked', 'ASC']]
    });

    // Si pas de liste active, en créer une
    if (!list) {
        list = await ShoppingList.create({
            id: uuidv4(),
            household_id: householdId,
            name: 'Liste de courses',
            status: 'active',
            created_by: req.userId
        });

        // Recharger avec les associations
        list = await ShoppingList.findByPk(list.id, {
            include: [{
                model: ShoppingItem,
                as: 'items'
            }]
        });
    }

    res.json({
        success: true,
        data: list
    });
});

/**
 * Créer une nouvelle liste de courses
 * POST /api/v1/households/:householdId/shopping
 */
const createList = catchAsync(async (req, res) => {
    const { householdId } = req.params;
    const { name, planned_date } = req.body;

    const list = await ShoppingList.create({
        id: uuidv4(),
        household_id: householdId,
        name: name || 'Liste de courses',
        status: req.body.status || 'active',
        planned_date,
        plan_id: req.body.plan_id || null,
        week_reference: req.body.week_reference || null,
        created_by: req.userId
    });

    res.status(201).json({
        success: true,
        data: list
    });
});

/**
 * Ajouter un article à une liste
 * POST /api/v1/households/:householdId/shopping/:listId/items
 */
const addItem = catchAsync(async (req, res) => {
    const { listId } = req.params;
    const { ingredient_id, quantity, unit, notes } = req.body;

    if (!ingredient_id) {
        throw ApiError.badRequest('ingredient_id requis');
    }

    // Résoudre l'unité par défaut et le prix estimé depuis l'ingrédient
    let resolvedUnit = unit;
    if (!unit) {
        const ingredient = await Ingredient.findByPk(ingredient_id, { attributes: ['default_unit'] });
        if (ingredient) {
            resolvedUnit = ingredient.default_unit || 'pièce';
        }
    }
    const estimatedPrice = await getMedianPrice(ingredient_id);

    const item = await ShoppingItem.create({
        id: uuidv4(),
        list_id: listId,
        ingredient_id,
        custom_name: null,
        quantity: quantity || 1,
        unit: resolvedUnit,
        estimated_price: estimatedPrice,
        notes,
        is_checked: false
    });

    // Recharger avec l'ingrédient
    const fullItem = await ShoppingItem.findByPk(item.id, {
        include: [{
            model: Ingredient,
            as: 'ingredient',
            attributes: ['id', 'name', 'category', 'default_unit', 'nutrition_per_100g']
        }]
    });

    // Recalculer total_estimated de la liste
    if (estimatedPrice) {
        try {
            const allItems = await ShoppingItem.findAll({ where: { list_id: listId }, attributes: ['estimated_price'], raw: true });
            const totalEstimated = allItems.reduce((sum, i) => sum + (parseFloat(i.estimated_price) || 0), 0);
            await ShoppingList.update({ total_estimated: Math.round(totalEstimated * 100) / 100 }, { where: { id: listId } });
        } catch (_e) { logger.debug('Non-critical total update failed:', _e?.message); }
    }

    res.status(201).json({
        success: true,
        data: fullItem
    });
});

/**
 * Mettre à jour un article (toggle checked, quantité, etc.)
 * PATCH /api/v1/households/:householdId/shopping/:listId/items/:itemId
 */
const updateItem = catchAsync(async (req, res) => {
    const { itemId } = req.params;
    const { is_checked, quantity, notes, actual_price } = req.body;

    const item = await ShoppingItem.findByPk(itemId);
    if (!item) {
        throw ApiError.notFound('Article non trouvé');
    }

    // Mettre à jour les champs
    if (is_checked !== undefined) {
        item.is_checked = is_checked;
        item.checked_at = is_checked ? new Date() : null;
        if (is_checked) {
            item.purchased_by = req.userId;
        }
    }
    if (quantity !== undefined) item.quantity = quantity;
    if (notes !== undefined) item.notes = notes;
    if (actual_price !== undefined) item.actual_price = actual_price;

    await item.save();

    // Auto-recalculate total_actual when an item is checked with a price
    if (is_checked !== undefined || actual_price !== undefined) {
        try {
            const allItems = await ShoppingItem.findAll({ where: { list_id: item.list_id } });
            const totalActual = allItems.reduce((sum, i) => sum + (i.is_checked && i.actual_price ? parseFloat(i.actual_price) : 0), 0);
            await ShoppingList.update(
                { total_actual: Math.round(totalActual * 100) / 100 },
                { where: { id: item.list_id } }
            );
        } catch (e) { logger.debug('Non-critical total update failed:', e?.message); }
    }

    res.json({
        success: true,
        data: item
    });
});

/**
 * Supprimer un article
 * DELETE /api/v1/households/:householdId/shopping/:listId/items/:itemId
 */
const deleteItem = catchAsync(async (req, res) => {
    const { itemId } = req.params;

    const item = await ShoppingItem.findByPk(itemId);
    if (!item) {
        throw ApiError.notFound('Article non trouvé');
    }

    await item.destroy();

    res.json({
        success: true,
        message: 'Article supprimé'
    });
});

/**
 * Supprimer tous les articles cochés
 * DELETE /api/v1/households/:householdId/shopping/:listId/items/checked
 */
const clearChecked = catchAsync(async (req, res) => {
    const { listId } = req.params;

    const deleted = await ShoppingItem.destroy({
        where: { list_id: listId, is_checked: true }
    });

    res.json({
        success: true,
        message: `${deleted} article(s) supprimé(s)`
    });
});

/**
 * Compléter une liste (archiver)
 * POST /api/v1/households/:householdId/shopping/:listId/complete
 */
const completeList = catchAsync(async (req, res) => {
    const { listId } = req.params;

    const list = await ShoppingList.findByPk(listId);
    if (!list) {
        throw ApiError.notFound('Liste non trouvée');
    }

    // Calculer le total réel
    const items = await ShoppingItem.findAll({
        where: { list_id: listId }
    });

    const totalActual = items.reduce((sum, item) =>
        sum + (parseFloat(item.actual_price) || 0), 0
    );

    list.status = 'completed';
    list.total_actual = totalActual;
    await list.save();

    res.json({
        success: true,
        data: list
    });
});

/**
 * Générer la liste de courses depuis le planning
 * POST /api/v1/households/:householdId/shopping/:listId/generate
 */
const generateFromPlanning = catchAsync(async (req, res) => {
    const { householdId, listId } = req.params;
    const { start_date, end_date, deduct_stock = true } = req.body;

    if (!start_date || !end_date) {
        throw ApiError.badRequest('start_date et end_date sont requis');
    }

    // Vérifier que la liste existe
    const list = await ShoppingList.findOne({
        where: { id: listId, household_id: householdId }
    });
    if (!list) {
        throw ApiError.notFound('Liste non trouvée');
    }

    // Lier au plan si fourni
    if (req.body.plan_id) {
        list.plan_id = req.body.plan_id;
        await list.save();
    }

    // Récupérer les repas planifiés pour la période
    const plannedMeals = await MealPlanItem.findAll({
        where: {
            planned_date: {
                [Op.between]: [start_date, end_date]
            }
        },
        include: [{
            model: Recipe,
            as: 'recipe',
            include: [{
                model: RecipeIngredient,
                as: 'recipeIngredients',
                include: [{
                    model: Ingredient,
                    as: 'ingredient'
                }]
            }]
        }]
    });

    if (plannedMeals.length === 0) {
        return res.json({
            success: true,
            message: 'Aucun repas planifié sur cette période',
            data: { added: 0 }
        });
    }

    // Agréger les ingrédients par ID
    const ingredientMap = new Map();

    for (const meal of plannedMeals) {
        const servings = meal.servings || 1;
        const recipe = meal.recipe;

        if (!recipe || !recipe.recipeIngredients) continue;

        for (const ri of recipe.recipeIngredients) {
            const ingredient = ri.ingredient;
            if (!ingredient) continue;

            const key = ingredient.id;
            const quantity = (parseFloat(ri.quantity) || 1) * servings;

            if (ingredientMap.has(key)) {
                const existing = ingredientMap.get(key);
                existing.quantity += quantity;
            } else {
                ingredientMap.set(key, {
                    ingredient_id: ingredient.id,
                    name: ingredient.name,
                    quantity: quantity,
                    unit: ri.unit || ingredient.default_unit || 'unité',
                    category: ingredient.category
                });
            }
        }
    }

    // Optionnel : déduire le stock existant
    if (deduct_stock) {
        const stockItems = await StockItem.findAll({
            where: { household_id: householdId }
        });

        for (const stock of stockItems) {
            if (ingredientMap.has(stock.ingredient_id)) {
                const needed = ingredientMap.get(stock.ingredient_id);
                const inStock = parseFloat(stock.quantity) || 0;
                needed.quantity = Math.max(0, needed.quantity - inStock);

                // Supprimer si on n'a plus besoin
                if (needed.quantity <= 0) {
                    ingredientMap.delete(stock.ingredient_id);
                }
            }
        }
    }

    // Récupérer les prix médians pour tous les ingrédients en une requête
    const medianPrices = await getMedianPricesBatch([...ingredientMap.keys()]);

    // Batch : récupérer tous les items existants de la liste en une seule requête
    const allIngredientIds = [...ingredientMap.keys()];
    const existingItems = allIngredientIds.length > 0
        ? await ShoppingItem.findAll({
            where: { list_id: listId, ingredient_id: { [Op.in]: allIngredientIds } }
        })
        : [];
    const existingMap = new Map(existingItems.map(item => [item.ingredient_id, item]));

    // Créer ou mettre à jour les items de la liste
    const createdItems = [];
    for (const [ingredientId, data] of ingredientMap) {
        const exists = existingMap.get(ingredientId);

        if (exists) {
            exists.quantity = parseFloat(exists.quantity) + data.quantity;
            await exists.save();
            createdItems.push(exists);
        } else {
            const item = await ShoppingItem.create({
                id: uuidv4(),
                list_id: listId,
                ingredient_id: ingredientId,
                custom_name: null,
                quantity: data.quantity,
                unit: data.unit,
                estimated_price: medianPrices.get(ingredientId) || null,
                is_checked: false
            });
            createdItems.push(item);
        }
    }

    // Recalculer total_estimated de la liste
    try {
        const allItems = await ShoppingItem.findAll({ where: { list_id: listId }, attributes: ['estimated_price'], raw: true });
        const totalEstimated = allItems.reduce((sum, i) => sum + (parseFloat(i.estimated_price) || 0), 0);
        await ShoppingList.update({ total_estimated: Math.round(totalEstimated * 100) / 100 }, { where: { id: listId } });
    } catch (_e) { logger.debug('Non-critical total update failed:', _e?.message); }

    res.json({
        success: true,
        message: `${createdItems.length} ingrédient(s) ajouté(s) depuis ${plannedMeals.length} repas planifié(s)`,
        data: {
            added: createdItems.length,
            meals_count: plannedMeals.length
        }
    });
});

const openrouterService = require('../services/ai/openrouter.service');

/**
 * Obtenir des substituts pour un ingrédient
 * GET /api/v1/households/:householdId/shopping/substitutes/:ingredient
 */
const getSubstitutes = catchAsync(async (req, res) => {
    const { ingredient } = req.params;
    const { recipe } = req.query;

    if (!ingredient) {
        throw ApiError.badRequest('Ingrédient requis');
    }

    const substitutes = await openrouterService.suggestSubstitutes(ingredient, recipe);

    res.json({
        success: true,
        data: {
            original: ingredient,
            substitutes: substitutes
        }
    });
});

/**
 * Trier la liste de courses par rayons
 * POST /api/v1/households/:householdId/shopping/:listId/sort
 */
const sortByAisle = catchAsync(async (req, res) => {
    const { listId } = req.params;
    const { store_type = 'supermarket' } = req.body;

    const list = await ShoppingList.findOne({
        where: { id: listId },
        include: [{
            model: ShoppingItem,
            as: 'items',
            include: [{
                model: Ingredient,
                as: 'ingredient',
                attributes: ['id', 'name', 'category']
            }]
        }]
    });

    if (!list) {
        throw ApiError.notFound('Liste non trouvée');
    }

    // Extraire les noms des articles
    const itemNames = list.items.map(item =>
        item.ingredient?.name || item.custom_name
    ).filter(Boolean);

    if (itemNames.length === 0) {
        return res.json({
            success: true,
            data: { aisles: [], message: 'Aucun article à trier' }
        });
    }

    const sorted = await openrouterService.sortByAisle(itemNames, store_type);

    res.json({
        success: true,
        data: sorted
    });
});

/**
 * Récupérer le résumé budget (4 dernières semaines + budget cible)
 * GET /api/v1/households/:householdId/shopping/budget-summary
 */
const getBudgetSummary = catchAsync(async (req, res) => {
    const { householdId } = req.params;

    // 4 dernières semaines de listes complétées
    const fourWeeksAgo = new Date();
    fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28);

    const lists = await ShoppingList.findAll({
        where: {
            household_id: householdId,
            status: 'completed',
            created_at: { [Op.gte]: fourWeeksAgo }
        },
        order: [['created_at', 'DESC']],
        attributes: ['id', 'name', 'total_estimated', 'total_actual', 'week_reference', 'created_at']
    });

    // Budget cible depuis UserProfile
    let weeklyBudget = null;
    try {
        const { UserProfile } = require('../models');
        const profile = await UserProfile.findOne({ where: { user_id: req.userId } });
        weeklyBudget = profile?.weekly_budget || null;
    } catch (e) { /* no profile */ }

    // Calcul mois en cours
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthTotal = lists
        .filter(l => new Date(l.created_at) >= monthStart)
        .reduce((sum, l) => sum + (parseFloat(l.total_actual) || 0), 0);

    // Tendance : comparer 2 dernières semaines
    const recentWeeks = lists.slice(0, 2);
    let trend = null;
    if (recentWeeks.length === 2) {
        const recent = parseFloat(recentWeeks[0].total_actual) || 0;
        const prev = parseFloat(recentWeeks[1].total_actual) || 0;
        if (prev > 0) {
            trend = recent > prev ? 'up' : recent < prev ? 'down' : 'stable';
        }
    }

    res.json({
        success: true,
        data: {
            weeks: lists.map(l => ({
                id: l.id,
                name: l.name,
                total_estimated: parseFloat(l.total_estimated) || 0,
                total_actual: parseFloat(l.total_actual) || 0,
                week_reference: l.week_reference,
                created_at: l.created_at
            })),
            weekly_budget: weeklyBudget,
            month_total: Math.round(monthTotal * 100) / 100,
            trend
        }
    });
});

/**
 * Supprimer une liste de courses
 * DELETE /api/v1/households/:householdId/shopping/:listId
 */
const deleteList = catchAsync(async (req, res) => {
    const { householdId, listId } = req.params;

    const list = await ShoppingList.findOne({
        where: { id: listId, household_id: householdId }
    });

    if (!list) {
        throw ApiError.notFound('Liste non trouvée');
    }

    await list.destroy();

    res.json({
        success: true,
        message: 'Liste supprimée'
    });
});

module.exports = {
    getLists,
    getListById,
    getActiveList,
    createList,
    addItem,
    updateItem,
    deleteItem,
    clearChecked,
    completeList,
    generateFromPlanning,
    getSubstitutes,
    sortByAisle,
    getBudgetSummary,
    deleteList
};

