import api from './api';
import { Recipe, RecipeIngredient, RecipeStep, ApiResponse } from '../types';

export interface CreateRecipeData {
    title: string;
    description?: string;
    image_url?: string;
    video_url?: string;
    category?: string;
    cuisine_type?: string;
    difficulty?: 'easy' | 'medium' | 'hard';
    prep_time_min?: number;
    cook_time_min?: number;
    servings?: number;
    is_public?: boolean;
    ingredients?: Array<{
        ingredient_id: string;
        quantity: number;
        unit: string;
        is_optional?: boolean;
        notes?: string;
    }>;
    steps?: Array<{
        instruction: string;
        image_url?: string;
        duration_min?: number;
    }>;
}

export const recipeService = {
    /**
     * Récupérer mes recettes
     */
    getMyRecipes: async (params?: { category?: string; search?: string; limit?: number; offset?: number }) => {
        const response = await api.get<ApiResponse<Recipe[]>>('/recipes', { params });
        return response.data;
    },

    /**
     * Récupérer une recette par ID
     */
    getById: async (id: string) => {
        const response = await api.get<ApiResponse<Recipe>>(`/recipes/${id}`);
        return response.data;
    },

    /**
     * Créer une recette
     */
    create: async (data: CreateRecipeData) => {
        const response = await api.post<ApiResponse<Recipe>>('/recipes', data);
        return response.data;
    },

    /**
     * Mettre à jour une recette
     */
    update: async (id: string, data: Partial<CreateRecipeData>) => {
        const response = await api.put<ApiResponse<Recipe>>(`/recipes/${id}`, data);
        return response.data;
    },

    /**
     * Supprimer une recette
     */
    delete: async (id: string) => {
        const response = await api.delete(`/recipes/${id}`);
        return response.data;
    },

    /**
     * Ajouter aux favoris
     */
    addToFavorites: async (id: string) => {
        const response = await api.post(`/recipes/${id}/favorite`);
        return response.data;
    },

    /**
     * Retirer des favoris
     */
    removeFromFavorites: async (id: string) => {
        const response = await api.delete(`/recipes/${id}/favorite`);
        return response.data;
    },

    /**
     * Récupérer les favoris
     */
    getFavorites: async () => {
        const response = await api.get<ApiResponse<Recipe[]>>('/recipes/favorites/list');
        return response.data;
    },

    /**
     * Partager une recette au foyer
     */
    shareToHousehold: async (recipeId: string, householdId: string) => {
        const response = await api.post(`/recipes/${recipeId}/share`, { household_id: householdId });
        return response.data;
    },

    /**
     * Récupérer les recettes publiques
     */
    getPublic: async (params?: { category?: string; search?: string; limit?: number; offset?: number }) => {
        const response = await api.get<ApiResponse<Recipe[]>>('/recipes/public', { params });
        return response.data;
    },

    /**
     * Import depuis image (IA)
     */
    importFromImage: async (imageUri: string) => {
        const formData = new FormData();

        // Detect platform and build FormData accordingly
        if (typeof window !== 'undefined' && imageUri.startsWith('blob:')) {
            // Web: fetch blob and append
            const response = await fetch(imageUri);
            const blob = await response.blob();
            formData.append('image', blob, 'recipe.jpg');
        } else if (imageUri.startsWith('data:')) {
            // Base64 data URL: convert to blob
            const response = await fetch(imageUri);
            const blob = await response.blob();
            formData.append('image', blob, 'recipe.jpg');
        } else {
            // React Native: use object syntax
            const filename = imageUri.split('/').pop() || 'recipe.jpg';
            const match = /\.(\w+)$/.exec(filename);
            const ext = match ? match[1].toLowerCase() : 'jpeg';
            const type = `image/${ext === 'jpg' ? 'jpeg' : ext}`;

            formData.append('image', {
                uri: imageUri,
                type,
                name: filename
            } as any);
        }

        const response = await api.post('/recipes/import/image', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        return response.data;
    },

    /**
     * Génère une recette à partir d'une description textuelle (IA)
     */
    generateFromText: async (description: string) => {
        const response = await api.post('/recipes/generate/text', { description });
        return response.data;
    },

    /**
     * Copier une recette (depuis une invitation reçue)
     */
    copyRecipe: async (id: string) => {
        const response = await api.post(`/recipes/${id}/copy`);
        return response.data;
    }
};
