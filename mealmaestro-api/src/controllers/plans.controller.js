const { v4: uuidv4 } = require('uuid');
const { MealPlan, MealPlanItem, Recipe, Household, HouseholdMember } = require('../models');
const { catchAsync, ApiError } = require('../utils');
const { Op } = require('sequelize');

/**
 * Obtenir les plannings d'un foyer
 * GET /api/v1/households/:householdId/plans
 */
const getPlans = catchAsync(async (req, res) => {
    const { householdId } = req.params;
    const { startDate, endDate } = req.query;

    const where = { household_id: householdId };

    if (startDate && endDate) {
        where.start_date = { [Op.gte]: startDate };
        where.end_date = { [Op.lte]: endDate };
    }

    const plans = await MealPlan.findAll({
        where,
        include: [{
            model: MealPlanItem,
            as: 'items',
            include: [{
                model: Recipe,
                as: 'recipe',
                attributes: ['id', 'title', 'image_url', 'prep_time_min', 'cook_time_min']
            }]
        }],
        order: [['start_date', 'DESC']]
    });

    res.json({
        success: true,
        data: plans
    });
});

/**
 * Obtenir un planning spécifique
 * GET /api/v1/households/:householdId/plans/:planId
 */
const getPlanById = catchAsync(async (req, res) => {
    const { householdId, planId } = req.params;

    const plan = await MealPlan.findOne({
        where: { id: planId, household_id: householdId },
        include: [{
            model: MealPlanItem,
            as: 'items',
            include: [{
                model: Recipe,
                as: 'recipe'
            }]
        }]
    });

    if (!plan) {
        throw ApiError.notFound('Planning not found');
    }

    res.json({
        success: true,
        data: plan
    });
});

/**
 * Créer un nouveau planning
 * POST /api/v1/households/:householdId/plans
 */
const createPlan = catchAsync(async (req, res) => {
    const { householdId } = req.params;
    const { start_date, end_date } = req.body;

    const plan = await MealPlan.create({
        id: uuidv4(),
        household_id: householdId,
        start_date,
        end_date,
        created_by: req.user.id
    });

    res.status(201).json({
        success: true,
        data: plan
    });
});

/**
 * Ajouter un repas au planning
 * POST /api/v1/households/:householdId/plans/:planId/items
 */
const addPlanItem = catchAsync(async (req, res) => {
    let { householdId, planId } = req.params;
    const { recipe_id, planned_date: rawPlannedDate, meal_type, portions_per_member, servings } = req.body;

    // Normalize planned_date to a YYYY-MM-DD string immediately
    // Joi.date().iso() converts strings to Date objects — we need a clean string
    const planned_date = rawPlannedDate instanceof Date
        ? rawPlannedDate.toISOString().split('T')[0]
        : rawPlannedDate;

    let plan;

    if (planId === 'current') {
        // Si 'current', on cherche ou crée le plan pour la semaine de la date prévue
        // Parse to Local Noon to avoid UTC midnight timezone shifts
        const [pYear, pMonth, pDay] = planned_date.split('-').map(Number);

        const targetDate = new Date(pYear, pMonth - 1, pDay, 12, 0, 0);

        // Find Monday
        const day = targetDate.getDay();
        const diff = targetDate.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(targetDate);
        monday.setDate(diff);

        // Helper to format YYYY-MM-DD locally
        const formatDate = (d) => {
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        };

        const mondayStr = formatDate(monday);

        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        const sundayStr = formatDate(sunday);

        plan = await MealPlan.findOne({
            where: {
                household_id: householdId,
                start_date: mondayStr
            }
        });

        if (!plan) {
            // Créer le plan s'il n'existe pas
            plan = await MealPlan.create({
                id: uuidv4(),
                household_id: householdId,
                start_date: mondayStr,
                end_date: sundayStr,
                name: `Semaine du ${monday.toLocaleDateString('fr-FR')}`,
                created_by: req.user.id
            });
        }
        planId = plan.id;
    } else {
        // Vérifier que le planning existe
        plan = await MealPlan.findOne({
            where: { id: planId, household_id: householdId }
        });
    }

    if (!plan) {
        throw ApiError.notFound('Planning not found');
    }

    // Vérifier que la recette existe
    const recipe = await Recipe.findByPk(recipe_id);
    if (!recipe) {
        throw ApiError.notFound('Recipe not found');
    }

    const parsedServings = Number(servings);
    const servingsToStore = Number.isFinite(parsedServings) && parsedServings > 0
        ? parsedServings
        : (recipe.servings || 1);

    const item = await MealPlanItem.create({
        id: uuidv4(),
        plan_id: planId,
        recipe_id,
        planned_date,
        meal_type,
        servings: servingsToStore,
        portions_per_member: portions_per_member || {}
    });

    // Recharger avec la recette
    const itemWithRecipe = await MealPlanItem.findByPk(item.id, {
        include: [{ model: Recipe, as: 'recipe' }]
    });

    res.status(201).json({
        success: true,
        data: itemWithRecipe
    });
});

