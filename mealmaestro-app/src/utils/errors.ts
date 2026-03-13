/**
 * Extrait un message d'erreur lisible depuis une erreur Axios ou inconnue.
 * Gère les deux patterns de réponse API :
 *   - error.response.data.message
 *   - error.response.data.error.message
 * Gère également les erreurs réseau (timeout, pas de connexion).
 */
export const extractErrorMessage = (error: unknown, fallback = 'Une erreur est survenue'): string => {
    if (!error || typeof error !== 'object') return fallback;
    const e = error as any;
    if (e?.code === 'ECONNABORTED') return 'La requête a expiré, veuillez réessayer.';
    if (!e?.response) return 'Impossible de joindre le serveur.';
    return (
        e?.response?.data?.error?.message ||
        e?.response?.data?.message ||
        e?.message ||
        fallback
    );
};
