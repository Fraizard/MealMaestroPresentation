const Joi = require('joi');

const createContactSchema = Joi.object({
    subject: Joi.string().min(2).max(255).required(),
    message: Joi.string().min(10).max(5000).required()
});

module.exports = {
    createContactSchema
};
