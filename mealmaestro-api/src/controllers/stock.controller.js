/**
 * Contrôleur Stock - Gestion du stock alimentaire
 */

const { StockItem, Ingredient, User, Household } = require('../models');
const { catchAsync, ApiError } = require('../utils');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');
const { Op } = require('sequelize');
const openrouterService = require('../services/ai/openrouter.service');

/**
 * Mapping français → ENUM anglais pour normaliser les catégories venant de l'IA
 */
const CATEGORY_FR_TO_EN = {
    'légume': 'vegetable', 'légumes': 'vegetable', 'legume': 'vegetable', 'legumes': 'vegetable',
    'fruit': 'fruit', 'fruits': 'fruit',
    'viande': 'meat', 'viandes': 'meat',
    'poisson': 'fish', 'poissons': 'fish',
    'produit_laitier': 'dairy', 'produits_laitiers': 'dairy', 'produits laitiers': 'dairy', 'laitier': 'dairy',
    'féculent': 'grain', 'féculents': 'grain', 'épicerie': 'grain', 'epicerie': 'grain', 'céréale': 'grain', 'céréales': 'grain',
    'épice': 'spice', 'épices': 'spice', 'epice': 'spice', 'epices': 'spice',
    'condiment': 'condiment', 'condiments': 'condiment', 'sauce': 'condiment', 'sauces': 'condiment', 'huile': 'condiment',
    'boisson': 'beverage', 'boissons': 'beverage',
    'autre': 'other', 'ménager': 'other',
};

function normalizeCategory(category) {
    if (!category) return 'other';
    const lower = category.toLowerCase().trim();
    return CATEGORY_FR_TO_EN[lower] || (['vegetable', 'fruit', 'meat', 'fish', 'dairy', 'grain', 'spice', 'condiment', 'beverage', 'other'].includes(lower) ? lower : 'other');
}

/**
 * Récupérer tout le stock d'un foyer
 * GET /api/v1/households/:householdId/stock
 */
const getStock = catchAsync(async (req, res) => {
    const { householdId } = req.params;
    const { location, expiring } = req.query;

    const where = { household_id: householdId };

    // Filtre par emplacement
    if (location && ['fridge', 'freezer', 'pantry', 'other'].includes(location)) {
        where.location = location;
    }

    // Filtre articles qui expirent bientôt (3 jours)
    if (expiring === 'true') {
        const warningDate = new Date();
        warningDate.setDate(warningDate.getDate() + 3);
        where.expiry_date = {
            [Op.and]: [
                { [Op.lte]: warningDate },
                { [Op.gte]: new Date() }
            ]
        };
    }

    const items = await StockItem.findAll({
        where,
        include: [
            {
                model: Ingredient,
                as: 'ingredient',
                attributes: ['id', 'name', 'category', 'default_unit', 'image_url', 'nutrition_per_100g']
            },
            {
                model: User,
                as: 'addedBy',
                attributes: ['id', 'name']
            }
        ],
        order: [['expiry_date', 'ASC'], ['created_at', 'DESC']]
    });

    // Enrichir avec les flags expired/expiresSoon
    const enrichedItems = items.map(item => {
        const json = item.toJSON();
        json.is_expired = item.isExpired();
        json.expires_soon = item.expiresSoon();
        return json;
    });

    res.json({
        success: true,
        data: enrichedItems
    });
});

/**
 * Récupérer les statistiques du stock
 * GET /api/v1/households/:householdId/stock/stats
 */
const getStockStats = catchAsync(async (req, res) => {
    const { householdId } = req.params;

    const items = await StockItem.findAll({
        where: { household_id: householdId }
    });

    const stats = {
        total: items.length,
        by_location: {
            fridge: items.filter(i => i.location === 'fridge').length,
            freezer: items.filter(i => i.location === 'freezer').length,
            pantry: items.filter(i => i.location === 'pantry').length,
            other: items.filter(i => i.location === 'other').length
        },
        expired: items.filter(i => i.isExpired()).length,
        expires_soon: items.filter(i => i.expiresSoon()).length
    };

    res.json({
        success: true,
        data: stats
    });
});

/**
 * Ajouter un article au stock
 * POST /api/v1/households/:householdId/stock
 */
