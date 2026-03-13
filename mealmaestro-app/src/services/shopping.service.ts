/**
 * Service Shopping - Appels API liste de courses
 */

import api from './api';

export interface ShoppingList {
    id: string;
    household_id: string;
    name: string;
    status: 'draft' | 'active' | 'completed';
    planned_date?: string;
    week_reference?: string;
    plan_id?: string;
    total_estimated: number;
    total_actual: number;
    created_at: string;
    updated_at?: string;
    item_count?: number;
    checked_count?: number;
    items?: ShoppingItem[];
    creator?: {
        id: string;
        name: string;
        avatar_url?: string;
    };
}

export interface ShoppingItem {
    id: string;
    list_id: string;
    ingredient_id: string;
    custom_name?: string; // legacy only — no longer created
    quantity: number;
    unit?: string;
    is_checked: boolean;
    checked_at?: string;
    notes?: string;
    estimated_price?: number;
    actual_price?: number;
    ingredient?: {
        id: string;
        name: string;
        category: string;
        default_unit: string;
        nutrition_per_100g?: {
            calories: number;
            protein_g: number;
            carbs_g: number;
            fat_g: number;
            fiber_g?: number;
        };
    };
}

export interface BudgetSummary {
    weeks: {
        id: string;
        name: string;
        total_estimated: number;
        total_actual: number;
        week_reference: string;
        created_at: string;
    }[];
    weekly_budget: number | null;
    month_total: number;
    trend: 'up' | 'down' | 'stable' | null;
}

export const shoppingService = {
    /**
     * Récupérer toutes les listes d'un foyer
     */
    getLists: async (householdId: string) => {
        const response = await api.get(`/households/${householdId}/shopping`);
        return response.data;
    },

    /**
     * Récupérer la liste active (ou en créer une)
     */
    getActiveList: async (householdId: string) => {
        const response = await api.get(`/households/${householdId}/shopping/active`);
        return response.data;
    },

    /**
     * Récupérer une liste par ID
     */
    getListById: async (householdId: string, listId: string) => {
        const response = await api.get(`/households/${householdId}/shopping/${listId}`);
        return response.data;
    },

    /**
     * Créer une nouvelle liste
     */
    createList: async (householdId: string, data: { name?: string; planned_date?: string; week_reference?: string; status?: string }) => {
        const response = await api.post(`/households/${householdId}/shopping`, data);
        return response.data;
    },

    /**
     * Supprimer une liste
     */
    deleteList: async (householdId: string, listId: string) => {
        const response = await api.delete(`/households/${householdId}/shopping/${listId}`);
        return response.data;
    },

    /**
     * Ajouter un article à une liste
     */
    addItem: async (householdId: string, listId: string, data: {
        ingredient_id: string;
        quantity?: number;
        unit?: string;
        notes?: string;
    }) => {
        const response = await api.post(`/households/${householdId}/shopping/${listId}/items`, data);
        return response.data;
    },

    /**
     * Mettre à jour un article (toggle checked, quantité, etc.)
     */
    updateItem: async (householdId: string, listId: string, itemId: string, data: {
        is_checked?: boolean;
        quantity?: number;
        notes?: string;
        actual_price?: number;
    }) => {
        const response = await api.patch(`/households/${householdId}/shopping/${listId}/items/${itemId}`, data);
        return response.data;
    },

    /**
     * Supprimer un article
     */
    deleteItem: async (householdId: string, listId: string, itemId: string) => {
        const response = await api.delete(`/households/${householdId}/shopping/${listId}/items/${itemId}`);
        return response.data;
    },

    /**
     * Supprimer tous les articles cochés
     */
    clearChecked: async (householdId: string, listId: string) => {
        const response = await api.delete(`/households/${householdId}/shopping/${listId}/items/checked`);
        return response.data;
    },

    /**
     * Compléter/archiver une liste
     */
    completeList: async (householdId: string, listId: string) => {
        const response = await api.post(`/households/${householdId}/shopping/${listId}/complete`);
        return response.data;
    },

    /**
     * Générer la liste depuis le planning
     */
    generateFromPlanning: async (householdId: string, listId: string, data: {
        start_date: string;
        end_date: string;
        deduct_stock?: boolean;
    }) => {
        const response = await api.post(`/households/${householdId}/shopping/${listId}/generate`, data);
        return response.data;
    },

    /**
     * Récupérer le résumé budget (4 dernières semaines)
     */
    getBudgetSummary: async (householdId: string) => {
        const response = await api.get(`/households/${householdId}/shopping/budget-summary`);
        return response.data;
    }
};
