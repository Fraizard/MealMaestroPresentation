/**
 * Routes Dashboard
 */

const express = require('express');
const router = express.Router({ mergeParams: true });

const dashboardController = require('../controllers/dashboard.controller');
const { authenticate, isHouseholdMember } = require('../middleware');
const { validateQuery } = require('../middleware/validate.middleware');
const { getDashboardQuerySchema, getNutritionQuerySchema } = require('../validations/dashboard.validation');

// Toutes les routes sont protégées
router.use(authenticate);
router.use(isHouseholdMember);

router.get('/', validateQuery(getDashboardQuerySchema), dashboardController.getDashboard);
router.get('/nutrition', validateQuery(getNutritionQuerySchema), dashboardController.getNutrition);

module.exports = router;
