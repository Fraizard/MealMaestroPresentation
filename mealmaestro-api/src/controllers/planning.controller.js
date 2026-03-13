const { UserProfile, Recipe, RecipeIngredient, Household, HouseholdMember, StockItem, Ingredient, MealPlan, MealPlanItem, Favorite } = require('../models');
const { Op } = require('sequelize');
const { catchAsync, ApiError, logger } = require('../utils');
const openrouterService = require('../services/ai/openrouter.service');
const resolveIngredientByName = require('../utils/resolveIngredient');
const { enrichProfileWithDefaults } = require('../utils/nutritionDefaults');
const { v4: uuidv4 } = require('uuid');

const RECIPE_CATEGORY_MAP = {
    'entree': 'entree',
    'entrée': 'entree',
    'starter': 'entree',
    'appetizer': 'entree',
    'plat': 'plat',
    'main': 'plat',
    'main_course': 'plat',
    'dessert': 'dessert',
    'petit-dejeuner': 'breakfast',
    'petit déjeuner': 'breakfast',
    'petit_dejeuner': 'breakfast',
    'breakfast': 'breakfast',
    'boisson': 'drink',
    'drink': 'drink',
    'collation': 'snack',
    'snack': 'snack'
};

const MEAL_TYPE_MAP = {
    breakfast: 'breakfast',
    petit_dejeuner: 'breakfast',
    'petit-déjeuner': 'breakfast',
    'petit déjeuner': 'breakfast',
    lunch: 'lunch',
    dejeuner: 'lunch',
    déjeuner: 'lunch',
    midi: 'lunch',
    dinner: 'dinner',
    diner: 'dinner',
    dîner: 'dinner',
    soir: 'dinner',
    snack: 'snack',
    snacks: 'snack',
    collation: 'snack',
    collations: 'snack'
};

const normalizeKey = (value) => String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s-]+/g, '_');

const normalizeRecipeCategory = (value) => {
    const normalized = normalizeKey(value).replace(/_/g, '-');
    return RECIPE_CATEGORY_MAP[normalized] || 'plat';
};

const normalizeMealType = (value) => {
    const normalized = normalizeKey(value);
    return MEAL_TYPE_MAP[normalized] || null;
};

const UNIT_TO_GRAMS = {
    g: 1,
    gr: 1,
    gramme: 1,
    grammes: 1,
    kg: 1000,
    kilogramme: 1000,
    kilogrammes: 1000,
    mg: 0.001,
    ml: 1,
    cl: 10,
    l: 1000,
    litre: 1000,
    litres: 1000
};

const toPositiveNumber = (value) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    return parsed;
};

const toGrams = (quantity, unit, fallbackUnit = null) => {
    const qty = toPositiveNumber(quantity);
    if (!qty) return null;

    const normalizedUnit = normalizeKey(unit).replace(/_/g, '');
    const normalizedFallback = normalizeKey(fallbackUnit).replace(/_/g, '');
    const factor = UNIT_TO_GRAMS[normalizedUnit] || UNIT_TO_GRAMS[normalizedFallback] || null;

    if (!factor) return null;
    return qty * factor;
};

const round2 = (value) => Math.round(value * 100) / 100;

const computeIngredientNutritionTotals = (nutritionPer100g, grams) => {
    if (!nutritionPer100g || !grams || grams <= 0) return null;
    const ratio = grams / 100;
    return {
        calories: (Number(nutritionPer100g.calories) || 0) * ratio,
        protein_g: (Number(nutritionPer100g.protein_g) || 0) * ratio,
        carbs_g: (Number(nutritionPer100g.carbs_g) || 0) * ratio,
        fat_g: (Number(nutritionPer100g.fat_g) || 0) * ratio,
        fiber_g: (Number(nutritionPer100g.fiber_g) || 0) * ratio
    };
};

const normalizeListField = (value) => {
    if (Array.isArray(value)) return value.filter(Boolean);

    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) return [];

        try {
            const parsed = JSON.parse(trimmed);
            if (Array.isArray(parsed)) return parsed.filter(Boolean);
            if (typeof parsed === 'string') return [parsed].filter(Boolean);
        } catch (_error) {
            return [trimmed];
        }
    }

    if (value && typeof value === 'object') {
        return Object.values(value).filter(Boolean);
    }

    return [];
};

/**
 * Génère un planning hebdomadaire via IA
 * POST /api/v1/planning/generate-week
 */
