/**
 * Image URL validation, resolution and authenticated source helpers
 */

import { Platform } from 'react-native';
import { API_BASE_URL, STORAGE_KEYS } from '../constants';

// --- Synchronous token cache ---
// Updated whenever auth state changes (see authStore.ts)
let _cachedToken: string | null = null;

export function setImageAuthToken(token: string | null) {
    _cachedToken = token;
}

// --- URL helpers ---

export function isValidImageUrl(url?: string | null): boolean {
    if (!url || url.startsWith('blob:')) return false;
    return /^(https?:|file:|\/)/i.test(url);
}

export function resolveImage(url?: string | null): string | null {
    if (!url) return null;
    if (url.startsWith('http') || url.startsWith('file')) return url;
    if (url.startsWith('/')) return `${API_BASE_URL}${url}`;
    return url;
}

/**
 * Returns an image source object with auth headers for API images.
 * For external images, returns a plain { uri } object.
 *
 * Usage:
 *   <Image source={getAuthSource(recipe.image_url)} />
 */
export function getAuthSource(rawUrl?: string | null): { uri: string; headers?: Record<string, string> } | null {
    const resolved = resolveImage(rawUrl);
    if (!resolved || !isValidImageUrl(rawUrl)) return null;

    // API image — add auth header
    if (resolved.startsWith(API_BASE_URL) && _cachedToken) {
        return {
            uri: resolved,
            headers: { Authorization: `Bearer ${_cachedToken}` },
        };
    }

    // External image or no token — plain uri
    return { uri: resolved };
}
