const { ApiError, logger } = require('../utils');

/**
 * Convertit les erreurs non-ApiError en ApiError
 */
const errorConverter = (err, req, res, next) => {
    let error = err;

    if (!(error instanceof ApiError)) {
        const statusCode = error.statusCode || 500;
        const message = error.message || 'Internal Server Error';
        error = new ApiError(statusCode, message, false, err.stack);
    }

    next(error);
};

/**
 * Gestionnaire d'erreurs final
 */
const errorHandler = (err, req, res, next) => {
    let { statusCode, message } = err;

    // En production, ne pas exposer les détails des erreurs internes
    if (process.env.NODE_ENV === 'production' && !err.isOperational) {
        statusCode = 500;
        message = 'Internal Server Error';
    }

    // Log l'erreur — 5xx en error (avec stack), 4xx en warn (1 ligne concise)
    if (statusCode >= 500) {
        logger.error(err);
    } else if (statusCode >= 400) {
        logger.warn(`${statusCode} ${req.method} ${req.originalUrl} — ${message}`);
    }

    res.status(statusCode).json({
        success: false,
        error: {
            code: statusCode,
            message
        },
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
};

module.exports = { errorConverter, errorHandler };