const generateWeeklyPlanning = catchAsync(async (req, res) => {
    const { customInstructions, useStock = true, canCreateNew = true, daysToGenerate = 7 } = req.body;

    logger.info(`[AI Planning] Starting generation for user: ${req.userId}`);

    // 1. Récupérer le profil utilisateur
    const userProfile = await UserProfile.findOne({
        where: { user_id: req.userId }
    });

    if (!userProfile) {
        logger.info('[AI Planning] No user profile found');
        throw ApiError.notFound('User profile not found. Please complete your profile first.');
    }

    logger.info('[AI Planning] User profile found');

    // 2. Récupérer le foyer actif
    const activeMembership = await HouseholdMember.findOne({
        where: { user_id: req.userId, is_active_household: true }
    });

    if (!activeMembership) {
        logger.info('[AI Planning] No active household');
        throw ApiError.badRequest('No active household found. Please select a household first.');
    }

    const householdId = activeMembership.household_id;
    logger.info(`[AI Planning] Household ID: ${householdId}`);

    // 3. Récupérer les recettes des membres du foyer
    // D'abord, récupérer tous les user_ids du foyer
    const householdMembers = await HouseholdMember.findAll({
        where: { household_id: householdId },
        attributes: ['user_id']
    });
    const memberUserIds = householdMembers.map(m => m.user_id);
    logger.info(`[AI Planning] Household members: ${memberUserIds.length}`);

    if (memberUserIds.length === 0) {
        throw ApiError.internal('Household has no members — data inconsistency');
    }

    // 4. Récupérer le stock si demandé (avec gestion d'erreur)
    let stockItems = [];
    if (useStock) {
        try {
            const stockEntries = await StockItem.findAll({
                where: { household_id: householdId },
                include: [{ model: Ingredient, as: 'ingredient' }]
            });
            stockItems = stockEntries.map(s => ({
                name: s.ingredient?.name || 'Inconnu',
                quantity: s.quantity || 1,
                unit: s.unit || 'pièce',
                expiry_date: s.expiry_date || null
            }));
            logger.info(`[AI Planning] Found stock items: ${stockItems.length}`);
        } catch (stockError) {
            logger.warn(`[AI Planning] Stock query skipped: ${stockError.message}`);
        }
    }

    // 5. Enrichir le profil avec valeurs de référence si manquantes
    const enrichedProfile = enrichProfileWithDefaults(userProfile.toJSON(), memberUserIds.length);
    logger.info(`[AI Planning] Profil enrichi — calories: ${enrichedProfile.daily_calories_target} (${enrichedProfile._calories_source || 'renseigné'})`);

    // 6. Agréger les allergies/restrictions de TOUS les membres du foyer (B5)
    const allProfiles = await UserProfile.findAll({
        where: { user_id: { [Op.in]: memberUserIds } }
    });
    const allAllergies = new Set(normalizeListField(enrichedProfile.allergies));
    const allRestrictions = new Set(normalizeListField(enrichedProfile.dietary_restrictions));
    for (const p of allProfiles) {
        normalizeListField(p.allergies).forEach(a => allAllergies.add(a));
        normalizeListField(p.dietary_restrictions).forEach(r => allRestrictions.add(r));
    }
    enrichedProfile.allergies = [...allAllergies];
    enrichedProfile.dietary_restrictions = [...allRestrictions];

    // 7. Récupérer les favoris réels de l'utilisateur (B6)
    const userFavorites = await Favorite.findAll({
        where: { user_id: req.userId },
        attributes: ['recipe_id']
    });
    const favoriteIds = new Set(userFavorites.map(f => f.recipe_id));

    // 8. Récupérer les ingrédients des recettes (B4)
    const recipesWithIngredients = await Recipe.findAll({
        where: { author_id: { [Op.in]: memberUserIds } },
        include: [{
            model: RecipeIngredient,
            as: 'recipeIngredients',
            include: [{ model: Ingredient, as: 'ingredient', attributes: ['name'] }]
        }]
    });

    const enrichedRecipes = recipesWithIngredients.map(r => {
        const json = r.toJSON();
        return {
            ...json,
            is_favorite: favoriteIds.has(json.id),
            ingredients_list: (json.recipeIngredients || []).map(ri => ri.ingredient?.name).filter(Boolean)
        };
    });

    // 9. Appeler le service IA
    logger.info('[AI Planning] Appel OpenRouter...');
    const generatedPlanning = await openrouterService.generateWeeklyPlanning(
        enrichedProfile,
        enrichedRecipes,
        stockItems,
        customInstructions,
        { useStock, canCreateNew, daysToGenerate: Math.min(Math.max(parseInt(daysToGenerate) || 7, 1), 7), memberCount: memberUserIds.length }
    );

    logger.info('[AI Planning] Generation complete');

    res.json({
        success: true,
        data: generatedPlanning
    });
});

