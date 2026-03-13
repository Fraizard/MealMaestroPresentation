import { create } from 'zustand';
import api from '../services/api';
import { logger } from '../utils/logger';

interface UserProfile {
    id: string;
    user_id: string;
    activity_level: string | null;
    weight_kg: number | null;
    height_cm: number | null;
    birth_date: string | null;
    goal: string | null;
    dietary_restrictions: string[];
    allergies: string[];
    daily_calories_target: number | null;
}

interface UserStats {
    recipesCount: number;
    favoritesCount: number;
    householdsCount: number;
}

interface UserState {
    profile: UserProfile | null;
    stats: UserStats;
    loading: boolean;
    error: string | null;

    // Actions
    loadProfile: () => Promise<void>;
    updateProfile: (data: Partial<UserProfile>) => Promise<void>;
    loadStats: () => Promise<void>;
    reset: () => void;
}

export const useUserStore = create<UserState>((set) => ({
    profile: null,
    stats: {
        recipesCount: 0,
        favoritesCount: 0,
        householdsCount: 0
    },
    loading: false,
    error: null,

    loadProfile: async () => {
        try {
            set({ loading: true, error: null });
            const response = await api.get('/users/me/profile');
            set({ profile: response.data.data, loading: false });
        } catch (error: any) {
            logger.error('[UserStore] Error loading profile:', error);
            set({ loading: false, error: error.message });
        }
    },

    updateProfile: async (data: Partial<UserProfile>) => {
        try {
            set({ loading: true, error: null });
            const response = await api.put('/users/me/profile', data);
            set({ profile: response.data.data, loading: false });
        } catch (error: any) {
            logger.error('[UserStore] Error updating profile:', error);
            set({ loading: false, error: error.message });
            throw error;
        }
    },

    loadStats: async () => {
        try {
            // Charger les stats en parallèle avec les bonnes routes
            const [recipesRes, favoritesRes, householdsRes] = await Promise.all([
                api.get('/recipes'),
                api.get('/recipes/favorites/list'),
                api.get('/households')
            ]);

            set({
                stats: {
                    recipesCount: recipesRes.data.data?.length || 0,
                    favoritesCount: favoritesRes.data.data?.length || 0,
                    householdsCount: householdsRes.data.data?.length || 0
                }
            });
        } catch (error: any) {
            logger.error('[UserStore] Error loading stats:', error);
        }
    },

    reset: () => {
        set({
            profile: null,
            stats: { recipesCount: 0, favoritesCount: 0, householdsCount: 0 },
            loading: false,
            error: null
        });
    }
}));
