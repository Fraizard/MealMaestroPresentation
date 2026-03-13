/**
 * Service Dashboard - Données pour la page d'accueil
 */

import api from './api';

export interface TodayMeal {
    id: string;
    meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
    recipe: {
        id: string;
        title: string;
        image_url?: string;
        prep_time_min: number;
        cook_time_min: number;
    };
}

export interface StockAlert {
    id: string;
    ingredient_name: string;
    quantity: number;
    unit: string;
    expiry_date: string;
    days_until_expiry: number;
    location: string;
}

export interface DashboardStats {
    recipes_count: number;
    favorites_count: number;
    planned_meals_week: number;
    stock_items_count: number;
}

export interface DashboardData {
    today_meals: TodayMeal[];
    stock_alerts: StockAlert[];
    stats: DashboardStats;
}

export interface NutritionData {
    today: {
        calories: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        fiber_g: number;
        meals_count: number;
    };
    week_average: {
        calories: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        fiber_g: number;
    };
    week_total: {
        calories: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        fiber_g: number;
    };
    daily_breakdown: Record<string, {
        calories: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        fiber_g: number;
    }>;
    targets: {
        calories: number;
        protein_g: number | null;
        carbs_g: number | null;
        fat_g: number | null;
        fiber_g: number | null;
    } | null;
}

export const dashboardService = {
    /**
     * Récupérer les données du dashboard pour un foyer
     */
    getDashboard: async (householdId: string): Promise<{ data: DashboardData }> => {
        const response = await api.get(`/households/${householdId}/dashboard`);
        return response.data;
    },

    /**
     * Récupérer les données nutritionnelles
     */
    getNutrition: async (householdId: string): Promise<{ data: NutritionData }> => {
        const response = await api.get(`/households/${householdId}/dashboard/nutrition`);
        return response.data;
    },

    /**
     * Récupérer les repas planifiés aujourd'hui
     */
    getTodayMeals: async (householdId: string): Promise<{ data: TodayMeal[] }> => {
        const today = new Date().toISOString().split('T')[0];
        const response = await api.get(`/households/${householdId}/planning/day/${today}`);
        return response.data;
    },

    /**
     * Récupérer les alertes de stock (péremption proche)
     */
    getStockAlerts: async (householdId: string): Promise<{ data: StockAlert[] }> => {
        const response = await api.get(`/households/${householdId}/stock/alerts`);
        return response.data;
    }
};
