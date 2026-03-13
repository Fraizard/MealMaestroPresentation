const express = require('express');
const router = express.Router();
const ingredientController = require('../controllers/ingredients.controller');
const { authenticate } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { validateQuery } = require('../middleware/validate.middleware');
const { getAllQuerySchema, searchQuerySchema, createIngredientSchema, updateIngredientSchema } = require('../validations/ingredients.validation');

// Routes publiques (lecture)
router.get('/', validateQuery(getAllQuerySchema), ingredientController.getAll);
router.get('/search', validateQuery(searchQuerySchema), ingredientController.search);
router.get('/categories', ingredientController.getCategories);
router.get('/:id', ingredientController.getById);

// Routes protégées (modification)
router.use(authenticate);
router.post('/', validate(createIngredientSchema), ingredientController.create);
router.put('/:id', validate(updateIngredientSchema), ingredientController.update);
router.delete('/:id', ingredientController.delete);

// Scan code-barres
router.get('/barcode/:code', ingredientController.getByBarcode);

module.exports = router;
