// URL de l'API backend — configurable par environnement
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

// Clés de stockage sécurisé
export const STORAGE_KEYS = {
    ACCESS_TOKEN: 'access_token',
    REFRESH_TOKEN: 'refresh_token',
    USER: 'user'
};

// Durées de timeout
export const TIMEOUTS = {
    API_REQUEST: 60000, // 60 secondes (pour les requêtes IA)
    DEBOUNCE: 300       // 300ms
};
