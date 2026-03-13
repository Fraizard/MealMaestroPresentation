const express = require('express');
const router = express.Router();
const recipeController = require('../controllers/recipes.controller');
const friendsController = require('../controllers/friends.controller');
const { authenticate, optionalAuth } = require('../middleware/auth.middleware');
const { upload } = require('../middleware/upload.middleware');
const validate = require('../middleware/validate.middleware');
const {
    createSchema,
    updateSchema,
    generateFromTextSchema,
    shareToHouseholdSchema
} = require('../validations/recipes.validation');
const { sendRecipeSchema } = require('../validations/friends.validation');

// Routes publiques (recettes publiques) — optionalAuth pour enrichir is_favorite si connecté
router.get('/public', optionalAuth, recipeController.getPublicRecipes);
router.get('/public/:id', optionalAuth, recipeController.getPublicRecipeById);

// Routes protégées
router.use(authenticate);

// CRUD Recettes
router.get('/', recipeController.getMyRecipes);
router.get('/:id', recipeController.getById);
router.post('/', validate(createSchema), recipeController.create);
router.put('/:id', validate(updateSchema), recipeController.update);
router.delete('/:id', recipeController.delete);

// Copier une recette
router.post('/:id/copy', recipeController.copyRecipe);

// Favoris
router.post('/:id/favorite', recipeController.addToFavorites);
router.delete('/:id/favorite', recipeController.removeFromFavorites);
router.get('/favorites/list', recipeController.getFavorites);

// Partage au foyer
router.post('/:id/share', validate(shareToHouseholdSchema), recipeController.shareToHousehold);

// Envoi de recette à un ami
router.post('/:id/send', validate(sendRecipeSchema), friendsController.sendRecipe);

// Import IA
router.post('/import/image', upload.single('image'), recipeController.importFromImage);
router.post('/generate/text', validate(generateFromTextSchema), recipeController.generateFromText);

module.exports = router;
