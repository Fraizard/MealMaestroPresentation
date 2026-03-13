const { User, UserProfile, Household, HouseholdMember } = require('../models');
const { catchAsync, ApiError } = require('../utils');

const parseJsonSafely = (value) => {
    if (typeof value !== 'string') return value;
    try {
        return JSON.parse(value);
    } catch (error) {
        return value;
    }
};

const toArray = (value, fallback = []) => {
    const parsed = parseJsonSafely(value);
    return Array.isArray(parsed) ? parsed : fallback;
};

const toObject = (value, fallback = {}) => {
    const parsed = parseJsonSafely(value);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return fallback;
    }
    return parsed;
};

const toMacroInt = (raw) => {
    if (raw === null || raw === undefined || raw === '') return null;
    const number = Number(raw);
    return Number.isFinite(number) ? Math.max(0, Math.round(number)) : null;
};

/**
 * Extrait les colonnes target_*_g depuis un objet macro_targets JSON (legacy)
 * ou directement depuis les champs individuels du body.
 */
const extractMacroColumns = (body) => {
    // Legacy: le front envoie encore macro_targets comme objet JSON
    if (body.macro_targets !== undefined) {
        const parsed = parseJsonSafely(body.macro_targets);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return {
                target_protein_g: toMacroInt(parsed.protein_g),
                target_carbs_g: toMacroInt(parsed.carbs_g),
                target_fat_g: toMacroInt(parsed.fat_g),
                target_fiber_g: toMacroInt(parsed.fiber_g)
            };
        }
    }
    // Colonnes directes
    if (body.target_protein_g !== undefined) {
        return {
            target_protein_g: toMacroInt(body.target_protein_g),
            target_carbs_g: toMacroInt(body.target_carbs_g),
            target_fat_g: toMacroInt(body.target_fat_g),
            target_fiber_g: toMacroInt(body.target_fiber_g)
        };
    }
    return null;
};

const normalizeProfilePayload = (profile) => {
    const payload = typeof profile?.toJSON === 'function' ? profile.toJSON() : profile;
    if (!payload || typeof payload !== 'object') return payload;

    return {
        ...payload,
        preferred_foods: toArray(payload.preferred_foods, []),
        disliked_foods: toArray(payload.disliked_foods, []),
        cuisine_preferences: toArray(payload.cuisine_preferences, []),
        dietary_restrictions: toArray(payload.dietary_restrictions, []),
        allergies: toArray(payload.allergies, []),
        flavor_profile: toObject(payload.flavor_profile, { sweet: 3, salty: 3, spicy: 3, sour: 3 }),
        meals_per_day: toObject(payload.meals_per_day, { breakfast: true, lunch: true, dinner: true, snack: false })
    };
};

/**
 * Récupérer le profil de l'utilisateur courant
 * GET /api/v1/users/me
 */
const getMe = catchAsync(async (req, res) => {
    const user = await User.findByPk(req.userId, {
        include: [{
            model: UserProfile,
            as: 'profile'
        }]
    });

    res.json({
        success: true,
        data: user
    });
});

/**
 * Mettre à jour le profil utilisateur
 * PUT /api/v1/users/me
 */
const updateMe = catchAsync(async (req, res) => {
    const { name, avatar_url } = req.body;

    const user = await User.findByPk(req.userId);

    await user.update({
        name: name || user.name,
        avatar_url: avatar_url !== undefined ? avatar_url : user.avatar_url
    });

    res.json({
        success: true,
        data: user
    });
});

/**
 * Récupérer le profil nutritionnel
 * GET /api/v1/users/me/profile
 */
const getMyProfile = catchAsync(async (req, res) => {
    let profile = await UserProfile.findOne({
        where: { user_id: req.userId }
    });

    // Créer le profil s'il n'existe pas
    if (!profile) {
        const { v4: uuidv4 } = require('uuid');
        profile = await UserProfile.create({
            id: uuidv4(),
            user_id: req.userId
        });
    }

    res.json({
        success: true,
        data: normalizeProfilePayload(profile)
    });
});

/**
 * Mettre à jour le profil nutritionnel
 * PUT /api/v1/users/me/profile
 */
