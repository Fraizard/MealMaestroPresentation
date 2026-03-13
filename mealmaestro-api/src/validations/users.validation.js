const Joi = require('joi');

const updateMeSchema = Joi.object({
    name: Joi.string().trim().min(1).max(255),
    avatar_url: Joi.string().uri().max(500).allow('', null)
}).min(1);

const updateMyProfileSchema = Joi.object({
    gender: Joi.string().valid('male', 'female', 'other').allow(null),
    activity_level: Joi.string().valid('sedentary', 'moderate', 'active', 'athlete').allow(null),
    weight_kg: Joi.number().min(1).max(500).allow(null),
    height_cm: Joi.number().min(30).max(300).allow(null),
    birth_date: Joi.date().iso().allow(null),
    goal: Joi.string().valid('lose', 'maintain', 'gain').allow(null, ''),
    preferred_foods: Joi.alternatives().try(Joi.array().items(Joi.string()), Joi.string()).allow(null),
    disliked_foods: Joi.alternatives().try(Joi.array().items(Joi.string()), Joi.string()).allow(null),
    cuisine_preferences: Joi.alternatives().try(Joi.array().items(Joi.string()), Joi.string()).allow(null),
    flavor_profile: Joi.object().allow(null),
    cooking_skill: Joi.string().valid('beginner', 'intermediate', 'advanced').allow(null, ''),
    max_cooking_time: Joi.number().integer().min(0).allow(null),
    dietary_restrictions: Joi.alternatives().try(Joi.array().items(Joi.string()), Joi.string()).allow(null),
    allergies: Joi.alternatives().try(Joi.array().items(Joi.string()), Joi.string()).allow(null),
    daily_calories_target: Joi.number().integer().min(0).allow(null),
    target_protein_g: Joi.number().min(0).allow(null),
    target_carbs_g: Joi.number().min(0).allow(null),
    target_fat_g: Joi.number().min(0).allow(null),
    target_fiber_g: Joi.number().min(0).allow(null),
    weekly_budget: Joi.number().min(0).allow(null),
    meals_per_day: Joi.object({
        breakfast: Joi.boolean(),
        lunch: Joi.boolean(),
        dinner: Joi.boolean(),
        snack: Joi.boolean()
    }).allow(null),
    allow_repetitions: Joi.boolean().allow(null),
    prefer_favorites: Joi.boolean().allow(null),
    notes: Joi.string().max(2000).allow('', null),
    training_plan: Joi.object().allow(null)
});

module.exports = {
    updateMeSchema,
    updateMyProfileSchema
};
