/**
 * Service Stock - Appels API gestion du stock alimentaire
 */

import api from './api';

export interface StockItem {
    id: string;
    household_id: string;
    ingredient_id: string;
    quantity: number;
    unit: string;
    expiry_date?: string;
    location: 'fridge' | 'freezer' | 'pantry' | 'other';
    added_by?: string;
    is_expired?: boolean;
    expires_soon?: boolean;
    ingredient?: {
        id: string;
        name: string;
        category: string;
        default_unit: string;
        image_url?: string;
        nutrition_per_100g?: {
            calories: number;
            protein_g: number;
            carbs_g: number;
            fat_g: number;
            fiber_g?: number;
        };
    };
}

export interface StockStats {
    total: number;
    by_location: {
        fridge: number;
        freezer: number;
        pantry: number;
        other: number;
    };
    expired: number;
    expires_soon: number;
}

export const stockService = {
    /**
     * Récupérer tout le stock d'un foyer
     */
    getStock: async (householdId: string, location?: string) => {
        const params = location ? `?location=${location}` : '';
        const response = await api.get(`/households/${householdId}/stock${params}`);
        return response.data;
    },

    /**
     * Récupérer les articles qui expirent bientôt
     */
    getExpiring: async (householdId: string) => {
        const response = await api.get(`/households/${householdId}/stock?expiring=true`);
        return response.data;
    },

    /**
     * Récupérer les statistiques du stock
     */
    getStats: async (householdId: string) => {
        const response = await api.get(`/households/${householdId}/stock/stats`);
        return response.data;
    },

    /**
     * Ajouter un article au stock
     */
    addItem: async (householdId: string, data: {
        ingredient_id?: string;
        custom_name?: string;
        quantity?: number;
        unit?: string;
        expiry_date?: string;
        location?: 'fridge' | 'freezer' | 'pantry' | 'other';
    }) => {
        const response = await api.post(`/households/${householdId}/stock`, data);
        return response.data;
    },

    /**
     * Mettre à jour un article
     */
    updateItem: async (householdId: string, itemId: string, data: {
        quantity?: number;
        unit?: string;
        expiry_date?: string;
        location?: 'fridge' | 'freezer' | 'pantry' | 'other';
    }) => {
        const response = await api.patch(`/households/${householdId}/stock/${itemId}`, data);
        return response.data;
    },

    /**
     * Consommer/réduire la quantité
     */
    consumeItem: async (householdId: string, itemId: string, quantity: number = 1) => {
        const response = await api.post(`/households/${householdId}/stock/${itemId}/consume`, { quantity });
        return response.data;
    },

    /**
     * Supprimer un article
     */
    deleteItem: async (householdId: string, itemId: string) => {
        const response = await api.delete(`/households/${householdId}/stock/${itemId}`);
        return response.data;
    },

    /**
     * Analyser une photo de stock/frigo avec l'IA
     */
    analyzeStock: async (householdId: string, imageUri: string) => {
        const formData = new FormData();
        const filename = imageUri.split('/').pop() || 'stock_photo.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : 'image/jpeg';

        formData.append('image', {
            uri: imageUri,
            type,
            name: filename
        } as any);

        const response = await api.post(
            `/households/${householdId}/stock/analyze`,
            formData,
            { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        return response.data;
    },

    /**
     * Scanner un code-barres et ajouter au stock via Open Food Facts
     */
    scanBarcode: async (householdId: string, barcode: string, data?: {
        quantity?: number;
        location?: 'fridge' | 'freezer' | 'pantry' | 'other';
        expiry_date?: string;
        ingredient_id?: string;
    }) => {
        const response = await api.post(`/households/${householdId}/stock/scan`, {
            barcode,
            ...data
        });
        return response.data;
    },

    /**
     * Récupérer les infos d'un produit via code-barres (sans ajouter au stock)
     */
    getProductByBarcode: async (householdId: string, barcode: string) => {
        const response = await api.get(`/households/${householdId}/stock/product/${barcode}`);
        return response.data;
    },

    /**
     * Récupérer les articles qui expirent bientôt
     */
    getExpiringItems: async (householdId: string, days: number = 3) => {
        const response = await api.get(`/households/${householdId}/stock/expiring?days=${days}`);
        return response.data;
    },

    /**
     * Obtenir des suggestions de recettes anti-gaspi basées sur les items expirant
     */
    getAntiGaspiSuggestions: async (householdId: string, days: number = 3) => {
        const response = await api.get(`/households/${householdId}/stock/suggestions?days=${days}`);
        return response.data;
    },

    /**
     * Analyser une photo de frigo via Vision AI
     */
    analyzeVision: async (householdId: string, imageUri: string) => {
        const formData = new FormData();
        formData.append('image', {
            uri: imageUri,
            type: 'image/jpeg',
            name: 'fridge-photo.jpg'
        } as any);

        const response = await api.post(
            `/households/${householdId}/stock/vision`,
            formData,
            { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        return response.data;
    },

    /**
     * Scanner une liste de courses via IA
     */
    scanShoppingList: async (householdId: string, imageUri: string) => {
        const formData = new FormData();
        // Gestion du nom de fichier et type
        const filename = imageUri.split('/').pop() || 'list-photo.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : 'image/jpeg';

        formData.append('image', {
            uri: imageUri,
            type,
            name: filename
        } as any);

        const response = await api.post(
            `/households/${householdId}/stock/scan-list`,
            formData,
            { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        return response.data;
    },

    /**
     * Ajouter plusieurs articles au stock en une fois
     */
    bulkAdd: async (householdId: string, items: { ingredient_id: string; name?: string; quantity: number; unit: string; location?: string }[]) => {
        const response = await api.post(`/households/${householdId}/stock/bulk-add`, { items });
        return response.data;
    }
};