const addItem = catchAsync(async (req, res) => {
    const { householdId } = req.params;
    const { ingredient_id, quantity, unit, expiry_date, location } = req.body;

    if (!ingredient_id) {
        throw ApiError.badRequest('ingredient_id requis');
    }

    // Vérifier si l'article existe déjà dans le stock
    const existingItem = await StockItem.findOne({
        where: {
            household_id: householdId,
            ingredient_id,
            location: location || 'pantry'
        }
    });

    if (existingItem) {
        // Ajouter à la quantité existante
        existingItem.quantity = parseFloat(existingItem.quantity) + (quantity || 1);
        if (expiry_date) existingItem.expiry_date = expiry_date;
        await existingItem.save();

        const fullItem = await StockItem.findByPk(existingItem.id, {
            include: [{
                model: Ingredient,
                as: 'ingredient',
                attributes: ['id', 'name', 'category', 'default_unit']
            }]
        });

        return res.json({
            success: true,
            data: fullItem,
            message: 'Quantité mise à jour'
        });
    }

    // Créer un nouvel article
    const item = await StockItem.create({
        id: uuidv4(),
        household_id: householdId,
        ingredient_id,
        quantity: quantity || 1,
        unit: unit || 'unité',
        expiry_date,
        location: location || 'pantry',
        added_by: req.userId
    });

    const fullItem = await StockItem.findByPk(item.id, {
        include: [{
            model: Ingredient,
            as: 'ingredient',
            attributes: ['id', 'name', 'category', 'default_unit']
        }]
    });

    res.status(201).json({
        success: true,
        data: fullItem
    });
});

/**
 * Mettre à jour un article du stock
 * PATCH /api/v1/households/:householdId/stock/:itemId
 */
const updateItem = catchAsync(async (req, res) => {
    const { itemId } = req.params;
    const { quantity, unit, expiry_date, location } = req.body;

    const item = await StockItem.findByPk(itemId);
    if (!item) {
        throw ApiError.notFound('Article non trouvé');
    }

    if (quantity !== undefined) item.quantity = quantity;
    if (unit !== undefined) item.unit = unit;
    if (expiry_date !== undefined) item.expiry_date = expiry_date;
    if (location !== undefined) item.location = location;

    await item.save();

    const fullItem = await StockItem.findByPk(item.id, {
        include: [{
            model: Ingredient,
            as: 'ingredient',
            attributes: ['id', 'name', 'category', 'default_unit']
        }]
    });

    res.json({
        success: true,
        data: fullItem
    });
});

/**
 * Consommer/réduire la quantité d'un article
 * POST /api/v1/households/:householdId/stock/:itemId/consume
 */
const consumeItem = catchAsync(async (req, res) => {
    const { itemId } = req.params;
    const { quantity } = req.body;

    const item = await StockItem.findByPk(itemId);
    if (!item) {
        throw ApiError.notFound('Article non trouvé');
    }

    const newQuantity = parseFloat(item.quantity) - (quantity || 1);

    if (newQuantity <= 0) {
        await item.destroy();
        return res.json({
            success: true,
            message: 'Article consommé entièrement',
            data: null
        });
    }

    item.quantity = newQuantity;
    await item.save();

    res.json({
        success: true,
        data: item
    });
});

/**
 * Supprimer un article du stock
 * DELETE /api/v1/households/:householdId/stock/:itemId
 */
const deleteItem = catchAsync(async (req, res) => {
    const { itemId } = req.params;

    const item = await StockItem.findByPk(itemId);
    if (!item) {
        throw ApiError.notFound('Article non trouvé');
    }

    await item.destroy();

    res.json({
        success: true,
        message: 'Article supprimé'
    });
});

/**
 * Analyser une photo de stock/frigo avec l'IA
 * POST /api/v1/households/:householdId/stock/analyze
 */
const analyzeStock = catchAsync(async (req, res) => {
    if (!req.file) {
        throw ApiError.badRequest('Image file is required');
    }

    try {
        const analysisResult = await openrouterService.analyzeStockImage(
            req.file.path
        );

        res.json({
            success: true,
            data: analysisResult
        });
    } catch (error) {
        logger.error('AI Stock Analysis Error:', error);
        throw ApiError.internal('Failed to analyze stock image with AI');
    }
});

/**
 * Scanner un code-barres et ajouter au stock via Open Food Facts
 * POST /api/v1/households/:householdId/stock/scan
 */
const openFoodFactsService = require('../services/openfoodfacts.service');

