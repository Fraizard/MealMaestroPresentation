const Joi = require('joi');

const googleAuthSchema = Joi.object({
    idToken: Joi.string().required()
});

const refreshTokenSchema = Joi.object({
    refreshToken: Joi.string().required()
});

const logoutSchema = Joi.object({
    refreshToken: Joi.string().allow(null, '')
});

module.exports = {
    googleAuthSchema,
    refreshTokenSchema,
    logoutSchema
};
