const express = require('express');
const router = express.Router();
const plansController = require('../controllers/plans.controller');
const { authenticate } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { validateQuery } = require('../middleware/validate.middleware');
const { getWeekQuerySchema, addPersonalMealSchema } = require('../validations/personal-plans.validation');

// Routes nécessitent seulement une authentification (pas de foyer)
router.use(authenticate);

// Obtenir planning semaine
router.get('/week', validateQuery(getWeekQuerySchema), plansController.getPersonalWeekMeals);

// Ajouter/Supprimer repas
router.post('/items', validate(addPersonalMealSchema), plansController.addPersonalMeal);
router.delete('/items/:itemId', plansController.deletePersonalMeal);

module.exports = router;
