const Joi = require('joi');

const createSchema = Joi.object({
    name: Joi.string().trim().min(1).max(100).required()
});

const updateSchema = Joi.object({
    name: Joi.string().trim().min(1).max(100).required()
});

const joinByCodeSchema = Joi.object({
    code: Joi.string().trim().min(1).max(20).required()
});

const updateMemberRoleSchema = Joi.object({
    role: Joi.string().valid('admin', 'member', 'child').required()
});

const addStockItemSchema = Joi.object({
    ingredient_id: Joi.string().max(36).allow(null, ''),
    quantity: Joi.number().min(0).required(),
    unit: Joi.string().max(30).allow('', null),
    expiry_date: Joi.date().iso().allow(null),
    location: Joi.string().max(100).allow('', null)
});

const updateStockItemSchema = Joi.object({
    quantity: Joi.number().min(0),
    unit: Joi.string().max(30).allow('', null),
    expiry_date: Joi.date().iso().allow(null),
    location: Joi.string().max(100).allow('', null)
}).min(1);

module.exports = {
    createSchema,
    updateSchema,
    joinByCodeSchema,
    updateMemberRoleSchema,
    addStockItemSchema,
    updateStockItemSchema
};
