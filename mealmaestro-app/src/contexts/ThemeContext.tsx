/**
 * ThemeContext - Gestion complète du thème (Light/Dark/System)
 * 
 * Features:
 * - Persistance AsyncStorage
 * - Support système (auto-switch avec préférence OS)
 * - Thèmes complets avec glassmorphism
 * - Hooks utilitaires (useTheme, useColors, useSpacing)
 * 
 * @updated 2026-01-30 - Refonte complète pour design system moderne
 */

import React, { createContext, useContext, useState, useEffect, useMemo, ReactNode } from 'react';
import { useColorScheme, StatusBar, Platform } from 'react-native';
import { storage } from '../utils/storage';
import { logger } from '../utils/logger';
import {
    Colors,
    Gradients,
    Spacing,
    BorderRadius,
    FontSize,
    FontWeight,
    Shadows,
    Animation,
    LightTheme as LightThemeColors,
    DarkTheme as DarkThemeColors,
    type Theme as ThemeColors,
} from '../constants/theme';

// ===========================================
// TYPES
// ===========================================

export type ThemeMode = 'light' | 'dark' | 'system';

export interface Theme extends ThemeColors {
    mode: 'light' | 'dark';
    // For navigation compatibility
    card: string;
    tabBar: string;
    tabBarInactive: string;
    // Glassmorphism helpers
    glassStyle: {
        backgroundColor: string;
        borderColor: string;
        borderWidth: number;
    };
    // Card styles
    cardStyle: {
        backgroundColor: string;
        borderRadius: number;
        shadowColor: string;
        shadowOffset: { width: number; height: number };
        shadowOpacity: number;
        shadowRadius: number;
        elevation: number;
    };
}

interface ThemeContextType {
    theme: Theme;
    themeMode: ThemeMode;
    isDark: boolean;
    setThemeMode: (mode: ThemeMode) => void;
    toggleTheme: () => void;
    // Design tokens access
    colors: typeof Colors;
    gradients: typeof Gradients;
    spacing: typeof Spacing;
    borderRadius: typeof BorderRadius;
    fontSize: typeof FontSize;
    fontWeight: typeof FontWeight;
    shadows: typeof Shadows;
    animation: typeof Animation;
}

// ===========================================
// CONTEXT
// ===========================================

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = 'mealmaestro_theme_mode';

// ===========================================
// PROVIDER
// ===========================================

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
    const systemColorScheme = useColorScheme();
    const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
    const [isLoaded, setIsLoaded] = useState(false);

    // Load saved preference
    useEffect(() => {
        loadThemePreference();
    }, []);

    // Update status bar based on theme
    useEffect(() => {
        if (Platform.OS !== 'web') {
            const isDarkMode = themeMode === 'dark' || (themeMode === 'system' && systemColorScheme === 'dark');
            StatusBar.setBarStyle(isDarkMode ? 'light-content' : 'dark-content');
            if (Platform.OS === 'android') {
                StatusBar.setBackgroundColor(isDarkMode ? Colors.darkBackground : Colors.background);
            }
        }
    }, [themeMode, systemColorScheme]);

    const loadThemePreference = async () => {
        try {
            const savedMode = await storage.getItem(THEME_STORAGE_KEY);
            if (savedMode && ['light', 'dark', 'system'].includes(savedMode)) {
                setThemeModeState(savedMode as ThemeMode);
            }
        } catch (error) {
            logger.warn('Failed to load theme preference:', error);
        } finally {
            setIsLoaded(true);
        }
    };

    const setThemeMode = async (mode: ThemeMode) => {
        setThemeModeState(mode);
        try {
            await storage.setItem(THEME_STORAGE_KEY, mode);
        } catch (error) {
            logger.warn('Failed to save theme preference:', error);
        }
    };

    const toggleTheme = () => {
        if (themeMode === 'system') {
            // Si en mode système, passer au mode opposé du système actuel
            const currentIsDark = systemColorScheme === 'dark';
            setThemeMode(currentIsDark ? 'light' : 'dark');
        } else {
            setThemeMode(themeMode === 'light' ? 'dark' : 'light');
        }
    };

    // Compute current theme
    const isDark = themeMode === 'dark' || (themeMode === 'system' && systemColorScheme === 'dark');

    const theme: Theme = useMemo(() => {
        const baseTheme = isDark ? DarkThemeColors : LightThemeColors;

        return {
            ...baseTheme,
            mode: isDark ? 'dark' : 'light',

            // Navigation compatibility
            card: baseTheme.surface,
            tabBar: baseTheme.surface,
            tabBarInactive: baseTheme.textLight,

            // Glassmorphism style helper
            glassStyle: {
                backgroundColor: isDark ? Colors.darkGlass : Colors.glass,
                borderColor: isDark ? Colors.darkGlassBorder : Colors.glassBorder,
                borderWidth: 1,
            },

            // Card style helper
            cardStyle: {
                backgroundColor: baseTheme.surface,
                borderRadius: BorderRadius.lg,
                ...Shadows.md,
            },
        };
    }, [isDark]);

    const contextValue: ThemeContextType = useMemo(() => ({
        theme,
        themeMode,
        isDark,
        setThemeMode,
        toggleTheme,
        // Design tokens
        colors: Colors,
        gradients: Gradients,
        spacing: Spacing,
        borderRadius: BorderRadius,
        fontSize: FontSize,
        fontWeight: FontWeight,
        shadows: Shadows,
        animation: Animation,
    }), [theme, themeMode, isDark]);

    // Attendre que les préférences soient chargées
    if (!isLoaded) {
        return null; // Ou un splash screen
    }

    return (
        <ThemeContext.Provider value={contextValue}>
            {children}
        </ThemeContext.Provider>
    );
};

// ===========================================
// HOOKS
// ===========================================

/**
 * Hook principal pour accéder au contexte thème complet
 */
export const useTheme = (): ThemeContextType => {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
};

/**
 * Hook pour obtenir directement les couleurs du thème actuel
 */
export const useColors = (): Theme => {
    const { theme } = useTheme();
    return theme;
};

/**
 * Hook pour obtenir les tokens de spacing
 */
export const useSpacing = (): typeof Spacing => {
    return Spacing;
};

/**
 * Hook pour obtenir les gradients
 */
export const useGradients = (): typeof Gradients => {
    return Gradients;
};

/**
 * Hook pour obtenir les shadows
 */
export const useShadows = (): typeof Shadows => {
    return Shadows;
};

/**
 * Hook utilitaire pour créer des styles conditionnels basés sur le thème
 */
export const useThemedStyles = <T extends object>(
    createStyles: (theme: Theme, isDark: boolean) => T
): T => {
    const { theme, isDark } = useTheme();
    return useMemo(() => createStyles(theme, isDark), [theme, isDark, createStyles]);
};

// Types are already exported above via interface declarations
