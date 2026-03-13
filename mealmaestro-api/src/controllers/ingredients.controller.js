const { Ingredient } = require('../models');
const { catchAsync, ApiError } = require('../utils');
const { Op } = require('sequelize');
const { v4: uuidv4 } = require('uuid');

/**
 * Récupérer tous les ingrédients
 * GET /api/v1/ingredients
 */
const getAll = catchAsync(async (req, res) => {
    const { category, limit = 50, offset = 0 } = req.query;

    const where = {};
    if (category) {
        where.category = category;
    }

    const { count, rows: ingredients } = await Ingredient.findAndCountAll({
        where,
        limit: parseInt(limit),
        offset: parseInt(offset),
        order: [['name', 'ASC']]
    });

    res.json({
        success: true,
        data: ingredients,
        meta: {
            total: count,
            limit: parseInt(limit),
            offset: parseInt(offset)
        }
    });
});

/**
 * Rechercher des ingrédients
 * GET /api/v1/ingredients/search?q=xxx
 */
const search = catchAsync(async (req, res) => {
    const { q, limit = 20 } = req.query;

    if (!q || q.length < 2) {
        throw ApiError.badRequest('Query must be at least 2 characters');
    }

    // Escape the query for the literal sorting to prevent injection
    // We use the model's sequelize instance for escaping
    const safeQueryStart = Ingredient.sequelize.escape(q + '%');

    const ingredients = await Ingredient.findAll({
        where: {
            name: {
                [Op.like]: `%${q}%`
            }
        },
        limit: parseInt(limit),
        order: [
            // Prioritize results starting with the query
            [Ingredient.sequelize.literal(`CASE WHEN name LIKE ${safeQueryStart} THEN 1 ELSE 2 END`), 'ASC'],
            ['name', 'ASC']
        ]
    });

    res.json({
        success: true,
        data: ingredients
    });
});

/**
 * Récupérer les catégories d'ingrédients
 * GET /api/v1/ingredients/categories
 */
const getCategories = catchAsync(async (req, res) => {
    const categories = [
        { id: 'vegetable', name: 'Légumes', icon: '🥬' },
        { id: 'fruit', name: 'Fruits', icon: '🍎' },
        { id: 'meat', name: 'Viandes', icon: '🥩' },
        { id: 'fish', name: 'Poissons', icon: '🐟' },
        { id: 'dairy', name: 'Produits laitiers', icon: '🥛' },
        { id: 'grain', name: 'Féculents', icon: '🌾' },
        { id: 'spice', name: 'Épices', icon: '🌶️' },
        { id: 'condiment', name: 'Condiments', icon: '🫒' },
        { id: 'beverage', name: 'Boissons', icon: '🥤' },
        { id: 'other', name: 'Autres', icon: '📦' }
    ];

    res.json({
        success: true,
        data: categories
    });
});

/**
 * Récupérer un ingrédient par ID
 * GET /api/v1/ingredients/:id
 */
const getById = catchAsync(async (req, res) => {
    const ingredient = await Ingredient.findByPk(req.params.id);

    if (!ingredient) {
        throw ApiError.notFound('Ingredient not found');
    }

    res.json({
        success: true,
        data: ingredient
    });
});

/**
 * Récupérer un ingrédient par code-barres
 * GET /api/v1/ingredients/barcode/:code
 */
const getByBarcode = catchAsync(async (req, res) => {
    const ingredient = await Ingredient.findOne({
        where: { barcode: req.params.code }
    });

    if (!ingredient) {
        throw ApiError.notFound('Ingredient not found for this barcode');
    }

    res.json({
        success: true,
        data: ingredient
    });
});

/**
 * Créer un ingrédient
 * POST /api/v1/ingredients
 */
const create = catchAsync(async (req, res) => {
    const { name, category, default_unit, nutrition_per_100g, barcode, image_url } = req.body;

    if (!name) {
        throw ApiError.badRequest('Name is required');
    }

    // Vérifier si l'ingrédient existe déjà
    const existing = await Ingredient.findOne({ where: { name } });
    if (existing) {
        throw ApiError.conflict('An ingredient with this name already exists');
    }

    const ingredient = await Ingredient.create({
        id: uuidv4(),
        name,
        category: category || 'other',
        default_unit: default_unit || 'g',
        nutrition_per_100g,
        barcode,
        image_url
    });

    res.status(201).json({
        success: true,
        data: ingredient
    });
});

/**
 * Mettre à jour un ingrédient
 * PUT /api/v1/ingredients/:id
 */
const update = catchAsync(async (req, res) => {
    const ingredient = await Ingredient.findByPk(req.params.id);

    if (!ingredient) {
        throw ApiError.notFound('Ingredient not found');
    }

    const { name, category, default_unit, nutrition_per_100g, barcode, image_url } = req.body;

    await ingredient.update({
        name: name || ingredient.name,
        category: category || ingredient.category,
        default_unit: default_unit || ingredient.default_unit,
        nutrition_per_100g: nutrition_per_100g || ingredient.nutrition_per_100g,
        barcode: barcode !== undefined ? barcode : ingredient.barcode,
        image_url: image_url !== undefined ? image_url : ingredient.image_url
    });

    res.json({
        success: true,
        data: ingredient
    });
});

/**
 * Supprimer un ingrédient
 * DELETE /api/v1/ingredients/:id
 */
const deleteIngredient = catchAsync(async (req, res) => {
    const ingredient = await Ingredient.findByPk(req.params.id);

    if (!ingredient) {
        throw ApiError.notFound('Ingredient not found');
    }

    await ingredient.destroy();

    res.json({
        success: true,
        message: 'Ingredient deleted successfully'
    });
});

module.exports = {
    getAll,
    search,
    getCategories,
    getById,
    getByBarcode,
    create,
    update,
    delete: deleteIngredient
};