/**
 * Régénère un jour spécifique du planning
 * POST /api/v1/planning/regenerate-day
 */
const regenerateDay = catchAsync(async (req, res) => {
    const { dayNumber, currentPlanning, customInstructions } = req.body;

    if (!dayNumber || dayNumber < 1 || dayNumber > 7) {
        throw ApiError.badRequest('Invalid day number (1-7)');
    }

    // Récupérer le profil et les recettes comme ci-dessus
    const userProfile = await UserProfile.findOne({
        where: { user_id: req.userId }
    });

    const activeMembership = await HouseholdMember.findOne({
        where: { user_id: req.userId, is_active_household: true }
    });

    const householdId = activeMembership?.household_id;
    if (!householdId) {
        throw ApiError.badRequest('No active household');
    }

    // Récupérer les recettes des membres du foyer (comme dans generateWeeklyPlanning)
    const householdMembers = await HouseholdMember.findAll({
        where: { household_id: householdId },
        attributes: ['user_id']
    });
    const memberUserIds = householdMembers.map(m => m.user_id);

    if (memberUserIds.length === 0) {
        throw ApiError.internal('Household has no members — data inconsistency');
    }

    const recipes = await Recipe.findAll({
        where: { author_id: { [Op.in]: memberUserIds } }
    });

    // Appeler IA pour un seul jour
    const regenerated = await openrouterService.generateWeeklyPlanning(
        userProfile.toJSON(),
        recipes.map(r => r.toJSON()),
        [],
        `Régénère UNIQUEMENT le jour ${dayNumber}. ${customInstructions || ''}`,
        { useStock: false, canCreateNew: true, daysToGenerate: 1 }
    );

    res.json({
        success: true,
        data: regenerated
    });
});

/**
 * Applique le planning généré (sauvegarde en base)
 * POST /api/v1/planning/apply-generated
 */
/**
 * Applique le planning généré (sauvegarde en base)
 * POST /api/v1/planning/apply-generated
 */
