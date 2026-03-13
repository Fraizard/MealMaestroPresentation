const express = require('express');
const router = express.Router();
const friendsController = require('../controllers/friends.controller');
const { authenticate } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { sendRequestSchema } = require('../validations/friends.validation');

// Toutes les routes nécessitent l'authentification
router.use(authenticate);

// Recherche d'utilisateurs
router.get('/search', friendsController.searchUsers);

// Badge (demandes + recettes non vues)
router.get('/me/friends/badge', friendsController.getBadgeCount);

// Liste d'amis
router.get('/me/friends', friendsController.getFriends);

// Demandes d'amitié
router.post('/me/friends/request', validate(sendRequestSchema), friendsController.sendFriendRequest);
router.get('/me/friends/requests', friendsController.getFriendRequests);
router.patch('/me/friends/:id/accept', friendsController.acceptFriendRequest);
router.delete('/me/friends/:id', friendsController.removeFriend);

// Recettes reçues
router.get('/me/received-recipes', friendsController.getReceivedRecipes);
router.post('/me/received-recipes/:id/copy', friendsController.copyReceivedRecipe);
router.delete('/me/received-recipes/:id', friendsController.declineRecipeInvitation);

module.exports = router;
