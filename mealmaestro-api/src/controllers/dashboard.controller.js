/**
 * Contrôleur Dashboard - Données pour la page d'accueil
 */

const { MealPlanItem, MealPlan, Recipe, RecipeIngredient, StockItem, Ingredient, Favorite, ShoppingList, UserProfile } = require('../models');
const { catchAsync } = require('../utils');
const { Op } = require('sequelize');

const parseJsonSafely = (value) => {
    if (!value) return null;
    if (typeof value === 'string') {
        try {
            return JSON.parse(value);
        } catch (error) {
            return null;
        }
    }
    return value;
};

const getUnitToGramFactor = (unit) => {
    if (!unit) return 0;
    const normalized = String(unit).trim().toLowerCase();

    const factors = {
        g: 1,
        gr: 1,
        gramme: 1,
        grammes: 1,
        kg: 1000,
        kilo: 1000,
        kilogramme: 1000,
        kilogrammes: 1000,
        ml: 1,
        millilitre: 1,
        millilitres: 1,
        cl: 10,
        centilitre: 10,
        centilitres: 10,
        l: 1000,
        litre: 1000,
        litres: 1000,
        'c.à.s': 15,
        cas: 15,
        cs: 15,
        'cuillère à soupe': 15,
        'cuillere a soupe': 15,
        'c.à.c': 5,
        cac: 5,
        cc: 5,
        'cuillère à café': 5,
        'cuillere a cafe': 5,
        pincée: 1,
        pincee: 1,
        piece: 100,
        'pièce': 100,
        pieces: 100,
        'pièces': 100,
        unite: 100,
        unité: 100,
        unites: 100,
        unités: 100
    };

    return factors[normalized] || 0;
};

const computeFiberPerServingFromIngredients = (recipe) => {
    const recipeIngredients = recipe?.recipeIngredients;
    if (!Array.isArray(recipeIngredients) || recipeIngredients.length === 0) {
        return null;
    }

    let totalFiber = 0;

    for (const item of recipeIngredients) {
        const nutritionPer100g = parseJsonSafely(item?.ingredient?.nutrition_per_100g);
        if (!nutritionPer100g || typeof nutritionPer100g !== 'object') continue;

        const quantity = Number(item?.quantity || 0);
        const factor = getUnitToGramFactor(item?.unit);
        if (!Number.isFinite(quantity) || quantity <= 0 || factor <= 0) continue;

        const ratio = (quantity * factor) / 100;
        totalFiber += (Number(nutritionPer100g.fiber_g) || 0) * ratio;
    }

    const recipeServings = Number(recipe?.servings) > 0 ? Number(recipe.servings) : 1;
    const fiberPerServing = totalFiber / recipeServings;

    return Number.isFinite(fiberPerServing) ? fiberPerServing : null;
};

const safeGetNutritionWithFiberFallback = (recipe) => {
    if (!recipe) return null;

    const parsed = parseJsonSafely(recipe.nutrition_per_serving);
    if (!parsed || typeof parsed !== 'object') return null;

    const nutrition = { ...parsed };
    if (nutrition.fiber_g === undefined || nutrition.fiber_g === null) {
        const fiberFromIngredients = computeFiberPerServingFromIngredients(recipe);
        if (fiberFromIngredients !== null) {
            nutrition.fiber_g = fiberFromIngredients;
        }
    }

    return nutrition;
};

/**
 * Récupérer les données du dashboard
 * GET /api/v1/households/:householdId/dashboard
 */