const scanBarcode = catchAsync(async (req, res) => {
    const { householdId } = req.params;
    const { barcode, quantity, location, expiry_date } = req.body;

    if (!barcode) {
        throw ApiError.badRequest('Code-barres requis');
    }

    // Récupérer les infos du produit depuis Open Food Facts
    const product = await openFoodFactsService.getProductByBarcode(barcode);

    if (!product) {
        return res.status(404).json({
            success: false,
            message: 'Produit non trouvé dans la base Open Food Facts',
            data: null
        });
    }

    // Chercher ou créer l'ingrédient correspondant
    const { ingredient_id } = req.body;

    let ingredient = await Ingredient.findOne({ where: { barcode } });

    if (!ingredient && ingredient_id) {
        // L'utilisateur a sélectionné un ingrédient spécifique dans la liste
        ingredient = await Ingredient.findByPk(ingredient_id);
    }

    if (!ingredient) {
        // 1. Essayer une correspondance exacte par nom (insensible à la casse — comportement MariaDB par défaut)
        const exactMatch = await Ingredient.findOne({
            where: { name: product.name },
            attributes: ['id', 'name', 'category', 'default_unit', 'image_url'],
        });

        if (exactMatch) {
            ingredient = exactMatch;
        } else {
            // 2. Correspondance partielle — toujours proposer la liste à l'utilisateur (même si 1 seul résultat)
            const firstWord = product.name.split(' ')[0];
            const candidates = await Ingredient.findAll({
                where: {
                    name: { [Op.like]: `%${firstWord}%` }
                },
                attributes: ['id', 'name', 'category', 'default_unit', 'image_url'],
                limit: 6
            });

            if (candidates.length > 0) {
                return res.status(200).json({
                    success: false,
                    needsSelection: true,
                    candidates: candidates.map(c => ({ id: c.id, name: c.name, category: c.category })),
                    product,
                    message: 'Sélectionnez le produit correspondant'
                });
            }

            // 3. Aucun ingrédient trouvé dans la base
            return res.status(200).json({
                success: false,
                needsSelection: false,
                message: `Aucun ingrédient trouvé pour "${product.name}". Contactez un administrateur.`
            });
        }
    }

    // Ajouter au stock (utiliser la logique existante d'addItem)
    const existingItem = await StockItem.findOne({
        where: {
            household_id: householdId,
            ingredient_id: ingredient.id,
            location: location || 'pantry'
        }
    });

    let stockItem;
    if (existingItem) {
        existingItem.quantity = parseFloat(existingItem.quantity) + (quantity || 1);
        if (expiry_date) existingItem.expiry_date = expiry_date;
        await existingItem.save();
        stockItem = existingItem;
    } else {
        stockItem = await StockItem.create({
            id: uuidv4(),
            household_id: householdId,
            ingredient_id: ingredient.id,
            quantity: quantity || 1,
            unit: 'unité',
            expiry_date: expiry_date || null,
            location: location || 'pantry',
            added_by: req.userId
        });
    }

    const fullItem = await StockItem.findByPk(stockItem.id, {
        include: [{
            model: Ingredient,
            as: 'ingredient',
            attributes: ['id', 'name', 'category', 'default_unit', 'image_url', 'barcode']
        }]
    });

    res.status(201).json({
        success: true,
        data: {
            stockItem: fullItem,
            product: product // Renvoyer aussi les infos Open Food Facts
        },
        message: existingItem ? 'Quantité mise à jour' : 'Produit ajouté au stock'
    });
});

/**
 * Récupérer les infos d'un produit via code-barres (sans ajouter au stock)
 * GET /api/v1/stock/product/:barcode
 */
const getProductByBarcode = catchAsync(async (req, res) => {
    const { barcode } = req.params;

    const product = await openFoodFactsService.getProductByBarcode(barcode);

    if (!product) {
        return res.status(404).json({
            success: false,
            message: 'Produit non trouvé',
            data: null
        });
    }

    res.json({
        success: true,
        data: product
    });
});

/**
 * Récupérer les articles qui expirent bientôt
 * GET /api/v1/households/:householdId/stock/expiring
 */
