const Joi = require('joi');

const sendRequestSchema = Joi.object({
    receiver_id: Joi.string().max(36).required()
});

const sendRecipeSchema = Joi.object({
    receiver_id: Joi.string().max(36).required(),
    message: Joi.string().max(500).optional()
});

module.exports = { sendRequestSchema, sendRecipeSchema };