/**
 * Modifier un repas du planning
 * PUT /api/v1/households/:householdId/plans/:planId/items/:itemId
 */
const updatePlanItem = catchAsync(async (req, res) => {
    const { householdId, planId, itemId } = req.params;
    const { recipe_id, planned_date, meal_type, portions_per_member, servings } = req.body;

    const item = await MealPlanItem.findOne({
        where: { id: itemId, plan_id: planId },
        include: [{
            model: MealPlan,
            as: 'plan',
            where: { household_id: householdId }
        }]
    });

    if (!item) {
        throw ApiError.notFound('Meal item not found');
    }

    await item.update({
        recipe_id: recipe_id || item.recipe_id,
        planned_date: planned_date || item.planned_date,
        meal_type: meal_type || item.meal_type,
        servings: servings !== undefined ? servings : item.servings,
        portions_per_member: portions_per_member || item.portions_per_member
    });

    const updatedItem = await MealPlanItem.findByPk(item.id, {
        include: [{ model: Recipe, as: 'recipe' }]
    });

    res.json({
        success: true,
        data: updatedItem
    });
});

/**
 * Supprimer un repas du planning
 * DELETE /api/v1/households/:householdId/plans/:planId/items/:itemId
 */
const deletePlanItem = catchAsync(async (req, res) => {
    const { householdId, planId, itemId } = req.params;

    const item = await MealPlanItem.findOne({
        where: { id: itemId, plan_id: planId },
        include: [{
            model: MealPlan,
            as: 'plan',
            where: { household_id: householdId }
        }]
    });

    if (!item) {
        throw ApiError.notFound('Meal item not found');
    }

    await item.destroy();

    res.json({
        success: true,
        message: 'Meal item deleted'
    });
});

/**
 * Supprimer un planning
 * DELETE /api/v1/households/:householdId/plans/:planId
 */
const deletePlan = catchAsync(async (req, res) => {
    const { householdId, planId } = req.params;

    const plan = await MealPlan.findOne({
        where: { id: planId, household_id: householdId }
    });

    if (!plan) {
        throw ApiError.notFound('Planning not found');
    }

    // Supprimer d'abord les items
    await MealPlanItem.destroy({ where: { plan_id: planId } });
    await plan.destroy();

    res.json({
        success: true,
        message: 'Planning deleted'
    });
});

/**
 * Obtenir les repas d'une semaine (vue simplifiée)
 * GET /api/v1/households/:householdId/plans/week
 */
const getWeekMeals = catchAsync(async (req, res) => {
    const { householdId } = req.params;
    const { date } = req.query; // Date dans la semaine

    const targetDate = date
        ? new Date(Number(date.split('-')[0]), Number(date.split('-')[1]) - 1, Number(date.split('-')[2]), 12, 0, 0)
        : (() => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; })();

    // Trouver le lundi de la semaine
    const day = targetDate.getDay();
    const diff = targetDate.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(targetDate);
    monday.setDate(diff);

    // Helper formatting
    const formatDate = (d) => {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    // Use formatted strings for query
    const mondayStr = formatDate(monday);
    const sundayStr = formatDate(sunday);

    const items = await MealPlanItem.findAll({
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
                attributes: ['id', 'title', 'image_url', 'category', 'prep_time_min', 'cook_time_min', 'nutrition_per_serving', 'servings']
            }
        ],
        where: {
            planned_date: {
                [Op.between]: [mondayStr, sundayStr]
            }
        },
        order: [['planned_date', 'ASC'], ['meal_type', 'ASC']]
    });

    // Organiser par jour
    const weekMeals = {};
    const days = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

    for (let i = 0; i < 7; i++) {
        const dayDate = new Date(monday);
        dayDate.setDate(monday.getDate() + i);
        const dateStr = formatDate(dayDate);

        weekMeals[dateStr] = {
            dayName: days[i],
            date: dateStr,
            meals: {
                breakfast: null,
                lunch: null,
                dinner: null,
                snack: null
            }
        };
    }

    // Remplir avec les repas planifiés
    items.forEach(item => {
        const dateStr = item.planned_date;
        if (weekMeals[dateStr]) {
            weekMeals[dateStr].meals[item.meal_type] = {
                id: item.id,
                plan_id: item.plan_id,
                recipe: item.recipe,
                servings: item.servings,
                portions_per_member: item.portions_per_member,
                status: item.status
            };
        }
    });

    res.json({
        success: true,
        data: {
            weekStart: mondayStr,
            weekEnd: sundayStr,
            days: Object.values(weekMeals)
        }
    });
});