const updateMyProfile = catchAsync(async (req, res) => {
    const {
        // Infos physiques
        gender,
        activity_level,
        weight_kg,
        height_cm,
        birth_date,
        goal,
        // Préférences culinaires
        preferred_foods,
        disliked_foods,
        cuisine_preferences,
        flavor_profile,
        cooking_skill,
        max_cooking_time,
        // Restrictions
        dietary_restrictions,
        allergies,
        // Objectifs nutritionnels
        daily_calories_target,
        // Budget & Organisation
        weekly_budget,
        meals_per_day,
        allow_repetitions,
        prefer_favorites,
        // Notes
        notes,
        // Legacy
        training_plan
    } = req.body;

    let profile = await UserProfile.findOne({
        where: { user_id: req.userId }
    });

    if (!profile) {
        const { v4: uuidv4 } = require('uuid');
        profile = await UserProfile.create({
            id: uuidv4(),
            user_id: req.userId
        });
    }

    // Extraire les macros depuis macro_targets (legacy JSON) ou colonnes directes
    const macroColumns = extractMacroColumns(req.body);

    const updatePayload = {
        // Infos physiques
        gender: gender !== undefined ? gender : profile.gender,
        activity_level: activity_level || profile.activity_level,
        weight_kg: weight_kg !== undefined ? weight_kg : profile.weight_kg,
        height_cm: height_cm !== undefined ? height_cm : profile.height_cm,
        birth_date: birth_date !== undefined ? birth_date : profile.birth_date,
        goal: goal || profile.goal,
        // Préférences culinaires
        preferred_foods: preferred_foods !== undefined ? preferred_foods : profile.preferred_foods,
        disliked_foods: disliked_foods !== undefined ? disliked_foods : profile.disliked_foods,
        cuisine_preferences: cuisine_preferences !== undefined ? cuisine_preferences : profile.cuisine_preferences,
        flavor_profile: flavor_profile !== undefined ? flavor_profile : profile.flavor_profile,
        cooking_skill: cooking_skill !== undefined ? cooking_skill : profile.cooking_skill,
        max_cooking_time: max_cooking_time !== undefined ? max_cooking_time : profile.max_cooking_time,
        // Restrictions
        dietary_restrictions: dietary_restrictions !== undefined ? dietary_restrictions : profile.dietary_restrictions,
        allergies: allergies !== undefined ? allergies : profile.allergies,
        // Objectifs
        daily_calories_target: daily_calories_target !== undefined ? daily_calories_target : profile.daily_calories_target,
        target_protein_g: macroColumns ? macroColumns.target_protein_g : profile.target_protein_g,
        target_carbs_g: macroColumns ? macroColumns.target_carbs_g : profile.target_carbs_g,
        target_fat_g: macroColumns ? macroColumns.target_fat_g : profile.target_fat_g,
        target_fiber_g: macroColumns ? macroColumns.target_fiber_g : profile.target_fiber_g,
        // Budget & Organisation
        weekly_budget: weekly_budget !== undefined ? weekly_budget : profile.weekly_budget,
        meals_per_day: meals_per_day !== undefined ? meals_per_day : profile.meals_per_day,
        allow_repetitions: allow_repetitions !== undefined ? allow_repetitions : profile.allow_repetitions,
        prefer_favorites: prefer_favorites !== undefined ? prefer_favorites : profile.prefer_favorites,
        // Notes
        notes: notes !== undefined ? notes : profile.notes,
        // Legacy
        training_plan: training_plan !== undefined ? training_plan : profile.training_plan
    };

    await profile.update(updatePayload);

    res.json({
        success: true,
        data: normalizeProfilePayload(profile)
    });
});

/**
 * Récupérer les foyers de l'utilisateur
 * GET /api/v1/users/me/households
 */
const getMyHouseholds = catchAsync(async (req, res) => {
    const memberships = await HouseholdMember.findAll({
        where: { user_id: req.userId },
        include: [{
            model: Household,
            as: 'household',
            include: [{
                model: User,
                as: 'creator',
                attributes: ['id', 'name', 'avatar_url']
            }]
        }]
    });

    const households = memberships.map(m => ({
        ...m.household.toJSON(),
        role: m.role,
        is_active: m.is_active_household,
        joined_at: m.joined_at
    }));

    res.json({
        success: true,
        data: households
    });
});

/**
 * Définir le foyer actif
 * POST /api/v1/users/me/households/:householdId/activate
 */
const setActiveHousehold = catchAsync(async (req, res) => {
    const { householdId } = req.params;

    // Vérifier que l'utilisateur est membre
    const membership = await HouseholdMember.findOne({
        where: {
            user_id: req.userId,
            household_id: householdId
        }
    });

    if (!membership) {
        throw ApiError.forbidden('You are not a member of this household');
    }

    // Désactiver tous les autres foyers
    await HouseholdMember.update(
        { is_active_household: false },
        { where: { user_id: req.userId } }
    );

    // Activer ce foyer
    await membership.update({ is_active_household: true });

    res.json({
        success: true,
        message: 'Active household updated'
    });
});

module.exports = {
    getMe,
    updateMe,
    getMyProfile,
    updateMyProfile,
    getMyHouseholds,
    setActiveHousehold
};
