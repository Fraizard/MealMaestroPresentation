const { ApiError } = require('../utils');

const validate = (schema) => (req, _res, next) => {
  const { error, value } = schema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true
  });

  if (error) {
    const details = error.details.map((d) => d.message).join(', ');
    return next(ApiError.badRequest(`Validation error: ${details}`));
  }

  req.body = value;
  return next();
};

const validateQuery = (schema) => (req, _res, next) => {
  const { error, value } = schema.validate(req.query, {
    abortEarly: false,
    stripUnknown: true
  });

  if (error) {
    const details = error.details.map((d) => d.message).join(', ');
    return next(ApiError.badRequest(`Validation error: ${details}`));
  }

  req.query = value;
  return next();
};

module.exports = validate;
module.exports.validateQuery = validateQuery;