const getDashboard = catchAsync(async (req, res) => {
    const { householdId } = req.params;
    const userId = req.userId;
    const today = new Date().toISOString().split('T')[0];

    // Récupérer les repas du jour filtrés par foyer
    const todayMeals = await MealPlanItem.findAll({
        where: {
            planned_date: today
        },
        include: [
            {
                model: MealPlan,
                as: 'plan',
                where: { household_id: householdId },
                attributes: []
            },
            {
                model: Recipe,
                as: 'recipe',
                attributes: ['id', 'title', 'image_url', 'prep_time_min', 'cook_time_min']
            }
        ],
        order: [['meal_type', 'ASC']]
    });

    // Récupérer les alertes stock (péremption dans les 7 prochains jours)
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

    const stockAlerts = await StockItem.findAll({
        where: {
            household_id: householdId,
            expiry_date: {
                [Op.between]: [today, sevenDaysFromNow.toISOString().split('T')[0]]
            },
            quantity: { [Op.gt]: 0 }
        },
        include: [{
            model: Ingredient,
            as: 'ingredient',
            attributes: ['id', 'name', 'category']
        }],
        order: [['expiry_date', 'ASC']],
        limit: 5
    });

    // Calculer les jours jusqu'à péremption
    const alertsWithDays = stockAlerts.map(item => {
        const expDate = new Date(item.expiry_date);
        const todayDate = new Date(today);
        const diffTime = expDate.getTime() - todayDate.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        return {
            id: item.id,
            ingredient_name: item.ingredient?.name || 'Inconnu',
            quantity: item.quantity,
            unit: item.unit,
            expiry_date: item.expiry_date,
            days_until_expiry: diffDays,
            location: item.location
        };
    });

    // Statistiques
    const [recipesCount, favoritesCount, stockItemsCount] = await Promise.all([
        Recipe.count({ where: { author_id: userId } }),
        Favorite.count({ where: { user_id: userId } }),
        StockItem.count({ where: { household_id: householdId } })
    ]);

    // Repas planifiés cette semaine
    const endOfWeek = new Date();
    endOfWeek.setDate(endOfWeek.getDate() + (7 - endOfWeek.getDay()));

    const plannedMealsWeek = await MealPlanItem.count({
        where: {
            planned_date: {
                [Op.between]: [today, endOfWeek.toISOString().split('T')[0]]
            }
        },
        include: [{
            model: MealPlan,
            as: 'plan',
            where: { household_id: householdId },
            attributes: []
        }]
    });

    res.json({
        success: true,
        data: {
            today_meals: todayMeals.map(m => ({
                id: m.id,
                meal_type: m.meal_type,
                recipe: m.recipe
            })),
            stock_alerts: alertsWithDays,
            stats: {
                recipes_count: recipesCount,
                favorites_count: favoritesCount,
                planned_meals_week: plannedMealsWeek,
                stock_items_count: stockItemsCount
            }
        }
    });
});

/**
 * Récupérer les données nutritionnelles du jour/semaine
 * GET /api/v1/households/:householdId/dashboard/nutrition
 */
