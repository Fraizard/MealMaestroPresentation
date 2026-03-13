const Joi = require('joi');

const createListSchema = Joi.object({
    name: Joi.string().trim().min(1).max(255).required(),
    planned_date: Joi.date().iso().allow(null),
    status: Joi.string().valid('active', 'completed', 'archived').default('active'),
    plan_id: Joi.string().max(36).allow(null, ''),
    week_reference: Joi.string().max(50).allow(null, '')
});

const addItemSchema = Joi.object({
    ingredient_id: Joi.string().max(36).required(),
    quantity: Joi.number().min(0).allow(null),
    unit: Joi.string().max(30).allow('', null),
    notes: Joi.string().max(500).allow('', null)
});

const updateItemSchema = Joi.object({
    is_checked: Joi.boolean(),
    quantity: Joi.number().min(0),
    notes: Joi.string().max(500).allow('', null),
    actual_price: Joi.number().min(0).allow(null)
}).min(1);

const generateFromPlanningSchema = Joi.object({
    start_date: Joi.date().iso().allow(null),
    end_date: Joi.date().iso().allow(null),
    deduct_stock: Joi.boolean().default(true),
    plan_id: Joi.string().max(36).allow(null, '')
});

const sortByAisleSchema = Joi.object({
    store_type: Joi.string().max(100).allow('', null)
});

module.exports = {
    createListSchema,
    addItemSchema,
    updateItemSchema,
    generateFromPlanningSchema,
    sortByAisleSchema
};
