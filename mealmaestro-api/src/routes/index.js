const express = require('express');
const router = express.Router();

// Import des routes
const authRoutes = require('./auth.routes');
const userRoutes = require('./users.routes');
const ingredientRoutes = require('./ingredients.routes');
const recipeRoutes = require('./recipes.routes');
const householdRoutes = require('./households.routes');
const plansRoutes = require('./plans.routes');
const personalPlansRoutes = require('./personal-plans.routes');
const shoppingRoutes = require('./shopping.routes');
const stockRoutes = require('./stock.routes');
const dashboardRoutes = require('./dashboard.routes');
const planningAiRoutes = require('./planning-ai.routes');
const supportRoutes = require('./support.routes');
const friendsRoutes = require('./friends.routes');

// Montage des routes
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/users', friendsRoutes);
router.use('/ingredients', ingredientRoutes);
router.use('/recipes', recipeRoutes);
router.use('/households', householdRoutes);

// Routes imbriquées pour les plannings (sous households)
router.use('/households/:householdId/plans', plansRoutes);

// Routes planning personnel (racine /plans/personal)
router.use('/plans/personal', personalPlansRoutes);

// Routes shopping (sous households)
router.use('/households/:householdId/shopping', shoppingRoutes);

// Routes stock (sous households)
router.use('/households/:householdId/stock', stockRoutes);

// Routes dashboard (sous households)
router.use('/households/:householdId/dashboard', dashboardRoutes);

// Routes planning IA (racine /planning)
router.use('/planning', planningAiRoutes);

// Routes support (aide & contact)
router.use('/support', supportRoutes);

module.exports = router;

