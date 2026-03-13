const jwt = require('jsonwebtoken');
const config = require('../config');
const { ApiError } = require('../utils');
const { User } = require('../models');

/**
 * Middleware d'authentification JWT
 */
const authenticate = async (req, res, next) => {
    try {
        // Récupérer le token du header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw ApiError.unauthorized('No token provided');
        }

        const token = authHeader.split(' ')[1];

        // Vérifier le token
        const decoded = jwt.verify(token, config.jwt.secret);

        // Récupérer l'utilisateur
        const user = await User.findByPk(decoded.userId);

        if (!user) {
            throw ApiError.unauthorized('User not found');
        }

        // Attacher l'utilisateur à la requête
        req.user = user;
        req.userId = user.id;

        next();
    } catch (error) {
        if (error.name === 'JsonWebTokenError') {
            next(ApiError.unauthorized('Invalid token'));
        } else if (error.name === 'TokenExpiredError') {
            next(ApiError.unauthorized('Token expired'));
        } else {
            next(error);
        }
    }
};

/**
 * Middleware optionnel - N'échoue pas si pas de token
 */
const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.split(' ')[1];
            const decoded = jwt.verify(token, config.jwt.secret);
            const user = await User.findByPk(decoded.userId);

            if (user) {
                req.user = user;
                req.userId = user.id;
            }
        }

        next();
    } catch (error) {
        // Ignorer les erreurs de token, continuer sans authentification
        next();
    }
};

module.exports = { authenticate, optionalAuth };
