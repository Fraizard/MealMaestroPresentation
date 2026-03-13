const Joi = require('joi');

const getWeekQuerySchema = Joi.object({
    date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).message('date must be YYYY-MM-DD')
});

const addPersonalMealSchema = Joi.object({
    recipe_id: Joi.string().max(36).required(),
    planned_date: Joi.date().iso().required(),
    meal_type: Joi.string().valid('breakfast', 'lunch', 'dinner', 'snack').required(),
    portions_per_member: Joi.object().pattern(Joi.string(), Joi.number().min(0)).allow(null),
    servings: Joi.number().integer().min(1).allow(null)
});

module.exports = {
    getWeekQuerySchema,
    addPersonalMealSchema
};
