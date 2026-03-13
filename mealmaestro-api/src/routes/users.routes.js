const express = require('express');
const router = express.Router();
const userController = require('../controllers/users.controller');
const { authenticate } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const {
    updateMeSchema,
    updateMyProfileSchema
} = require('../validations/users.validation');

// Toutes les routes nécessitent une authentification
router.use(authenticate);

// Profil utilisateur courant
router.get('/me', userController.getMe);
router.put('/me', validate(updateMeSchema), userController.updateMe);

// Profil nutritionnel
router.get('/me/profile', userController.getMyProfile);
router.put('/me/profile', validate(updateMyProfileSchema), userController.updateMyProfile);

// Foyers de l'utilisateur
router.get('/me/households', userController.getMyHouseholds);

// Foyer actif
router.post('/me/households/:householdId/activate', userController.setActiveHousehold);

module.exports = router;