const getNutrition = catchAsync(async (req, res) => {
    const { householdId } = req.params;
    const today = new Date().toISOString().split('T')[0];

    // Calculer le début de la semaine (lundi)
    const todayDate = new Date(today);
    const dayOfWeek = todayDate.getDay();
    const startOfWeek = new Date(todayDate);
    startOfWeek.setDate(todayDate.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    // Une seule requête pour toute la semaine (today est inclus dedans)
    const weekMeals = await MealPlanItem.findAll({
        where: {
            planned_date: {
                [Op.between]: [startOfWeek.toISOString().split('T')[0], endOfWeek.toISOString().split('T')[0]]
            },
            status: 'consumed'
        },
        include: [
            {
                model: MealPlan,
                as: 'plan',
                where: { household_id: householdId },
                attributes: []
            },
            {
                model: Recipe,
                as: 'recipe',
                attributes: ['id', 'title', 'nutrition_per_serving', 'servings'],
                include: [{
                    model: RecipeIngredient,
                    as: 'recipeIngredients',
                    attributes: ['quantity', 'unit'],
                    include: [{
                        model: Ingredient,
                        as: 'ingredient',
                        attributes: ['nutrition_per_100g']
                    }]
                }]
            }
        ]
    });

    // Filtrer les repas du jour depuis les résultats semaine
    const todayMeals = weekMeals.filter(m => m.planned_date === today);

    // Calculer les totaux du jour
    // nutrition_per_serving représente déjà 1 portion individuelle → toujours multiplier par 1
    const todayNutrition = { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 };
    todayMeals.forEach(meal => {
        const nutrition = safeGetNutritionWithFiberFallback(meal.recipe);
        if (nutrition) {
            todayNutrition.calories += (nutrition.calories || 0);
            todayNutrition.protein_g += (nutrition.protein_g || 0);
            todayNutrition.carbs_g += (nutrition.carbs_g || 0);
            todayNutrition.fat_g += (nutrition.fat_g || 0);
            todayNutrition.fiber_g += (nutrition.fiber_g || 0);
        }
    });

    // Calculer les totaux de la semaine (moyenne par jour)
    const weekTotals = { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 };
    const dailyData = {};

    weekMeals.forEach(meal => {
        const date = meal.planned_date;
        if (!dailyData[date]) {
            dailyData[date] = { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 };
        }

        const nutrition = safeGetNutritionWithFiberFallback(meal.recipe);
        if (nutrition) {
            weekTotals.calories += (nutrition.calories || 0);
            weekTotals.protein_g += (nutrition.protein_g || 0);
            weekTotals.carbs_g += (nutrition.carbs_g || 0);
            weekTotals.fat_g += (nutrition.fat_g || 0);
            weekTotals.fiber_g += (nutrition.fiber_g || 0);

            dailyData[date].calories += (nutrition.calories || 0);
            dailyData[date].protein_g += (nutrition.protein_g || 0);
            dailyData[date].carbs_g += (nutrition.carbs_g || 0);
            dailyData[date].fat_g += (nutrition.fat_g || 0);
            dailyData[date].fiber_g += (nutrition.fiber_g || 0);
        }
    });

    const daysWithData = Object.keys(dailyData).length || 1;
    const weekAverage = {
        calories: Math.round(weekTotals.calories / daysWithData),
        protein_g: Math.round(weekTotals.protein_g / daysWithData),
        carbs_g: Math.round(weekTotals.carbs_g / daysWithData),
        fat_g: Math.round(weekTotals.fat_g / daysWithData),
        fiber_g: Math.round(weekTotals.fiber_g / daysWithData)
    };

    // Charger les cibles nutritionnelles depuis UserProfile
    let targets = null;
    try {
        const profile = await UserProfile.findOne({ where: { user_id: req.userId } });
        if (profile && profile.daily_calories_target) {
            targets = {
                calories: profile.daily_calories_target,
                protein_g: profile.target_protein_g ?? null,
                carbs_g: profile.target_carbs_g ?? null,
                fat_g: profile.target_fat_g ?? null,
                fiber_g: profile.target_fiber_g ?? null
            };
        }
    } catch (e) { /* profile not found — targets stays null */ }

    res.json({
        success: true,
        data: {
            today: {
                ...todayNutrition,
                meals_count: todayMeals.length
            },
            week_average: weekAverage,
            week_total: weekTotals,
            daily_breakdown: dailyData,
            targets
        }
    });
});

/**
 * Récupérer les alertes de stock uniquement
 * GET /api/v1/households/:householdId/stock/alerts
 */
const getStockAlerts = catchAsync(async (req, res) => {
    const { householdId } = req.params;
    const today = new Date().toISOString().split('T')[0];

    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

    const stockAlerts = await StockItem.findAll({
        where: {
            household_id: householdId,
            expiry_date: {
                [Op.between]: [today, sevenDaysFromNow.toISOString().split('T')[0]]
            },
            quantity: { [Op.gt]: 0 }
        },
        include: [{
            model: Ingredient,
            as: 'ingredient',
            attributes: ['id', 'name', 'category']
        }],
        order: [['expiry_date', 'ASC']]
    });

    const alertsWithDays = stockAlerts.map(item => {
        const expDate = new Date(item.expiry_date);
        const todayDate = new Date(today);
        const diffTime = expDate.getTime() - todayDate.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        return {
            id: item.id,
            ingredient_name: item.ingredient?.name || 'Inconnu',
            quantity: item.quantity,
            unit: item.unit,
            expiry_date: item.expiry_date,
            days_until_expiry: diffDays,
            location: item.location
        };
    });

    res.json({
        success: true,
        data: alertsWithDays
    });
});

module.exports = {
    getDashboard,
    getNutrition,
    getStockAlerts
};
