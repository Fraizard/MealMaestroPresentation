const Joi = require('joi');

const ingredientSchema = Joi.object({
    ingredient_id: Joi.string().max(36).allow(null, ''),
    name: Joi.string().max(255).allow('', null),
    ingredient_name: Joi.string().max(255).allow('', null),
    quantity: Joi.number().min(0).allow(null),
    unit: Joi.string().max(30).allow('', null)
});

const stepSchema = Joi.object({
    step_number: Joi.number().integer().min(1).allow(null),
    instruction: Joi.string().max(2000).required(),
    duration_min: Joi.number().integer().min(0).allow(null)
});

const createSchema = Joi.object({
    title: Joi.string().trim().min(1).max(255).required(),
    description: Joi.string().max(2000).allow('', null),
    image_url: Joi.alternatives().try(
        Joi.string().pattern(/^data:image\//),
        Joi.string().uri().max(500)
    ).allow('', null),
    video_url: Joi.string().uri().max(500).allow('', null),
    category: Joi.string().max(100).allow('', null),
    cuisine_type: Joi.string().max(100).allow('', null),
    difficulty: Joi.string().valid('easy', 'medium', 'hard').allow('', null),
    prep_time_min: Joi.number().integer().min(0).allow(null),
    cook_time_min: Joi.number().integer().min(0).allow(null),
    servings: Joi.number().integer().min(1).allow(null),
    nutrition_per_serving: Joi.object().allow(null),
    source_type: Joi.string().max(50).allow('', null),
    source_url: Joi.string().uri().max(500).allow('', null),
    is_public: Joi.boolean().default(false),
    ingredients: Joi.array().items(ingredientSchema).default([]),
    steps: Joi.array().items(stepSchema).default([])
});

const updateSchema = Joi.object({
    title: Joi.string().trim().min(1).max(255),
    description: Joi.string().max(2000).allow('', null),
    image_url: Joi.alternatives().try(
        Joi.string().pattern(/^data:image\//),
        Joi.string().uri().max(500)
    ).allow('', null),
    video_url: Joi.string().uri().max(500).allow('', null),
    category: Joi.string().max(100).allow('', null),
    cuisine_type: Joi.string().max(100).allow('', null),
    difficulty: Joi.string().valid('easy', 'medium', 'hard').allow('', null),
    prep_time_min: Joi.number().integer().min(0).allow(null),
    cook_time_min: Joi.number().integer().min(0).allow(null),
    servings: Joi.number().integer().min(1).allow(null),
    nutrition_per_serving: Joi.object().allow(null),
    is_public: Joi.boolean(),
    ingredients: Joi.array().items(ingredientSchema),
    steps: Joi.array().items(stepSchema)
}).min(1);

const generateFromTextSchema = Joi.object({
    description: Joi.string().trim().min(1).max(2000).required()
});

const shareToHouseholdSchema = Joi.object({
    household_id: Joi.string().max(36).required()
});

module.exports = {
    createSchema,
    updateSchema,
    generateFromTextSchema,
    shareToHouseholdSchema
};
