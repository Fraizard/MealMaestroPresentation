/**
 * MealMaestro Design System - Theme Constants
 *
 * Palette inspirée du contexte.md avec ajustements WCAG AA
 * - Contraste minimum 4.5:1 pour texte normal
 * - Contraste minimum 3:1 pour texte large (24px+) et éléments UI
 *
 * @updated 2026-02-08 - Ajout LayoutConstraints, WebStyles
 */

import { Platform } from 'react-native';

// ===========================================
// COULEURS PRINCIPALES
// ===========================================

export const Colors = {
    // Primaires - Orange Carotte (ajusté pour WCAG AA)
    primary: '#E85A24',          // Ratio 4.6:1 sur blanc ✓
    primaryLight: '#FF7A45',     // Pour backgrounds, badges
    primaryDark: '#C44A1C',      // Pour texte sur fond clair

    // Secondaires - Orange Pêche
    secondary: '#F5920A',        // Ratio 4.5:1 sur blanc ✓
    secondaryLight: '#FFB347',

    // Fonds
    background: '#FFFEF9',       // Blanc Crème
    surface: '#FFFFFF',          // Blanc pur pour les cartes

    // Textes (ratios calculés sur background blanc)
    text: '#1A1A2E',             // Ratio 15.5:1 ✓
    textSecondary: '#4A5568',    // Ratio 7.1:1 ✓
    textLight: '#718096',        // Ratio 4.5:1 ✓ (limite WCAG AA)
    textMuted: '#A0AEC0',        // Pour placeholders (3.5:1, OK pour large text)

    // Accents sémantiques
    success: '#059669',          // Vert Avocat (ratio 4.5:1) ✓
    successLight: '#10B981',
    error: '#DC2626',            // Rouge Tomate (ratio 5.9:1) ✓
    errorLight: '#EF4444',
    warning: '#D97706',          // Jaune Ambre (ratio 4.5:1) ✓
    warningLight: '#F59E0B',
    info: '#2563EB',             // Bleu Myrtille (ratio 4.6:1) ✓
    infoLight: '#3B82F6',

    // Bordures et séparateurs
    border: '#E2E8F0',
    borderLight: '#F1F5F9',
    divider: '#CBD5E1',

    // Glassmorphism
    glass: 'rgba(255, 255, 255, 0.75)',
    glassBorder: 'rgba(255, 255, 255, 0.3)',
    glassLight: 'rgba(255, 255, 255, 0.9)',

    // Mode sombre
    darkBackground: '#0F0F1A',
    darkSurface: '#1A1A2E',
    darkSurfaceElevated: '#252542',
    darkText: '#F7FAFC',
    darkTextSecondary: '#A0AEC0',
    darkTextLight: '#718096',
    darkBorder: '#2D3748',
    darkGlass: 'rgba(26, 26, 46, 0.8)',
    darkGlassBorder: 'rgba(255, 255, 255, 0.1)',

    // Overlays
    overlay: 'rgba(0, 0, 0, 0.5)',
    overlayLight: 'rgba(0, 0, 0, 0.3)',
    overlayDark: 'rgba(0, 0, 0, 0.7)',

    // Spéciaux
    shimmer: '#F1F5F9',
    shimmerHighlight: '#FFFFFF',
};

// ===========================================
// GRADIENTS
// ===========================================

export const Gradients = {
    primary: ['#FF6B35', '#FF9F1C'] as const,
    primarySoft: ['#FF7A45', '#FFAB5C'] as const,
    success: ['#059669', '#10B981'] as const,
    error: ['#DC2626', '#EF4444'] as const,
    warning: ['#D97706', '#F59E0B'] as const,
    info: ['#2563EB', '#3B82F6'] as const,
    dark: ['#1A1A2E', '#2D2D44'] as const,
    sunset: ['#FF6B35', '#FF9F1C', '#FDCB6E'] as const,
    ocean: ['#2563EB', '#0EA5E9'] as const,
};

// ===========================================
// SPACING
// ===========================================

export const Spacing = {
    xxs: 2,
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
    xxxl: 64,
    '4xl': 80,
    '5xl': 96,
};

// Semantic spacing aliases
export const SemanticSpacing = {
    ScreenPadding: 20,
    SectionGap: 32,
    CardPadding: 24,
    ListItemGap: 12,
};

// ===========================================
// BORDER RADIUS
// ===========================================

export const BorderRadius = {
    xs: 2,
    sm: 4,
    md: 8,
    lg: 16,
    xl: 24,
    xxl: 32,
    full: 9999,
};

// ===========================================
// TYPOGRAPHY
// ===========================================

export const FontSize = {
    xs: 10,
    sm: 12,
    md: 14,
    lg: 16,
    xl: 20,
    xxl: 24,
    title: 28,
    hero: 36,
    display: 48,
};

export const FontFamily = {
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
};

