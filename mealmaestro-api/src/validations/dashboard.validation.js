const Joi = require('joi');

const getDashboardQuerySchema = Joi.object({
    date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).message('date must be YYYY-MM-DD')
});

const getNutritionQuerySchema = Joi.object({
    date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).message('date must be YYYY-MM-DD')
});

module.exports = {
    getDashboardQuerySchema,
    getNutritionQuerySchema
};
