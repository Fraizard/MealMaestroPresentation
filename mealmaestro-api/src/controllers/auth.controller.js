const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const config = require('../config');
const { User, UserProfile, RefreshToken } = require('../models');
const { catchAsync, ApiError } = require('../utils');
const { v4: uuidv4 } = require('uuid');
const { Op } = require('sequelize');

const googleClient = new OAuth2Client(config.google.clientId);

/**
 * Hash un refresh token avec SHA-256
 */
const hashToken = (token) => {
    return crypto.createHash('sha256').update(token).digest('hex');
};

/**
 * Calculer la date d'expiration du refresh token
 */
const getRefreshExpiry = () => {
    const ms = parseDuration(config.jwt.refreshExpiry);
    return new Date(Date.now() + ms);
};

/**
 * Parser une durée style JWT (7d, 15m, 1h) en millisecondes
 */
const parseDuration = (duration) => {
    const match = duration.match(/^(\d+)([smhd])$/);
    if (!match) return 7 * 24 * 60 * 60 * 1000; // 7 jours par défaut
    const value = parseInt(match[1], 10);
    const unit = match[2];
    const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
    return value * multipliers[unit];
};

/**
 * Générer les tokens JWT + stocker le refresh token en DB
 */
const generateTokens = async (userId) => {
    const accessToken = jwt.sign(
        { userId },
        config.jwt.secret,
        { expiresIn: config.jwt.expiry }
    );

    const refreshToken = jwt.sign(
        { userId, type: 'refresh' },
        config.jwt.refreshSecret,
        { expiresIn: config.jwt.refreshExpiry }
    );

    // Stocker le hash du refresh token en DB
    await RefreshToken.create({
        id: uuidv4(),
        user_id: userId,
        token_hash: hashToken(refreshToken),
        expires_at: getRefreshExpiry()
    });

    return { accessToken, refreshToken };
};

/**
 * Authentification Google
 * POST /api/v1/auth/google
 */
const googleAuth = catchAsync(async (req, res) => {
    const { idToken } = req.body;

    if (!idToken) {
        throw ApiError.badRequest('Google ID token is required');
    }

    // Vérifier le token Google
    const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: config.google.clientId
    });

    const payload = ticket.getPayload();
    const { sub: googleId, email, name, picture } = payload;

    // Chercher ou créer l'utilisateur
    let user = await User.findOne({ where: { google_id: googleId } });

    if (!user) {
        user = await User.create({
            id: uuidv4(),
            google_id: googleId,
            email,
            name,
            avatar_url: picture
        });

        await UserProfile.create({
            id: uuidv4(),
            user_id: user.id
        });
    } else {
        await user.update({
            email,
            name,
            avatar_url: picture
        });
    }

    // Générer les tokens (stocke le refresh en DB)
    const tokens = await generateTokens(user.id);

    res.json({
        success: true,
        data: {
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                avatar_url: user.avatar_url
            },
            ...tokens
        }
    });
});

/**
 * Rafraîchir le token
 * POST /api/v1/auth/refresh
 */
const refreshTokenHandler = catchAsync(async (req, res) => {
    const { refreshToken: token } = req.body;

    if (!token) {
        throw ApiError.badRequest('Refresh token is required');
    }

    // Vérifier la signature JWT
    let decoded;
    try {
        decoded = jwt.verify(token, config.jwt.refreshSecret);
    } catch (err) {
        throw ApiError.unauthorized('Invalid or expired refresh token');
    }

    if (decoded.type !== 'refresh') {
        throw ApiError.unauthorized('Invalid refresh token');
    }

    // Vérifier le token contre la DB
    const tokenHash = hashToken(token);
    const storedToken = await RefreshToken.findOne({
        where: {
            token_hash: tokenHash,
            revoked_at: null,
            expires_at: { [Op.gt]: new Date() }
        }
    });

    if (!storedToken) {
        throw ApiError.unauthorized('Refresh token revoked or expired');
    }

    // Vérifier que l'utilisateur existe toujours
    const user = await User.findByPk(decoded.userId);
    if (!user) {
        throw ApiError.unauthorized('User not found');
    }

    // Révoquer l'ancien token (rotation)
    await storedToken.update({ revoked_at: new Date() });

    // Générer de nouveaux tokens
    const tokens = await generateTokens(user.id);

    res.json({
        success: true,
        data: tokens
    });
});

/**
 * Déconnexion — révoque le refresh token
 * POST /api/v1/auth/logout
 */
const logout = catchAsync(async (req, res) => {
    const { refreshToken: token } = req.body;

    if (token) {
        // Révoquer le refresh token en DB
        const tokenHash = hashToken(token);
        await RefreshToken.update(
            { revoked_at: new Date() },
            { where: { token_hash: tokenHash, revoked_at: null } }
        );
    }

    res.json({
        success: true,
        message: 'Logged out successfully'
    });
});

/**
 * Vérifier le token
 * GET /api/v1/auth/verify
 */
const verifyToken = catchAsync(async (req, res) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw ApiError.unauthorized('No token provided');
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, config.jwt.secret);
        const user = await User.findByPk(decoded.userId);

        if (!user) {
            throw ApiError.unauthorized('User not found');
        }

        res.json({
            success: true,
            data: {
                valid: true,
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name
                }
            }
        });
    } catch (error) {
        res.json({
            success: true,
            data: {
                valid: false,
                reason: error.message
            }
        });
    }
});

/**
 * Login développement (sans Google OAuth)
 * POST /api/v1/auth/dev-login
 */
const devLogin = catchAsync(async (req, res) => {
    // Bloqué partout sauf en développement explicite
    if (process.env.NODE_ENV !== 'development') {
        throw ApiError.forbidden('Dev login not available outside development');
    }

    const devEmail = 'dev@mealmaestro.local';

    let user = await User.findOne({ where: { email: devEmail } });

    if (!user) {
        user = await User.create({
            id: uuidv4(),
            email: devEmail,
            name: 'Développeur MealMaestro',
            avatar_url: null
        });

        await UserProfile.create({
            id: uuidv4(),
            user_id: user.id
        });
    }

    const tokens = await generateTokens(user.id);

    res.json({
        success: true,
        data: {
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                avatar_url: user.avatar_url,
                created_at: user.created_at
            },
            ...tokens
        }
    });
});

/**
 * Cleanup des refresh tokens expirés ou révoqués (> 30 jours)
 * Appelable via cron ou manuellement
 */
const cleanupExpiredTokens = async () => {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const deleted = await RefreshToken.destroy({
        where: {
            [Op.or]: [
                { expires_at: { [Op.lt]: new Date() } },
                { revoked_at: { [Op.lt]: thirtyDaysAgo } }
            ]
        }
    });
    return deleted;
};

module.exports = {
    googleAuth,
    refreshToken: refreshTokenHandler,
    logout,
    verifyToken,
    devLogin,
    cleanupExpiredTokens
};