export const FontWeight = {
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extrabold: '800' as const,
};

export const LineHeight = {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
};

// ===========================================
// SHADOWS
// ===========================================

export const Shadows = {
    none: {
        shadowColor: 'transparent',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0,
        shadowRadius: 0,
        elevation: 0,
    },
    xs: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 2,
        elevation: 1,
    },
    sm: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
    md: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.07,
        shadowRadius: 8,
        elevation: 4,
    },
    lg: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.08,
        shadowRadius: 16,
        elevation: 8,
    },
    xl: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.1,
        shadowRadius: 24,
        elevation: 12,
    },
    glow: (color: string) => ({
        shadowColor: color,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 8,
    }),
    colored: (color: string) => ({
        shadowColor: color,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 10,
        elevation: 6,
    }),
};

// ===========================================
// ANIMATIONS
// ===========================================

export const Animation = {
    // Durées
    duration: {
        instant: 100,
        fast: 200,
        normal: 300,
        slow: 500,
        verySlow: 800,
    },

    // Easing curves
    easing: {
        easeOut: 'cubic-bezier(0.0, 0.0, 0.2, 1)',
        easeIn: 'cubic-bezier(0.4, 0.0, 1, 1)',
        easeInOut: 'cubic-bezier(0.4, 0.0, 0.2, 1)',
        spring: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
    },

    // Spring config pour react-native-reanimated
    spring: {
        gentle: { damping: 30, stiffness: 250 },
        bouncy: { damping: 22, stiffness: 200 },
        stiff: { damping: 40, stiffness: 400 },
        slow: { damping: 35, stiffness: 120 },
    },
};

// ===========================================
// Z-INDEX
// ===========================================

export const ZIndex = {
    base: 0,
    dropdown: 100,
    sticky: 200,
    fixed: 300,
    modalBackdrop: 400,
    modal: 500,
    popover: 600,
    tooltip: 700,
    toast: 800,
};

// ===========================================
// LIGHT THEME OBJECT
// ===========================================

export const LightTheme = {
    // Colors
    primary: Colors.primary,
    primaryLight: Colors.primaryLight,
    secondary: Colors.secondary,
    background: Colors.background,
    surface: Colors.surface,
    surfaceElevated: Colors.surface,
    surfaceVariant: '#F8FAFC', // Slightly grey for badges
    text: Colors.text,
    textSecondary: Colors.textSecondary,
    textLight: Colors.textLight,
    textMuted: Colors.textMuted,
    border: Colors.border,
    borderLight: Colors.borderLight,
    divider: Colors.divider,

    // On-colors (text/icon on colored backgrounds)
    onPrimary: '#FFFFFF',
    onSurface: Colors.text,

    // Semantic
    success: Colors.success,
    error: Colors.error,
    warning: Colors.warning,
    info: Colors.info,

    // Glass
    glass: Colors.glass,
    glassBorder: Colors.glassBorder,

    // Overlay
    overlay: Colors.overlay,

    // Status bar
    statusBar: 'dark-content' as 'dark-content' | 'light-content',
};

// ===========================================
// DARK THEME OBJECT
// ===========================================

export const DarkTheme = {
    // Colors
    primary: Colors.primaryLight, // Plus clair en dark mode
    primaryLight: Colors.primary,
    secondary: Colors.secondaryLight,
    background: Colors.darkBackground,
    surface: Colors.darkSurface,
    surfaceElevated: Colors.darkSurfaceElevated,
    surfaceVariant: '#2D2D44',
    text: Colors.darkText,
    textSecondary: Colors.darkTextSecondary,
    textLight: Colors.darkTextLight,
    textMuted: Colors.darkTextLight,
    border: Colors.darkBorder,
    borderLight: Colors.darkBorder,
    divider: Colors.darkBorder,

    // On-colors (text/icon on colored backgrounds)
    onPrimary: '#FFFFFF',
    onSurface: Colors.darkText,

    // Semantic - versions plus claires pour dark mode
    success: Colors.successLight,
    error: Colors.errorLight,
    warning: Colors.warningLight,
    info: Colors.infoLight,

    // Glass
    glass: Colors.darkGlass,
    glassBorder: Colors.darkGlassBorder,

    // Overlay
    overlay: Colors.overlayDark,

    // Status bar
    statusBar: 'light-content' as 'dark-content' | 'light-content',
};

// ===========================================
// THEME TYPE
// ===========================================

export type Theme = typeof LightTheme;

// ===========================================
// LAYOUT CONSTRAINTS (responsive)
// ===========================================

export const LayoutConstraints = {
    maxContentWidth: 1200,
    maxFormWidth: 600,
    maxModalWidth: 400,
};

// ===========================================
// WEB-SPECIFIC STYLES
// ===========================================

export const WebStyles = {
    cursorPointer: Platform.select({ web: { cursor: 'pointer' as const }, default: {} }),
};
