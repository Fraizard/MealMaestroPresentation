import { create } from 'zustand';
import { Platform } from 'react-native';
import { storage } from '../utils/storage';
import { User } from '../types';
import { STORAGE_KEYS } from '../constants';
import api from '../services/api';
import { useHouseholdStore } from './householdStore';
import { logger } from '../utils/logger';
import { setImageAuthToken } from '../utils/images';

interface AuthState {
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;

    // Actions
    initialize: () => Promise<void>;
    loginWithGoogle: (idToken: string) => Promise<void>;
    logout: () => Promise<void>;
    updateUser: (user: Partial<User>) => void;

    // Mode développement
    devLogin: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
    user: null,
    isAuthenticated: false,
    isLoading: true,

    initialize: async () => {
        try {
            const token = await storage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
            const userStr = await storage.getItem(STORAGE_KEYS.USER);

            if (token && userStr) {
                const user = JSON.parse(userStr);

                // Vérifier si le token est valide
                try {
                    const response = await api.get('/auth/verify');
                    if (response.data.data?.valid) {
                        setImageAuthToken(token);
                        set({ user, isAuthenticated: true, isLoading: false });
                        // Charger les households automatiquement après validation du token
                        useHouseholdStore.getState().loadHouseholds();
                        return;
                    }
                } catch (error) {
                    // Token invalide, nettoyer
                    await storage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
                    await storage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
                    await storage.removeItem(STORAGE_KEYS.USER);
                }
            }

            setImageAuthToken(null);
            set({ user: null, isAuthenticated: false, isLoading: false });
        } catch (error) {
            setImageAuthToken(null);
            set({ user: null, isAuthenticated: false, isLoading: false });
        }
    },

    loginWithGoogle: async (idToken: string) => {
        try {
            set({ isLoading: true });

            const response = await api.post('/auth/google', { idToken });
            const { user, accessToken, refreshToken } = response.data.data;

            // Sauvegarder les tokens
            await storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
            await storage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
            await storage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));

            setImageAuthToken(accessToken);
            set({ user, isAuthenticated: true, isLoading: false });
            // Charger les households automatiquement après login Google
            useHouseholdStore.getState().loadHouseholds();
        } catch (error) {
            set({ isLoading: false });
            throw error;
        }
    },

    logout: async () => {
        try {
            const refreshToken = await storage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
            await api.post('/auth/logout', { refreshToken });
        } catch (error) {
            // Ignorer les erreurs de logout
        }

        // Déconnecter Google Sign-In sur mobile pour permettre le changement de compte
        if (Platform.OS !== 'web') {
            try {
                const { GoogleSignin } = require('@react-native-google-signin/google-signin');
                await GoogleSignin.signOut();
            } catch (error) {
                logger.warn('[AuthStore] Google signOut error (non-bloquant):', error);
            }
        }

        // Nettoyer le stockage local
        await storage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
        await storage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
        await storage.removeItem(STORAGE_KEYS.USER);

        setImageAuthToken(null);
        set({ user: null, isAuthenticated: false });
    },

    updateUser: (userData: Partial<User>) => {
        const currentUser = get().user;
        if (currentUser) {
            const updatedUser = { ...currentUser, ...userData };
            set({ user: updatedUser });
            storage.setItem(STORAGE_KEYS.USER, JSON.stringify(updatedUser));
        }
    },

    // Mode développement - connexion via API dev-login
    devLogin: async () => {
        if (!__DEV__) {
            throw new Error('Dev login is only available in development mode');
        }

        try {
            set({ isLoading: true });

            // Appeler la vraie route dev-login du backend
            const response = await api.post('/auth/dev-login');
            const { user, accessToken, refreshToken } = response.data.data;

            // Sauvegarder les vrais tokens
            await storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
            await storage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
            await storage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));

            setImageAuthToken(accessToken);
            set({ user, isAuthenticated: true, isLoading: false });
            // Charger les households automatiquement après dev login
            useHouseholdStore.getState().loadHouseholds();
        } catch (error) {
            logger.error('[AuthStore] Dev login error:', error);
            set({ isLoading: false });
            throw error;
        }
    }
}));
