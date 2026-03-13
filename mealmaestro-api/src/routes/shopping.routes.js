/**
 * Routes Shopping - Listes de courses
 */

const express = require('express');
const router = express.Router({ mergeParams: true });

const shoppingController = require('../controllers/shopping.controller');
const { authenticate, isHouseholdMember, isNotChild } = require('../middleware');
const validate = require('../middleware/validate.middleware');
const {
    createListSchema,
    addItemSchema,
    updateItemSchema,
    generateFromPlanningSchema,
    sortByAisleSchema
} = require('../validations/shopping.validation');

// Toutes les routes sont protégées
router.use(authenticate);
router.use(isHouseholdMember);

// Budget
router.get('/budget-summary', shoppingController.getBudgetSummary);

// Listes
router.get('/', shoppingController.getLists);
router.get('/active', shoppingController.getActiveList);
router.get('/:listId', shoppingController.getListById);
router.post('/', isNotChild, validate(createListSchema), shoppingController.createList);
router.post('/:listId/complete', isNotChild, shoppingController.completeList);
router.post('/:listId/generate', isNotChild, validate(generateFromPlanningSchema), shoppingController.generateFromPlanning);
router.delete('/:listId', isNotChild, shoppingController.deleteList);

// Items
router.post('/:listId/items', isNotChild, validate(addItemSchema), shoppingController.addItem);
router.delete('/:listId/items/checked', isNotChild, shoppingController.clearChecked);
router.patch('/:listId/items/:itemId', validate(updateItemSchema), shoppingController.updateItem);
router.delete('/:listId/items/:itemId', isNotChild, shoppingController.deleteItem);

// AI Features - Substituts et tri par rayons
router.get('/substitutes/:ingredient', shoppingController.getSubstitutes);
router.post('/:listId/sort', validate(sortByAisleSchema), shoppingController.sortByAisle);

module.exports = router;