const getExpiringItems = catchAsync(async (req, res) => {
    const { householdId } = req.params;
    const { days = 3 } = req.query;

    const warningDate = new Date();
    warningDate.setDate(warningDate.getDate() + parseInt(days));

    const items = await StockItem.findAll({
        where: {
            household_id: householdId,
            expiry_date: {
                [Op.and]: [
                    { [Op.lte]: warningDate },
                    { [Op.gte]: new Date() }
                ]
            }
        },
        include: [{
            model: Ingredient,
            as: 'ingredient',
            attributes: ['id', 'name', 'category', 'default_unit', 'image_url']
        }],
        order: [['expiry_date', 'ASC']]
    });

    // Calculer les jours restants pour chaque item
    const enrichedItems = items.map(item => {
        const json = item.toJSON();
        const today = new Date();
        const expiry = new Date(item.expiry_date);
        const diffTime = expiry - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        json.days_remaining = diffDays;
        json.urgency = diffDays <= 1 ? 'critical' : diffDays <= 3 ? 'warning' : 'normal';
        return json;
    });

    res.json({
        success: true,
        data: enrichedItems,
        meta: {
            total: enrichedItems.length,
            critical: enrichedItems.filter(i => i.urgency === 'critical').length,
            warning: enrichedItems.filter(i => i.urgency === 'warning').length
        }
    });
});

/**
 * Obtenir des suggestions de recettes anti-gaspi basées sur les items expirant bientôt
 * GET /api/v1/households/:householdId/stock/suggestions
 */
const getAntiGaspiSuggestions = catchAsync(async (req, res) => {
    const { householdId } = req.params;
    const { days = 3 } = req.query;

    // Récupérer les items qui expirent bientôt
    const warningDate = new Date();
    warningDate.setDate(warningDate.getDate() + parseInt(days));

    const expiringItems = await StockItem.findAll({
        where: {
            household_id: householdId,
            expiry_date: {
                [Op.and]: [
                    { [Op.lte]: warningDate },
                    { [Op.gte]: new Date() }
                ]
            }
        },
        include: [{
            model: Ingredient,
            as: 'ingredient',
            attributes: ['id', 'name', 'category']
        }]
    });

    if (expiringItems.length === 0) {
        return res.json({
            success: true,
            data: {
                ingredients: [],
                suggestions: [],
                message: "Aucun ingrédient proche de la péremption ! 🎉"
            }
        });
    }

    // Extraire les noms d'ingrédients
    const ingredientNames = expiringItems
        .filter(item => item.ingredient)
        .map(item => item.ingredient.name);

    try {
        // Appeler l'IA pour obtenir des suggestions de recettes
        const suggestions = await openrouterService.suggestAntiGaspiRecipes(ingredientNames);

        res.json({
            success: true,
            data: {
                ingredients: ingredientNames,
                suggestions: suggestions,
                message: `${ingredientNames.length} ingrédient(s) à utiliser rapidement`
            }
        });
    } catch (error) {
        logger.error('Anti-gaspi AI error:', error);
        // Retourner une réponse sans suggestions IA en cas d'erreur
        res.json({
            success: true,
            data: {
                ingredients: ingredientNames,
                suggestions: [],
                message: `${ingredientNames.length} ingrédient(s) à utiliser rapidement`,
                error: "Suggestions IA indisponibles"
            }
        });
    }
});

/**
 * Analyser une photo de frigo via Vision AI pour détecter les ingrédients
 * POST /api/v1/households/:householdId/stock/vision
 */
