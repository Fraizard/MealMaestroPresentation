const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth.middleware');
const { isNotChild, validate } = require('../middleware');
const planningController = require('../controllers/planning.controller');
const {
  generateWeekSchema,
  regenerateDaySchema,
  applyGeneratedSchema
} = require('../validations/planning-ai.validation');

// Toutes les routes sont protégées
router.use(authenticate);

// Génération IA du planning hebdomadaire
router.post('/generate-week', isNotChild, validate(generateWeekSchema), planningController.generateWeeklyPlanning);

// Régénération d'un jour spécifique
router.post('/regenerate-day', isNotChild, validate(regenerateDaySchema), planningController.regenerateDay);

// Appliquer le planning généré (sauvegarder en base)
router.post('/apply-generated', isNotChild, validate(applyGeneratedSchema), planningController.applyGeneratedPlanning);

// Vider le planning actif
router.delete('/current', isNotChild, planningController.clearCurrentPlanning);

// Marquer un repas comme consommé (décrémente le stock automatiquement)
router.post('/:mealId/consume', planningController.consumeMeal);

// Annuler la consommation d'un repas (restaure le stock)
router.post('/:mealId/unconsume', planningController.unconsumeMeal);

// Modifier un repas consommé (changer la recette réelle, ajouter des notes)
router.patch('/:mealId/edit-consumed', planningController.editConsumedMeal);

module.exports = router;

