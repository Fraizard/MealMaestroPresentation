const Joi = require('joi');

const validCategories = [
    'vegetable', 'fruit', 'meat', 'fish', 'dairy',
    'grain', 'spice', 'condiment', 'beverage', 'other'
];

const getAllQuerySchema = Joi.object({
    category: Joi.string().valid(...validCategories),
    limit: Joi.number().integer().min(1).max(200).default(50),
    offset: Joi.number().integer().min(0).default(0)
});

const searchQuerySchema = Joi.object({
    q: Joi.string().min(2).max(100).required(),
    limit: Joi.number().integer().min(1).max(100).default(20)
});

const nutritionSchema = Joi.object({
    calories: Joi.number().min(0),
    protein_g: Joi.number().min(0),
    carbs_g: Joi.number().min(0),
    fat_g: Joi.number().min(0),
    fiber_g: Joi.number().min(0)
}).allow(null);

const createIngredientSchema = Joi.object({
    name: Joi.string().trim().min(1).max(255).required(),
    category: Joi.string().valid(...validCategories).default('other'),
    default_unit: Joi.string().max(20).default('g'),
    nutrition_per_100g: nutritionSchema,
    barcode: Joi.string().max(50).allow(null, ''),
    image_url: Joi.string().uri().max(500).allow(null, '')
});

const updateIngredientSchema = Joi.object({
    name: Joi.string().trim().min(1).max(255),
    category: Joi.string().valid(...validCategories),
    default_unit: Joi.string().max(20),
    nutrition_per_100g: nutritionSchema,
    barcode: Joi.string().max(50).allow(null, ''),
    image_url: Joi.string().uri().max(500).allow(null, '')
}).min(1);

module.exports = {
    getAllQuerySchema,
    searchQuerySchema,
    createIngredientSchema,
    updateIngredientSchema
};
