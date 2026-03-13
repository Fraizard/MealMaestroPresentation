const Joi = require('joi');

const createPlanSchema = Joi.object({
    start_date: Joi.date().iso().required(),
    end_date: Joi.date().iso().required()
});

const addPlanItemSchema = Joi.object({
    recipe_id: Joi.string().max(36).required(),
    planned_date: Joi.date().iso().required(),
    meal_type: Joi.string().valid('breakfast', 'lunch', 'dinner', 'snack').required(),
    portions_per_member: Joi.object().pattern(Joi.string(), Joi.number().min(0)).allow(null),
    servings: Joi.number().integer().min(1).allow(null)
});

const updatePlanItemSchema = Joi.object({
    recipe_id: Joi.string().max(36),
    planned_date: Joi.date().iso(),
    meal_type: Joi.string().valid('breakfast', 'lunch', 'dinner', 'snack'),
    portions_per_member: Joi.object().pattern(Joi.string(), Joi.number().min(0)).allow(null),
    servings: Joi.number().integer().min(1).allow(null)
}).min(1);

const cloneAsLeftoversSchema = Joi.object({
    force: Joi.boolean().default(false),
    targetMealType: Joi.string().valid('breakfast', 'lunch', 'dinner', 'snack').allow(null, '')
});

module.exports = {
    createPlanSchema,
    addPlanItemSchema,
    updatePlanItemSchema,
    cloneAsLeftoversSchema
};