/**
 * Obtenir les repas de la semaine personnelle
 * GET /api/v1/plans/personal/week
 */
const getPersonalWeekMeals = catchAsync(async (req, res) => {
    const userId = req.user.id;
    const { date } = req.query;

    const targetDate = date
        ? new Date(Number(date.split('-')[0]), Number(date.split('-')[1]) - 1, Number(date.split('-')[2]), 12, 0, 0)
        : (() => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; })();

    // Trouver le lundi de la semaine
    const day = targetDate.getDay();
    const diff = targetDate.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(targetDate);
    monday.setDate(diff);

    // Helper formatting
    const formatDate = (d) => {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    const mondayStr = formatDate(monday);
    const sundayStr = formatDate(sunday);

    const items = await MealPlanItem.findAll({
        include: [
            {
                model: MealPlan,
                as: 'plan',
                where: {
                    household_id: null,
                    created_by: userId
                },
                attributes: []
            },
            {
                model: Recipe,
                as: 'recipe',
                attributes: ['id', 'title', 'image_url', 'category', 'prep_time_min', 'cook_time_min', 'nutrition_per_serving', 'servings']
            }
        ],
        where: {
            planned_date: {
                [Op.between]: [mondayStr, sundayStr]
            }
        },
        order: [['planned_date', 'ASC'], ['meal_type', 'ASC']]
    });

    // Organiser par jour (similaire à getWeekMeals)
    const weekMeals = {};
    const days = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

    for (let i = 0; i < 7; i++) {
        const dayDate = new Date(monday);
        dayDate.setDate(monday.getDate() + i);
        const dateStr = formatDate(dayDate); // Use same helper

        weekMeals[dateStr] = {
            dayName: days[i],
            date: dateStr,
            meals: { breakfast: null, lunch: null, dinner: null, snack: null }
        };
    }

    items.forEach(item => {
        const dateStr = item.planned_date;
        if (weekMeals[dateStr]) {
            weekMeals[dateStr].meals[item.meal_type] = {
                id: item.id,
                plan_id: item.plan_id,
                recipe: item.recipe,
                servings: item.servings,
                portions_per_member: item.portions_per_member,
                status: item.status
            };
        }
    });

    res.json({
        success: true,
        data: {
            weekStart: mondayStr,
            weekEnd: sundayStr,
            days: Object.values(weekMeals)
        }
    });
});

/**
 * Ajouter un repas personnel
 * POST /api/v1/plans/personal/items
 */
const addPersonalMeal = catchAsync(async (req, res) => {
    const userId = req.user.id;
    const { recipe_id, planned_date, meal_type, portions_per_member, servings } = req.body;

    // 1. Trouver ou créer un plan "Personnel" par défaut (ou actif)
    // On peut avoir un plan par mois/année, ou un seul gros plan "Personnel".
    // Pour simplifier, on prend le premier plan personnel existant ou on en crée un "Mon Planning".
    let plan = await MealPlan.findOne({
        where: {
            household_id: null,
            created_by: userId
        }
    });

    if (!plan) {
        plan = await MealPlan.create({
            id: uuidv4(),
            household_id: null,
            created_by: userId,
            name: 'Mon Planning',
            start_date: new Date().toISOString().split('T')[0], // Date arbitraire
            end_date: new Date(new Date().setFullYear(new Date().getFullYear() + 10)).toISOString().split('T')[0] // +10 ans
        });
    }

    // 2. Vérifier recette
    const recipe = await Recipe.findByPk(recipe_id);
    if (!recipe) throw ApiError.notFound('Recipe not found');

    const parsedServings = Number(servings);
    const servingsToStore = Number.isFinite(parsedServings) && parsedServings > 0
        ? parsedServings
        : (recipe.servings || 1);

    // 3. Créer item
    const item = await MealPlanItem.create({
        id: uuidv4(),
        plan_id: plan.id,
        recipe_id,
        planned_date,
        meal_type,
        servings: servingsToStore,
        portions_per_member: portions_per_member || {}
    });

    const itemWithRecipe = await MealPlanItem.findByPk(item.id, {
        include: [{ model: Recipe, as: 'recipe' }]
    });

    res.status(201).json({
        success: true,
        data: itemWithRecipe
    });
});

/**
 * Supprimer un repas personnel
 * DELETE /api/v1/plans/personal/items/:itemId
 */
