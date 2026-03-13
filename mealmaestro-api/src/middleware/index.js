/**
 * Index des middlewares
 */

const { authenticate, optionalAuth } = require('./auth.middleware');
const { isHouseholdMember, isHouseholdAdmin, isNotChild } = require('./household.middleware');
const errorHandler = require('./error.middleware');
const upload = require('./upload.middleware');
const validate = require('./validate.middleware');

module.exports = {
    authenticate,
    optionalAuth,
    isHouseholdMember,
    isHouseholdAdmin,
    isNotChild,
    validate,
    errorHandler,
    upload
};