const analyzeVisionStock = catchAsync(async (req, res) => {
    const { householdId } = req.params;

    if (!req.file) {
        throw ApiError.badRequest('Image requise');
    }

    logger.info(`[Vision AI] Starting fridge analysis for household: ${householdId}`);

    // Analyser l'image avec l'IA
    const analysis = await openrouterService.analyzeFridgePhoto(req.file.path);

    if (analysis.error) {
        return res.json({
            success: true,
            data: analysis,
            message: "Analyse partielle - certains éléments n'ont pas pu être identifiés"
        });
    }

    // Match ingredients with DB (Strict Mode: No auto-creation during analysis)
    const processedItems = [];

    for (const item of analysis.ingredients) {
        let matchFound = false;
        let matchedIngredient = null;

        try {
            // 1. Chercher par code-barres (si disponible dans l'analyse IA, peu probable mais bon)
            // 2. Chercher par nom approximatif
            const ingredients = await Ingredient.findAll({
                where: {
                    name: { [Op.like]: `%${item.name}%` }
                },
                limit: 5 // Récupérer quelques candidats
            });

            if (ingredients.length > 0) {
                // Algorithme simple de "meilleur match" : le plus court ou le premier
                // Idéalement on pourrait utiliser une distance de Levenshtein ici
                matchedIngredient = ingredients[0]; // On prend le premier pour l'instant
                matchFound = true;
            }
        } catch (err) {
            logger.error(`[Vision AI] Error matching ingredient: ${item.name}`, err);
        }

        processedItems.push({
            ...item,
            category: normalizeCategory(item.category),
            match_found: matchFound,
            ingredient_id: matchedIngredient ? matchedIngredient.id : null,
            matched_name: matchedIngredient ? matchedIngredient.name : null,
            nutrition_per_100g: matchedIngredient ? matchedIngredient.nutrition_per_100g : null,
            image_url: matchedIngredient ? matchedIngredient.image_url : null,
            default_unit: matchedIngredient ? matchedIngredient.default_unit : item.unit
        });
    }

    res.json({
        success: true,
        data: {
            analysis: {
                ...analysis,
                ingredients: processedItems
            },
            message: `${analysis.total_items} élément(s) analysé(s)`
        }
    });
});

module.exports = {
    getStock,
    getStockStats,
    addItem,
    updateItem,
    consumeItem,
    deleteItem,
    analyzeStock,
    scanBarcode,
    getProductByBarcode,
    getExpiringItems,
    getAntiGaspiSuggestions,
    analyzeVisionStock,

    /**
     * Ajouter plusieurs articles au stock en une fois
     * POST /api/v1/households/:householdId/stock/bulk-add
     */
    bulkAdd: catchAsync(async (req, res) => {
        const { householdId } = req.params;
        const { items } = req.body;

        if (!items || !Array.isArray(items)) {
            throw ApiError.badRequest('Liste d\'articles invalide');
        }

        const stats = { added: 0, updated: 0, failed: 0 };
        const results = [];

        for (const item of items) {
            try {
                // 1. Résoudre l'ingrédient par ID (obligatoire)
                const ingredient = await Ingredient.findByPk(item.ingredient_id);

                if (!ingredient) {
                    logger.warn(`[BulkAdd] Ingredient not found: ${item.ingredient_id}`);
                    stats.failed++;
                    continue;
                }

                // 2. Ajouter/Mettre à jour le stock
                const existingItem = await StockItem.findOne({
                    where: {
                        household_id: householdId,
                        ingredient_id: ingredient.id,
                        location: item.location || 'pantry'
                    }
                });

                let finalItem;
                if (existingItem) {
                    existingItem.quantity = parseFloat(existingItem.quantity) + (parseFloat(item.quantity) || 1);
                    await existingItem.save();
                    stats.updated++;
                    finalItem = existingItem;
                } else {
                    finalItem = await StockItem.create({
                        id: uuidv4(),
                        household_id: householdId,
                        ingredient_id: ingredient.id,
                        quantity: parseFloat(item.quantity) || 1,
                        unit: item.unit || ingredient.default_unit || 'pièce',
                        location: item.location || 'pantry',
                        added_by: req.userId
                    });
                    stats.added++;
                }
                results.push(finalItem);
            } catch (err) {
                logger.error(`[BulkAdd] Error adding item ${item.name}:`, err);
                stats.failed++;
            }
        }

        res.json({
            success: true,
            message: `${stats.added} ajoutés, ${stats.updated} mis à jour`,
            data: results
        });
    }),

    /**
     * Scanner une liste de courses (photo) pour extraction IA
     * POST /api/v1/households/:householdId/stock/scan-list
     */
    scanList: catchAsync(async (req, res) => {
        if (!req.file) {
            throw ApiError.badRequest('Image requise');
        }

        try {
            const analysis = await openrouterService.analyzeShoppingList(req.file.path);

            // Normaliser les catégories FR → EN
            if (analysis.items && Array.isArray(analysis.items)) {
                analysis.items = analysis.items.map(item => ({
                    ...item,
                    category: normalizeCategory(item.category),
                }));
            }

            // Nettoyer l'image uploadée après analyse (optionnel, selon politique de retadention)
            // fs.unlinkSync(req.file.path);

            res.json({
                success: true,
                data: analysis
            });
        } catch (error) {
            logger.error('AI List Scan Error:', error);
            throw ApiError.internal('Echec de l\'analyse de la liste');
        }
    })
};