const applyGeneratedPlanning = catchAsync(async (req, res) => {
    const { planning, startDate } = req.body;

    if (!planning || !planning.planning) {
        throw ApiError.badRequest('Invalid planning data');
    }

    const activeMembership = await HouseholdMember.findOne({
        where: { user_id: req.userId, is_active_household: true }
    });

    if (!activeMembership) {
        throw ApiError.badRequest('No active household');
    }

    const householdId = activeMembership.household_id;

    // Calculer le nombre de membres du foyer pour les portions
    const memberCount = await HouseholdMember.count({
        where: { household_id: householdId }
    });
    const servingsCount = memberCount || 1;

    const baseDate = new Date(startDate || new Date());

    // Calculer date de fin (baseDate + 6 jours)
    const endDate = new Date(baseDate);
    endDate.setDate(baseDate.getDate() + 6);

    const startDateStr = baseDate.toISOString().split('T')[0];
    const endDateStr = endDate.toISOString().split('T')[0];

    // 1. Créer ou récupérer le planning conteneur pour cette semaine
    let mealPlan = await MealPlan.findOne({
        where: {
            household_id: householdId,
            start_date: startDateStr,
        }
    });

    if (!mealPlan) {
        mealPlan = await MealPlan.create({
            id: uuidv4(),
            household_id: householdId,
            name: `Planning du ${startDateStr}`,
            start_date: startDateStr,
            end_date: endDateStr,
            status: 'active',
            created_by: req.userId
        });
    }

    const createdItems = [];

    // 2. Créer les items de repas
    for (const day of planning.planning) {
        const planDate = new Date(baseDate);
        planDate.setDate(baseDate.getDate() + day.day - 1);
        const dateStr = planDate.toISOString().split('T')[0];

        for (const [mealTypeRaw, mealData] of Object.entries(day.meals || {})) {
            if (!mealData) continue;

            const mealType = normalizeMealType(mealTypeRaw);
            if (!mealType) {
                continue;
            }

            let recipeId = mealData.recipe_id;

            // Si c'est une nouvelle recette (is_new=true), la créer d'abord
            if (mealData.is_new && mealData.recipe_data) {
                try {
                    // Nettoyage données recette
                    const safeImageUrl = mealData.recipe_data.image_url && !mealData.recipe_data.image_url.startsWith('blob:')
                        ? mealData.recipe_data.image_url
                        : null;

                    const newRecipe = await Recipe.create({
                        id: uuidv4(),
                        household_id: householdId,
                        author_id: req.userId,
                        title: mealData.recipe_data.title,
                        description: mealData.recipe_data.description,
                        category: normalizeRecipeCategory(mealData.recipe_data.category),
                        prep_time_min: mealData.recipe_data.prep_time_min || 15,
                        cook_time_min: mealData.recipe_data.cook_time_min || 30,
                        servings: mealData.recipe_data.servings || 4,
                        difficulty: mealData.recipe_data.difficulty || 'medium',
                        image_url: safeImageUrl
                    });
                    recipeId = newRecipe.id;

                    // Résoudre et lier les ingrédients (uniquement ceux présents en BD)
                    const aiIngredients = mealData.recipe_data.ingredients || [];
                    const nutritionTotals = {
                        calories: 0,
                        protein_g: 0,
                        carbs_g: 0,
                        fat_g: 0,
                        fiber_g: 0
                    };
                    let nutritionContribCount = 0;

                    for (let idx = 0; idx < aiIngredients.length; idx++) {
                        const aiIng = aiIngredients[idx];
                        const ingName = aiIng.ingredient_name || aiIng.name;
                        if (!ingName) continue;

                        const dbIng = await resolveIngredientByName(ingName);
                        if (!dbIng) {
                            logger.warn(`[AI Planning] Ingrédient ignoré (absent BD): "${ingName}"`);
                            continue;
                        }

                        const quantity = aiIng.quantity || 0;
                        const unit = aiIng.unit || dbIng.default_unit || 'g';

                        await RecipeIngredient.create({
                            id: uuidv4(),
                            recipe_id: newRecipe.id,
                            ingredient_id: dbIng.id,
                            quantity,
                            unit,
                            display_order: idx
                        });

                        const grams = toGrams(quantity, unit, dbIng.default_unit);
                        const ingredientNutrition = computeIngredientNutritionTotals(dbIng.nutrition_per_100g, grams);

                        if (ingredientNutrition) {
                            nutritionTotals.calories += ingredientNutrition.calories;
                            nutritionTotals.protein_g += ingredientNutrition.protein_g;
                            nutritionTotals.carbs_g += ingredientNutrition.carbs_g;
                            nutritionTotals.fat_g += ingredientNutrition.fat_g;
                            nutritionTotals.fiber_g += ingredientNutrition.fiber_g;
                            nutritionContribCount += 1;
                        }
                    }

                    if (nutritionContribCount > 0) {
                        const servings = Math.max(1, Number(newRecipe.servings) || 1);
                        await newRecipe.update({
                            nutrition_per_serving: {
                                calories: Math.round(nutritionTotals.calories / servings),
                                protein_g: round2(nutritionTotals.protein_g / servings),
                                carbs_g: round2(nutritionTotals.carbs_g / servings),
                                fat_g: round2(nutritionTotals.fat_g / servings),
                                fiber_g: round2(nutritionTotals.fiber_g / servings)
                            }
                        });
                    }
                } catch (err) {
                    logger.error(`[AI Planning] Error creating new recipe: ${err.message}`);
                    continue; // Skip si échec création recette
                }
            }

            if (recipeId) {
                // Créer l'item de planning
                const item = await MealPlanItem.create({
                    id: uuidv4(),
                    plan_id: mealPlan.id,
                    recipe_id: recipeId,
                    planned_date: dateStr,
                    meal_type: mealType,
                    servings: servingsCount
                });
                createdItems.push(item);
            }
        }
    }

    res.json({
        success: true,
        message: `${createdItems.length} repas planifiés`,
        data: {
            count: createdItems.length,
            plan_id: mealPlan.id
        }
    });
});

/**
 * Vide le planning actif de la semaine
 * DELETE /api/v1/planning/current
 */
const clearCurrentPlanning = catchAsync(async (req, res) => {
    const activeMembership = await HouseholdMember.findOne({
        where: { user_id: req.userId, is_active_household: true }
    });

    if (!activeMembership) {
        throw ApiError.badRequest('No active household');
    }

    const today = new Date().toISOString().split('T')[0];

    // Trouver le planning actif qui couvre aujourd'hui
    const mealPlan = await MealPlan.findOne({
        where: {
            household_id: activeMembership.household_id,
            status: 'active',
            start_date: { [Op.lte]: today },
            end_date: { [Op.gte]: today }
        }
    });

    if (mealPlan) {
        // Supprimer les items
        await MealPlanItem.destroy({
            where: { plan_id: mealPlan.id }
        });
        // Supprimer le plan
        await mealPlan.destroy();
    }

    res.json({
        success: true,
        message: 'Planning supprimé'
    });
});

