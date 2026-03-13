const express = require('express');
const router = express.Router();
const householdController = require('../controllers/households.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { isHouseholdMember, isHouseholdAdmin, isNotChild } = require('../middleware/household.middleware');
const validate = require('../middleware/validate.middleware');
const {
    createSchema,
    updateSchema,
    joinByCodeSchema,
    updateMemberRoleSchema,
    addStockItemSchema,
    updateStockItemSchema
} = require('../validations/households.validation');

// Toutes les routes nécessitent une authentification
router.use(authenticate);

// CRUD Foyers
router.get('/', householdController.getMyHouseholds);
router.post('/', validate(createSchema), householdController.create);
router.get('/:id', isHouseholdMember, householdController.getById);
router.put('/:id', isHouseholdAdmin, validate(updateSchema), householdController.update);
router.delete('/:id', isHouseholdAdmin, householdController.delete);

// Membres
router.get('/:id/members', isHouseholdMember, householdController.getMembers);
router.put('/:id/members/:userId', isHouseholdAdmin, validate(updateMemberRoleSchema), householdController.updateMemberRole);
router.delete('/:id/members/:userId', isHouseholdAdmin, householdController.removeMember);

// Rejoindre / Quitter
router.post('/join', validate(joinByCodeSchema), householdController.joinByCode);
router.post('/:id/join-friend', householdController.joinFriendHousehold);
router.post('/:id/leave', isHouseholdMember, householdController.leave);

// Régénérer le code d'invitation
router.post('/:id/regenerate-code', isHouseholdAdmin, householdController.regenerateInviteCode);

// Recettes partagées du foyer
router.get('/:id/recipes', isHouseholdMember, householdController.getSharedRecipes);

// Stock du foyer
router.get('/:id/stock', isHouseholdMember, householdController.getStock);
router.post('/:id/stock', isHouseholdMember, isNotChild, validate(addStockItemSchema), householdController.addStockItem);
router.put('/:id/stock/:itemId', isHouseholdMember, isNotChild, validate(updateStockItemSchema), householdController.updateStockItem);
router.delete('/:id/stock/:itemId', isHouseholdMember, isNotChild, householdController.deleteStockItem);

module.exports = router;
