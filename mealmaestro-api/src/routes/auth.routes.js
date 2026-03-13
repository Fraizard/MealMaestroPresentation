const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const validate = require('../middleware/validate.middleware');
const { googleAuthSchema, refreshTokenSchema, logoutSchema } = require('../validations/auth.validation');

// Rate limiting pour les routes d'authentification
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20, // 20 tentatives par fenêtre
    message: { success: false, message: 'Too many authentication attempts, please try again later.' },
    standardHeaders: true,
    legacyHeaders: false
});

// Google OAuth
router.post('/google', authLimiter, validate(googleAuthSchema), authController.googleAuth);

// Refresh token
router.post('/refresh', authLimiter, validate(refreshTokenSchema), authController.refreshToken);

// Logout
router.post('/logout', validate(logoutSchema), authController.logout);

// Vérifier le token (utile pour le frontend)
router.get('/verify', authController.verifyToken);

// Dev login (développement uniquement)
router.post('/dev-login', authLimiter, authController.devLogin);

module.exports = router;
