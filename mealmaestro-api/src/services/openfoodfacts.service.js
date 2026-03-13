/**
 * Service Open Food Facts
 * API gratuite pour récupérer info produits via code-barres
 * https://world.openfoodfacts.org/
 */

const axios = require('axios');
const logger = require('../utils/logger');

const OPENFOODFACTS_API = 'https://world.openfoodfacts.org/api/v2/product';

const openFoodFactsService = {
    /**
     * Récupérer les informations d'un produit par son code-barres
     * @param {string} barcode - Code EAN/UPC du produit
     * @returns {Object|null} Informations du produit ou null si non trouvé
     */
    getProductByBarcode: async (barcode) => {
        try {
            const response = await axios.get(`${OPENFOODFACTS_API}/${barcode}.json`, {
                headers: {
                    'User-Agent': 'MealMaestro/1.0 (contact@mealmaestro.app)'
                },
                timeout: 10000
            });

            if (response.data.status !== 1 || !response.data.product) {
                return null;
            }

            const product = response.data.product;

            // Extraire les informations pertinentes
            return {
                barcode: product.code || barcode,
                name: product.product_name_fr || product.product_name || 'Produit inconnu',
                brand: product.brands || null,
                image_url: product.image_url || product.image_front_url || null,
                quantity_text: product.quantity || null,
                categories: product.categories_tags || [],

                // Données nutritionnelles (pour 100g)
                nutrition: product.nutriments ? {
                    calories: product.nutriments['energy-kcal_100g'] || null,
                    proteins: product.nutriments.proteins_100g || null,
                    carbohydrates: product.nutriments.carbohydrates_100g || null,
                    fat: product.nutriments.fat_100g || null,
                    fiber: product.nutriments.fiber_100g || null,
                    salt: product.nutriments.salt_100g || null,
                    sugars: product.nutriments.sugars_100g || null,
                    saturated_fat: product.nutriments['saturated-fat_100g'] || null
                } : null,

                // Catégorie simplifiée pour mapping avec nos catégories
                category_hint: openFoodFactsService.mapCategory(product.categories_tags || []),

                // Infos additionnelles
                nutriscore: product.nutriscore_grade || null,
                ecoscore: product.ecoscore_grade || null,
                nova_group: product.nova_group || null,
                allergens: product.allergens_tags || [],
                ingredients_text: product.ingredients_text_fr || product.ingredients_text || null
            };
        } catch (error) {
            logger.error('Open Food Facts API error:', error.message);
            return null;
        }
    },

    /**
     * Mapper les catégories Open Food Facts vers nos catégories internes
     */
    mapCategory: (categories) => {
        const categoryMap = {
            'en:meats': 'meat',
            'en:beef': 'meat',
            'en:pork': 'meat',
            'en:poultry': 'meat',
            'en:fishes': 'fish',
            'en:seafood': 'fish',
            'en:dairies': 'dairy',
            'en:cheeses': 'dairy',
            'en:milks': 'dairy',
            'en:yogurts': 'dairy',
            'en:eggs': 'dairy',
            'en:vegetables': 'vegetable',
            'en:fruits': 'fruit',
            'en:cereals': 'grain',
            'en:breads': 'grain',
            'en:pastas': 'grain',
            'en:rice': 'grain',
            'en:spices': 'spice',
            'en:condiments': 'condiment',
            'en:sauces': 'condiment',
            'en:oils': 'condiment',
            'en:beverages': 'beverage',
            'en:waters': 'beverage',
            'en:juices': 'beverage'
        };

        for (const cat of categories) {
            if (categoryMap[cat]) {
                return categoryMap[cat];
            }
        }
        return 'other';
    },

    /**
     * Rechercher des produits par nom (utile pour suggestions)
     * @param {string} query - Terme de recherche
     * @param {number} limit - Nombre max de résultats
     */
    searchProducts: async (query, limit = 10) => {
        try {
            const response = await axios.get(`https://world.openfoodfacts.org/cgi/search.pl`, {
                params: {
                    search_terms: query,
                    search_simple: 1,
                    action: 'process',
                    json: 1,
                    page_size: limit,
                    lc: 'fr'
                },
                headers: {
                    'User-Agent': 'MealMaestro/1.0'
                },
                timeout: 10000
            });

            if (!response.data.products) {
                return [];
            }

            return response.data.products.map(p => ({
                barcode: p.code,
                name: p.product_name_fr || p.product_name,
                brand: p.brands,
                image_url: p.image_front_small_url || p.image_url
            }));
        } catch (error) {
            logger.error('Open Food Facts search error:', error.message);
            return [];
        }
    }
};

module.exports = openFoodFactsService;
