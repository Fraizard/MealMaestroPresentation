import api from './api';
import { Ingredient, ApiResponse } from '../types';

export const ingredientService = {
    /**
     * Récupérer tous les ingrédients
     */
    getAll: async (params?: { category?: string; limit?: number; offset?: number }) => {
        const response = await api.get<ApiResponse<Ingredient[]>>('/ingredients', { params });
        return response.data;
    },

    /**
     * Rechercher des ingrédients
     */
    search: async (query: string, limit = 20) => {
        const response = await api.get<ApiResponse<Ingredient[]>>('/ingredients/search', {
            params: { q: query, limit }
        });
        return response.data;
    },

    /**
     * Récupérer les catégories
     */
    getCategories: async () => {
        const response = await api.get<ApiResponse<{ id: string; name: string; icon: string }[]>>(
            '/ingredients/categories'
        );
        return response.data;
    },

    /**
     * Récupérer un ingrédient par ID
     */
    getById: async (id: string) => {
        const response = await api.get<ApiResponse<Ingredient>>(`/ingredients/${id}`);
        return response.data;
    },

    /**
     * Récupérer un ingrédient par code-barres
     */
    getByBarcode: async (barcode: string) => {
        const response = await api.get<ApiResponse<Ingredient>>(`/ingredients/barcode/${barcode}`);
        return response.data;
    },

    /**
     * Créer un ingrédient
     */
    create: async (data: Partial<Ingredient>) => {
        const response = await api.post<ApiResponse<Ingredient>>('/ingredients', data);
        return response.data;
    },

    /**
     * Mettre à jour un ingrédient
     */
    update: async (id: string, data: Partial<Ingredient>) => {
        const response = await api.put<ApiResponse<Ingredient>>(`/ingredients/${id}`, data);
        return response.data;
    },

    /**
     * Supprimer un ingrédient
     */
    delete: async (id: string) => {
        const response = await api.delete(`/ingredients/${id}`);
        return response.data;
    }
};
