/**
 * Service OpenFoodFacts - Récupérer des informations produit par code-barres
 */

import axios from 'axios';
import { logger } from '../utils/logger';

export interface ProductInfo {
    barcode: string;
    name: string;
    brand?: string;
    category?: string;
    image_url?: string;
    quantity?: string;
    unit?: string;
    nutrition?: {
        energy_kcal?: number;
        proteins?: number;
        carbohydrates?: number;
        fat?: number;
        fiber?: number;
        salt?: number;
    };
}

const OFF_API = 'https://world.openfoodfacts.org/api/v0';

export const openFoodFactsService = {
    /**
     * Rechercher un produit par code-barres
     */
    getByBarcode: async (barcode: string): Promise<ProductInfo | null> => {
        try {
            const response = await axios.get(`${OFF_API}/product/${barcode}.json`);

            if (response.data.status !== 1) {
                return null;
            }

            const product = response.data.product;

            return {
                barcode,
                name: product.product_name || product.product_name_fr || 'Produit inconnu',
                brand: product.brands,
                category: product.categories_tags?.[0]?.replace('en:', '') || product.categories,
                image_url: product.image_front_small_url || product.image_url,
                quantity: product.quantity,
                unit: product.serving_quantity_unit,
                nutrition: {
                    energy_kcal: product.nutriments?.['energy-kcal_100g'],
                    proteins: product.nutriments?.proteins_100g,
                    carbohydrates: product.nutriments?.carbohydrates_100g,
                    fat: product.nutriments?.fat_100g,
                    fiber: product.nutriments?.fiber_100g,
                    salt: product.nutriments?.salt_100g
                }
            };
        } catch (error) {
            logger.info('OpenFoodFacts error:', error);
            return null;
        }
    }
};
