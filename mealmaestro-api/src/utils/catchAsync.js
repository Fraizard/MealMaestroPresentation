/**
 * Wrapper pour les fonctions async dans Express
 * Évite les try/catch répétitifs
 */
const catchAsync = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = catchAsync;
