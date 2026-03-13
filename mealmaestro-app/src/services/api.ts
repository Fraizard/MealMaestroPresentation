import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import axiosRetry from 'axios-retry';
import { Platform } from 'react-native';
import { API_BASE_URL, STORAGE_KEYS, TIMEOUTS } from '../constants';
import { ApiError } from '../types';
import { logger } from '../utils/logger';

// Durée max de session web (24h)
const WEB_SESSION_TIMEOUT_MS = 24 * 60 * 60 * 1000;
const SESSION_TIMESTAMP_KEY = 'mealmaestro_session_ts';

// Import dynamique pour éviter l'erreur SecureStore sur web
const getStorage = () => {
    if (Platform.OS === 'web') {
        return {
            getItem: (key: string) => Promise.resolve(localStorage.getItem(key)),
            setItem: (key: string, value: string) => {
                localStorage.setItem(key, value);
                return Promise.resolve();
            },
            removeItem: (key: string) => {
                localStorage.removeItem(key);
                return Promise.resolve();
            }
        };
    }
    // Sur mobile, utiliser SecureStore
    const SecureStore = require('expo-secure-store');
    return {
        getItem: SecureStore.getItemAsync,
        setItem: SecureStore.setItemAsync,
        removeItem: SecureStore.deleteItemAsync
    };
};

const storage = getStorage();

/**
 * Vérifier si la session web a expiré
 */
const isWebSessionExpired = (): boolean => {
    if (Platform.OS !== 'web') return false;
    const ts = localStorage.getItem(SESSION_TIMESTAMP_KEY);
    if (!ts) return false;
    return Date.now() - parseInt(ts, 10) > WEB_SESSION_TIMEOUT_MS;
};

/**
 * Mettre à jour le timestamp de session web
 */
const touchWebSession = () => {
    if (Platform.OS === 'web') {
        localStorage.setItem(SESSION_TIMESTAMP_KEY, Date.now().toString());
    }
};

/**
 * Nettoyer tous les tokens (session expirée)
 */
const clearAllTokens = async () => {
    await storage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    await storage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    await storage.removeItem(STORAGE_KEYS.USER);
    if (Platform.OS === 'web') {
        localStorage.removeItem(SESSION_TIMESTAMP_KEY);
    }
};

// Créer l'instance axios
const api: AxiosInstance = axios.create({
    baseURL: API_BASE_URL,
    timeout: TIMEOUTS.API_REQUEST,
    headers: {
        'Content-Type': 'application/json'
    }
});

// Configuration du retry pour les requêtes réseau instables (Offline-First local)
axiosRetry(api, {
    retries: 3, // Nombre de tentatives
    retryDelay: axiosRetry.exponentialDelay, // Délai exponentiel entre chaque tentative
    retryCondition: (error: AxiosError) => {
        // Relancer si erreur réseau ou erreur de requête idempotente (5xx, 408, 429)
        return axiosRetry.isNetworkOrIdempotentRequestError(error) ||
            error.response?.status === 408 ||
            error.response?.status === 429;
    }
});

// Mutex pour le token refresh — éviter les refreshs concurrents
let refreshPromise: Promise<string | null> | null = null;

// Intercepteur pour ajouter le token
api.interceptors.request.use(
    async (config: InternalAxiosRequestConfig) => {
        try {
            // Vérifier le timeout de session web
            if (isWebSessionExpired()) {
                logger.info('[API] Web session expired, clearing tokens');
                await clearAllTokens();
                return config;
            }

            const token = await storage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
            logger.info('[API] Token:', !!token);
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
        } catch (error) {
            logger.error('[API] Error getting token:', error);
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Intercepteur pour gérer les erreurs et refresh token
api.interceptors.response.use(
    (response) => {
        // Rafraîchir le timestamp de session web à chaque réponse OK
        touchWebSession();
        return response;
    },
    async (error: AxiosError<ApiError>) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

        // Si erreur 401 et pas déjà en retry
        if (error.response?.status === 401 && !originalRequest._retry) {
            originalRequest._retry = true;

            try {
                // Mutex : si un refresh est déjà en cours, attendre son résultat
                if (!refreshPromise) {
                    refreshPromise = (async () => {
                        try {
                            const refreshToken = await storage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
                            if (!refreshToken) return null;

                            const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
                                refreshToken
                            });

                            const { accessToken, refreshToken: newRefreshToken } = response.data.data;

                            await storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
                            await storage.setItem(STORAGE_KEYS.REFRESH_TOKEN, newRefreshToken);
                            touchWebSession();

                            return accessToken;
                        } catch {
                            await clearAllTokens();
                            return null;
                        }
                    })();
                }

                const newAccessToken = await refreshPromise;
                refreshPromise = null;

                if (newAccessToken) {
                    originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
                    return api(originalRequest);
                }
            } catch (refreshError) {
                refreshPromise = null;
                await clearAllTokens();
            }
        }

        return Promise.reject(error);
    }
);

export default api;
