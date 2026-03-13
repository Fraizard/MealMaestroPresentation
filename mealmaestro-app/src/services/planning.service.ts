import api from './api';
import { ApiResponse } from '../types';

export interface MealPlan {
    id: string;
    household_id: string;
    name: string;
    start_date: string;
    end_date: string;
    created_at: string;
}

export interface PlanItem {
    id: string;
    plan_id: string;
    recipe_id: string;
    date: string;
    meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
    servings: number;
    recipe?: any;
    status?: 'planned' | 'consumed';
    consumed_at?: string;
}

export interface WeekMeal {
    date: string;
    meals: PlanItem[];
}

export interface DayMeals {
    date: string;
    dayName: string;
    meals: {
        breakfast?: PlanItem;
        lunch?: PlanItem;
        dinner?: PlanItem;
        snack?: PlanItem;
    };
}

export interface WeekData {
    weekStart: string;
    weekEnd: string;
    days: DayMeals[];
}

export const planningService = {
    /**
     * Récupérer les plans d'un foyer
     */
    getPlans: async (householdId: string) => {
        const response = await api.get<ApiResponse<MealPlan[]>>(`/households/${householdId}/plans`);
        return response.data;
    },

    /**
     * Vider le planning actif (semaine courante)
     */
    clearPlanning: async () => {
        const response = await api.delete('/planning/current');
        return response.data;
    },

    /**
     * Récupérer les repas de la semaine (Foyer)
     */
    getWeekMeals: async (householdId: string, date?: string) => {
        const params = date ? { date } : {};
        const response = await api.get<ApiResponse<WeekData>>(`/households/${householdId}/plans/week`, { params });
        return response.data;
    },

    /**
     * Récupérer les repas de la semaine (Personnel)
     */
    getPersonalWeekMeals: async (date?: string) => {
        const params = date ? { date } : {};
        const response = await api.get<ApiResponse<WeekData>>(`/plans/personal/week`, { params });
        return response.data;
    },

    /**
     * Créer un plan
     */
    createPlan: async (householdId: string, data: { name: string; start_date: string; end_date: string }) => {
        const response = await api.post<ApiResponse<MealPlan>>(`/households/${householdId}/plans`, data);
        return response.data;
    },

    /**
     * Récupérer un plan par ID
     */
    getPlanById: async (householdId: string, planId: string) => {
        const response = await api.get<ApiResponse<MealPlan>>(`/households/${householdId}/plans/${planId}`);
        return response.data;
    },

    /**
     * Supprimer un plan
     */
    deletePlan: async (householdId: string, planId: string) => {
        const response = await api.delete<ApiResponse<void>>(`/households/${householdId}/plans/${planId}`);
        return response.data;
    },

    /**
     * Ajouter un repas au plan (Foyer)
     */
    addPlanItem: async (householdId: string, planId: string, data: {
        recipe_id: string;
        date: string;
        meal_type: string;
        servings?: number;
    }) => {
        const payload = {
            ...data,
            planned_date: data.date,
            // portions_per_member removed to let backend handle default (or send null if needed)
            // portions_per_member: {}
        };
        const response = await api.post<ApiResponse<PlanItem>>(`/households/${householdId}/plans/${planId}/items`, payload);
        return response.data;
    },

    /**
     * Ajouter un repas au plan (Personnel)
     */
    addPersonalPlanItem: async (data: {
        recipe_id: string;
        planned_date: string; // backend attend planned_date
        meal_type: string;
        servings?: number;
        portions_per_member?: any;
    }) => {
        const response = await api.post<ApiResponse<PlanItem>>(`/plans/personal/items`, data);
        return response.data;
    },

    /**
     * Supprimer un repas du plan (Personnel)
     */
    deletePersonalPlanItem: async (itemId: string) => {
        const response = await api.delete<ApiResponse<void>>(`/plans/personal/items/${itemId}`);
        return response.data;
    },

    /**
     * Mettre à jour un repas
     */
    updatePlanItem: async (householdId: string, planId: string, itemId: string, data: Partial<PlanItem>) => {
        const response = await api.put<ApiResponse<PlanItem>>(`/households/${householdId}/plans/${planId}/items/${itemId}`, data);
        return response.data;
    },

    /**
     * Supprimer un repas
     */
    deletePlanItem: async (householdId: string, planId: string, itemId: string) => {
        const response = await api.delete<ApiResponse<void>>(`/households/${householdId}/plans/${planId}/items/${itemId}`);
        return response.data;
    },

    // ================== AI PLANNING ==================

    /**
     * Générer un planning hebdomadaire via IA
     */
    generateAIPlanning: async (options: {
        customInstructions?: string;
        useStock?: boolean;
        canCreateNew?: boolean;
        startDate?: string;
        daysToGenerate?: number;
    } = {}) => {
        // Timeout élevé : le backend peut faire 2 tentatives IA × ~120s = ~250s max
        const response = await api.post<ApiResponse<any>>('/planning/generate-week', options, {
            timeout: 300000, // 5 minutes
        });
        return response.data;
    },

    /**
     * Régénérer un jour spécifique du planning
     */
    regenerateDay: async (dayNumber: number, currentPlanning: any, customInstructions?: string) => {
        const response = await api.post<ApiResponse<any>>('/planning/regenerate-day', {
            dayNumber,
            currentPlanning,
            customInstructions
        });
        return response.data;
    },

    /**
     * Appliquer le planning généré (sauvegarder en base)
     */
    applyGeneratedPlanning: async (planning: any, startDate?: string) => {
        const response = await api.post<ApiResponse<{ count: number }>>('/planning/apply-generated', {
            planning,
            startDate
        });
        return response.data;
    },

    /**
     * Marquer un repas comme consommé (décrémente le stock automatiquement)
     */
    consumeMeal: async (mealId: string, servings?: number) => {
        const response = await api.post<ApiResponse<{
            meal_id: string;
            recipe_name: string;
            stock_updates: Array<{
                ingredient: string;
                deducted: number;
                remaining: number;
                unit: string;
                removed?: boolean;
            }>;
        }>>(`/planning/${mealId}/consume`, { servings });
        return response.data;
    },

    /**
     * Annuler la consommation d'un repas (restaure le stock)
     */
    unconsumeMeal: async (mealId: string) => {
        const response = await api.post<ApiResponse<{
            meal_id: string;
            recipe_name: string;
            stock_updates: Array<{
                ingredient: string;
                restored: number;
                new_quantity: number;
                unit: string;
                recreated?: boolean;
            }>;
        }>>(`/planning/${mealId}/unconsume`);
        return response.data;
    },

    /**
     * Modifier un repas consommé (changer recette réelle, ajouter notes)
     */
    editConsumedMeal: async (mealId: string, data: { actual_recipe_id?: string; notes?: string }) => {
        const response = await api.patch<ApiResponse<PlanItem>>(`/planning/${mealId}/edit-consumed`, data);
        return response.data;
    },

    /**
     * Cloner un repas consommé comme restes pour le lendemain
     */
    cloneAsLeftovers: async (householdId: string, planId: string, itemId: string, options?: {
        force?: boolean;
        targetMealType?: string;
    }) => {
        const response = await api.post<ApiResponse<any>>(
            `/households/${householdId}/plans/${planId}/items/${itemId}/leftovers`,
            options || {}
        );
        return response.data;
    }
};

export default planningService;

