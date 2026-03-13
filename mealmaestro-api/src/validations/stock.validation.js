const Joi = require('joi');

const addItemSchema = Joi.object({
    ingredient_id: Joi.string().max(36).allow(null, ''),
    quantity: Joi.number().min(0).required(),
    unit: Joi.string().max(30).allow('', null),
    expiry_date: Joi.date().iso().allow(null),
    location: Joi.string().max(100).allow('', null)
});

const updateItemSchema = Joi.object({
    quantity: Joi.number().min(0),
    unit: Joi.string().max(30).allow('', null),
    expiry_date: Joi.date().iso().allow(null),
    location: Joi.string().max(100).allow('', null)
}).min(1);

const consumeItemSchema = Joi.object({
    quantity: Joi.number().min(0).required()
});

const scanBarcodeSchema = Joi.object({
    barcode: Joi.string().trim().min(1).max(50).required(),
    quantity: Joi.number().min(0).allow(null),
    location: Joi.string().max(100).allow('', null),
    expiry_date: Joi.date().iso().allow(null)
});

const bulkAddSchema = Joi.object({
    items: Joi.array().items(Joi.object({
        ingredient_id: Joi.string().max(36).required(),
        name: Joi.string().max(255).allow('', null),
        category: Joi.string().max(100).allow('', null),
        unit: Joi.string().max(30).allow('', null),
        quantity: Joi.number().min(0).allow(null),
        location: Joi.string().max(100).allow('', null)
    })).min(1).required()
});

module.exports = {
    addItemSchema,
    updateItemSchema,
    consumeItemSchema,
    scanBarcodeSchema,
    bulkAddSchema
};
