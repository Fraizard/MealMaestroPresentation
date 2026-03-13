const express = require('express');
const router = express.Router({ mergeParams: true });
const plansController = require('../controllers/plans.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { isHouseholdMember, isNotChild } = require('../middleware/household.middleware');
const validate = require('../middleware/validate.middleware');
const {
    createPlanSchema,
    addPlanItemSchema,
    updatePlanItemSchema,
    cloneAsLeftoversSchema
} = require('../validations/plans.validation');

// Toutes les routes nécessitent authentification et appartenance au foyer
router.use(authenticate);
router.use(isHouseholdMember);

// Routes planning - Lecture accessible à tous
router.get('/', plansController.getPlans);
router.get('/week', plansController.getWeekMeals);
router.get('/:planId', plansController.getPlanById);

// Routes planning - Modification restreinte (pas pour les enfants)
router.post('/', isNotChild, validate(createPlanSchema), plansController.createPlan);
router.delete('/:planId', isNotChild, plansController.deletePlan);

// Routes items de planning - Modification restreinte
router.post('/:planId/items', isNotChild, validate(addPlanItemSchema), plansController.addPlanItem);
router.put('/:planId/items/:itemId', isNotChild, validate(updatePlanItemSchema), plansController.updatePlanItem);
router.delete('/:planId/items/:itemId', isNotChild, plansController.deletePlanItem);

// Gestion des restes (Leftovers) - Clone un repas pour demain
router.post('/:planId/items/:itemId/leftovers', isNotChild, validate(cloneAsLeftoversSchema), plansController.cloneAsLeftovers);

module.exports = router;