/**
 * Marquer un repas comme consommé et décrémenter le stock automatiquement
 * POST /api/v1/planning/:mealId/consume
 */
const consumeMeal = catchAsync(async (req, res) => {
    const { mealId } = req.params;
    const requestedServings = Number(req.body?.servings);

    // 1. Récupérer l'item de planning avec la recette
    const mealItem = await MealPlanItem.findByPk(mealId, {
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

    if (!mealItem) {
        throw ApiError.notFound('Repas non trouvé');
    }

    // Vérifier que l'utilisateur a accès à ce planning
    const mealPlan = await MealPlan.findByPk(mealItem.plan_id);
    if (!mealPlan) {
        throw ApiError.notFound('Planning non trouvé');
    }

    const householdId = mealPlan.household_id;

    // Vérifier si déjà consommé
    if (mealItem.status === 'consumed') {
        return res.json({
            success: true,
            message: 'Ce repas a déjà été marqué comme consommé',
            data: { already_consumed: true }
        });
    }

    // 2. Décrémenter le stock pour chaque ingrédient de la recette
    const stockUpdates = [];
    const recipeServings = mealItem.recipe?.servings || 4;
    const effectiveServings = Number.isFinite(requestedServings) && requestedServings > 0
        ? requestedServings
        : (mealItem.servings || recipeServings || 1);
    const servingsMultiplier = effectiveServings / recipeServings;

    if (mealItem.recipe?.recipeIngredients) {
        // Batch : récupérer tous les articles stock en une seule requête
        const ingredientIds = mealItem.recipe.recipeIngredients
            .map(ri => ri.ingredient_id)
            .filter(Boolean);

        const stockItems = ingredientIds.length > 0
            ? await StockItem.findAll({
                where: {
                    household_id: householdId,
                    ingredient_id: { [Op.in]: ingredientIds }
                }
            })
            : [];

        const stockMap = new Map(stockItems.map(si => [si.ingredient_id, si]));

        for (const recipeIng of mealItem.recipe.recipeIngredients) {
            if (!recipeIng.ingredient_id) continue;

            const stockItem = stockMap.get(recipeIng.ingredient_id);

            if (stockItem) {
                const qtyVal = parseFloat(recipeIng.quantity);
                const quantityToDeduct = (isNaN(qtyVal) ? 0 : qtyVal) * servingsMultiplier;
                const currentQty = parseFloat(stockItem.quantity);
                const newQuantity = Math.max(0, currentQty - quantityToDeduct);

                if (newQuantity > 0) {
                    stockItem.quantity = newQuantity;
                    await stockItem.save();
                    stockUpdates.push({
                        ingredient: recipeIng.ingredient?.name,
                        deducted: quantityToDeduct,
                        remaining: newQuantity,
                        unit: stockItem.unit
                    });
                } else {
                    await stockItem.destroy();
                    stockUpdates.push({
                        ingredient: recipeIng.ingredient?.name,
                        deducted: quantityToDeduct,
                        remaining: 0,
                        unit: stockItem.unit,
                        removed: true
                    });
                }
            }
        }
    }

    // 3. Marquer le repas comme consommé
    mealItem.status = 'consumed';
    mealItem.servings = effectiveServings;
    mealItem.consumed_at = new Date();
    await mealItem.save();

    res.json({
        success: true,
        message: `Repas consommé ! ${stockUpdates.length} ingrédient(s) déduit(s) du stock.`,
        data: {
            meal_id: mealId,
            recipe_name: mealItem.recipe?.title,
            stock_updates: stockUpdates
        }
    });
});

/**
 * Annuler la consommation d'un repas et restaurer le stock
 * POST /api/v1/planning/:mealId/unconsume
 */
const unconsumeMeal = catchAsync(async (req, res) => {
    const { mealId } = req.params;

    const mealItem = await MealPlanItem.findByPk(mealId, {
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

    if (!mealItem) {
        throw ApiError.notFound('Repas non trouvé');
    }

    if (mealItem.status !== 'consumed') {
        return res.json({
            success: true,
            message: 'Ce repas n\'est pas marqué comme consommé',
            data: { not_consumed: true }
        });
    }

    const mealPlan = await MealPlan.findByPk(mealItem.plan_id);
    if (!mealPlan) {
        throw ApiError.notFound('Planning non trouvé');
    }

    const householdId = mealPlan.household_id;

    // Restaurer le stock pour chaque ingrédient
    const stockUpdates = [];
    const recipeServings = mealItem.recipe?.servings || 4;
    const consumedServings = mealItem.servings || recipeServings || 1;
    const restoreMultiplier = consumedServings / recipeServings;

    if (mealItem.recipe?.recipeIngredients) {
        // Batch : récupérer tous les articles stock en une seule requête
        const ingredientIds = mealItem.recipe.recipeIngredients
            .map(ri => ri.ingredient_id)
            .filter(Boolean);

        const stockItems = ingredientIds.length > 0
            ? await StockItem.findAll({
                where: {
                    household_id: householdId,
                    ingredient_id: { [Op.in]: ingredientIds }
                }
            })
            : [];

        const stockMap = new Map(stockItems.map(si => [si.ingredient_id, si]));

        for (const recipeIng of mealItem.recipe.recipeIngredients) {
            if (!recipeIng.ingredient_id) continue;

            const qtyVal = parseFloat(recipeIng.quantity);
            const quantityToRestore = (isNaN(qtyVal) ? 0 : qtyVal) * restoreMultiplier;
            if (quantityToRestore <= 0) continue;

            const stockItem = stockMap.get(recipeIng.ingredient_id);

            if (stockItem) {
                const currentQty = parseFloat(stockItem.quantity);
                const newQuantity = currentQty + quantityToRestore;
                stockItem.quantity = newQuantity;
                try {
                    await stockItem.save();
                } catch (err) {
                    logger.error(`[Unconsume Error] Save failed: ${err.message}`);
                    throw err;
                }
                stockUpdates.push({
                    ingredient: recipeIng.ingredient?.name,
                    restored: quantityToRestore,
                    new_quantity: newQuantity,
                    unit: stockItem.unit
                });
            } else if (householdId) {
                await StockItem.create({
                    id: uuidv4(),
                    household_id: householdId,
                    ingredient_id: recipeIng.ingredient_id,
                    quantity: quantityToRestore,
                    unit: recipeIng.unit || recipeIng.ingredient?.default_unit || 'g'
                });
                stockUpdates.push({
                    ingredient: recipeIng.ingredient?.name,
                    restored: quantityToRestore,
                    new_quantity: quantityToRestore,
                    unit: recipeIng.unit || 'g',
                    recreated: true
                });
            }
        }
    }

    // Remettre le statut à planned
    mealItem.status = 'planned';
    mealItem.consumed_at = null;
    await mealItem.save();

    res.json({
        success: true,
        message: `Repas déconsommé ! ${stockUpdates.length} ingrédient(s) restauré(s) dans le stock.`,
        data: {
            meal_id: mealId,
            recipe_name: mealItem.recipe?.title,
            stock_updates: stockUpdates
        }
    });
});

/**
 * Modifier un repas consommé (changer la recette réelle, ajouter des notes)
 * PATCH /api/v1/planning/:mealId/edit-consumed
 */
const editConsumedMeal = catchAsync(async (req, res) => {
    const { mealId } = req.params;
    const { actual_recipe_id, notes } = req.body;

    const meal = await MealPlanItem.findByPk(mealId, {
        include: [{ model: Recipe, as: 'recipe', attributes: ['id', 'title'] }]
    });

    if (!meal) {
        throw ApiError.notFound('Repas non trouvé');
    }

    if (meal.status !== 'consumed') {
        throw ApiError.badRequest('Seuls les repas consommés peuvent être modifiés');
    }

    if (actual_recipe_id) {
        const actualRecipe = await Recipe.findByPk(actual_recipe_id);
        if (!actualRecipe) throw ApiError.notFound('Recette non trouvée');
        meal.actual_recipe_id = actual_recipe_id;
    }

    if (notes !== undefined) {
        meal.notes = notes;
    }

    await meal.save();

    res.json({
        success: true,
        data: meal,
        message: 'Repas modifié'
    });
});

module.exports = {
    generateWeeklyPlanning,
    regenerateDay,
    applyGeneratedPlanning,
    clearCurrentPlanning,
    consumeMeal,
    unconsumeMeal,
    editConsumedMeal
};