const deletePersonalMeal = catchAsync(async (req, res) => {
    const userId = req.user.id;
    const { itemId } = req.params;

    const item = await MealPlanItem.findOne({
        where: { id: itemId },
        include: [{
            model: MealPlan,
            as: 'plan',
            where: {
                household_id: null,
                created_by: userId
            }
        }]
    });

    if (!item) throw ApiError.notFound('Meal item not found');

    await item.destroy();

    res.json({ success: true, message: 'Meal item deleted' });
});

/**
 * Cloner un repas pour le lendemain (Gestion des restes / Leftovers)
 * POST /api/v1/households/:householdId/plans/:planId/items/:itemId/leftovers
 *
 * Actions:
 * 1. Récupère le repas source
 * 2. Calcule la date du lendemain
 * 3. Vérifie si un repas existe déjà au même créneau
 * 4. Si oui, retourne les infos du repas qui sera remplacé (pour confirmation frontend)
 * 5. Si force=true, remplace le repas existant et marque comme "restes" (is_leftover)
 */
const cloneAsLeftovers = catchAsync(async (req, res) => {
    const { householdId, planId, itemId } = req.params;
    const { force = false, targetMealType = null } = req.body;

    // 1. Récupérer le repas source
    const sourceItem = await MealPlanItem.findOne({
        where: { id: itemId, plan_id: planId },
        include: [
            {
                model: MealPlan,
                as: 'plan',
                where: { household_id: householdId }
            },
            {
                model: Recipe,
                as: 'recipe',
                attributes: ['id', 'title', 'image_url']
            }
        ]
    });

    if (!sourceItem) {
        throw ApiError.notFound('Repas source introuvable');
    }

    // 2. Calculer la date du lendemain
    const sourceDate = new Date(sourceItem.planned_date);
    const tomorrowDate = new Date(sourceDate);
    tomorrowDate.setDate(sourceDate.getDate() + 1);
    const tomorrowStr = tomorrowDate.toISOString().split('T')[0];

    // Le type de repas cible (par défaut: lunch pour les restes)
    const mealType = targetMealType || 'lunch';

    // 3. Vérifier si un repas existe déjà au même créneau
    const existingItem = await MealPlanItem.findOne({
        where: {
            plan_id: planId,
            planned_date: tomorrowStr,
            meal_type: mealType
        },
        include: [{
            model: Recipe,
            as: 'recipe',
            attributes: ['id', 'title', 'image_url']
        }]
    });

    // 4. Si un repas existe et force=false, retourner les infos pour confirmation
    if (existingItem && !force) {
        return res.json({
            success: true,
            data: {
                requiresConfirmation: true,
                existingMeal: {
                    id: existingItem.id,
                    recipe: existingItem.recipe,
                    date: existingItem.planned_date,
                    mealType: existingItem.meal_type
                },
                targetDate: tomorrowStr,
                targetMealType: mealType,
                sourceRecipe: sourceItem.recipe
            },
            message: `Un repas est déjà prévu pour ${mealType} le ${tomorrowStr}. Voulez-vous le remplacer par les restes?`
        });
    }

    // 5. Supprimer le repas existant si force=true
    if (existingItem && force) {
        await existingItem.destroy();
    }

    // 6. Créer le nouveau repas (marqué comme restes)
    const newItem = await MealPlanItem.create({
        id: uuidv4(),
        plan_id: planId,
        recipe_id: sourceItem.recipe_id,
        planned_date: tomorrowStr,
        meal_type: mealType,
        servings: sourceItem.servings || 1,
        portions_per_member: sourceItem.portions_per_member || {},
        is_leftover: true, // Flag pour identifier comme restes
        source_item_id: sourceItem.id // Référence au repas original
    });

    // Recharger avec la recette
    const itemWithRecipe = await MealPlanItem.findByPk(newItem.id, {
        include: [{ model: Recipe, as: 'recipe' }]
    });

    res.status(201).json({
        success: true,
        data: {
            newMeal: itemWithRecipe,
            replacedMeal: existingItem ? {
                id: existingItem.id,
                recipe: existingItem.recipe
            } : null,
            isLeftover: true
        },
        message: existingItem
            ? `Repas remplacé par les restes de "${sourceItem.recipe?.title}"`
            : `Restes de "${sourceItem.recipe?.title}" ajoutés pour demain ${mealType}`
    });
});


module.exports = {
    getPlans,
    getPlanById,
    createPlan,
    addPlanItem,
    updatePlanItem,
    deletePlanItem,
    deletePlan,
    getWeekMeals,
    getPersonalWeekMeals,
    addPersonalMeal,
    deletePersonalMeal,
    cloneAsLeftovers
};
