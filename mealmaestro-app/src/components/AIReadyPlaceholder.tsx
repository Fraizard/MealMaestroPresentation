/**
 * AIReadyPlaceholder - Placeholder pour fonctionnalités IA non implémentées
 * 
 * Affiche un état "Bientôt disponible" stylisé avec animation.
 * Utilisable comme placeholder en attendant l'implémentation des endpoints IA.
 * 
 * Peut recevoir un callback `onReady` qui sera appelé quand l'IA sera disponible.
 * 
 * @example
 * <AIReadyPlaceholder
 *   feature="suggestion"
 *   title="Suggestions IA"
 *   description="Obtenez des suggestions de repas personnalisées"
 *   onReady={(data) => handleAISuggestions(data)}
 * />
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming,
    withSequence,
    FadeIn,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../contexts/ThemeContext';
import { BorderRadius, FontSize, Spacing, Gradients } from '../constants/theme';
import { logger } from '../utils/logger';

type AIFeature =
    | 'suggestion'      // Suggestions de repas
    | 'planning'        // Génération de planning
    | 'mealPlan'        // Génération de planning de repas (alias pour planning)
    | 'image-recipe'    // Import recette depuis image
    | 'image-stock'     // Analyse photo frigo
    | 'fridgeAnalysis'  // Analyse du contenu du frigo
    | 'nutrition'       // Analyse nutritionnelle
    | 'custom';         // Custom feature

interface AIReadyPlaceholderProps {
    /** Type de fonctionnalité IA */
    feature?: AIFeature;
    /** Titre personnalisé */
    title?: string;
    /** Description personnalisée */
    description?: string;
    /** Icône personnalisée */
    icon?: keyof typeof Ionicons.glyphMap;
    /** Callback appelé quand l'IA sera prête (placeholder pour le moment) */
    onReady?: (data: any) => void;
    /** Callback au tap sur le placeholder */
    onPress?: () => void;
    /** Style compact (pour inline) ou card (pour standalone) */
    variant?: 'compact' | 'card' | 'banner';
    /** Style du container */
    style?: ViewStyle;
    /** Afficher le badge "Bientôt" */
    showBadge?: boolean;
    /** Désactivé */
    disabled?: boolean;
}

// Mapping des features vers les contenus par défaut
const featureDefaults: Record<AIFeature, { title: string; description: string; icon: keyof typeof Ionicons.glyphMap }> = {
    suggestion: {
        title: '✨ Suggestions IA',
        description: 'Recevez des suggestions de repas personnalisées selon vos préférences',
        icon: 'bulb-outline',
    },
    planning: {
        title: '📅 Génération IA',
        description: 'Générez automatiquement votre planning de la semaine',
        icon: 'calendar-outline',
    },
    mealPlan: {
        title: '🍽️ Planning repas IA',
        description: 'Générez un planning de repas personnalisé pour la semaine',
        icon: 'restaurant-outline',
    },
    'image-recipe': {
        title: '📷 Import photo',
        description: 'Importez une recette depuis une photo ou un lien',
        icon: 'camera-outline',
    },
    'image-stock': {
        title: '🧊 Analyse frigo',
        description: 'Prenez une photo de votre frigo pour mettre à jour le stock',
        icon: 'scan-outline',
    },
    fridgeAnalysis: {
        title: '🧊 Analyse du frigo',
        description: 'Analysez le contenu de votre frigo et obtenez des suggestions',
        icon: 'analytics-outline',
    },
    nutrition: {
        title: '📊 Analyse nutritionnelle',
        description: 'Obtenez une analyse détaillée des valeurs nutritionnelles',
        icon: 'nutrition-outline',
    },
    custom: {
        title: '🤖 Fonctionnalité IA',
        description: 'Cette fonctionnalité sera bientôt disponible',
        icon: 'sparkles-outline',
    },
};

const AIReadyPlaceholder: React.FC<AIReadyPlaceholderProps> = ({
    feature = 'custom',
    title,
    description,
    icon,
    onReady,
    onPress,
    variant = 'card',
    style,
    showBadge = true,
    disabled = false,
}) => {
    const { theme, isDark } = useTheme();

    // Animation de pulsation pour le badge
    const pulse = useSharedValue(1);

    React.useEffect(() => {
        pulse.value = withRepeat(
            withSequence(
                withTiming(1.05, { duration: 1000 }),
                withTiming(1, { duration: 1000 })
            ),
            -1,
            false
        );
    }, []);

    const pulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulse.value }],
    }));

    // Récupérer les valeurs par défaut ou personnalisées
    const defaults = featureDefaults[feature];
    const displayTitle = title ?? defaults.title;
    const displayDescription = description ?? defaults.description;
    const displayIcon = icon ?? defaults.icon;

    // Placeholder handler pour quand l'IA sera implémentée
    const handlePress = () => {
        if (disabled) return;

        if (onPress) {
            onPress();
        } else {
            // Pour le moment, afficher un message
            // Plus tard, ce sera remplacé par l'appel API IA
            logger.info(`[AI Placeholder] Feature "${feature}" tapped. onReady callback:`, !!onReady);

            // Exemple de callback avec données placeholder
            // onReady?.({ status: 'placeholder', feature });
        }
    };

    // ===========================================
    // RENDER COMPACT
    // ===========================================

    if (variant === 'compact') {
        return (
            <TouchableOpacity
                onPress={handlePress}
                disabled={disabled}
                style={[
                    styles.compactContainer,
                    { backgroundColor: theme.primary + '10' },
                    disabled && styles.disabled,
                    style,
                ]}
                accessibilityLabel={displayTitle}
                accessibilityHint={displayDescription}
                accessibilityRole="button"
            >
                <Ionicons name={displayIcon} size={18} color={theme.primary} />
                <Text style={[styles.compactText, { color: theme.primary }]}>
                    {displayTitle}
                </Text>
                {showBadge && (
                    <Animated.View style={[styles.compactBadge, pulseStyle]}>
                        <Text style={styles.compactBadgeText}>IA</Text>
                    </Animated.View>
                )}
            </TouchableOpacity>
        );
    }

    // ===========================================
    // RENDER BANNER
    // ===========================================

    if (variant === 'banner') {
        return (
            <TouchableOpacity
                onPress={handlePress}
                disabled={disabled}
                style={[disabled && styles.disabled, style]}
                accessibilityLabel={displayTitle}
                accessibilityHint={displayDescription}
                accessibilityRole="button"
            >
                <LinearGradient
                    colors={isDark ? ['#2D2D44', '#1A1A2E'] : [...Gradients.primary]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.bannerContainer}
                >
                    <View style={styles.bannerContent}>
                        <View style={styles.bannerIcon}>
                            <Ionicons name={displayIcon} size={28} color="#FFF" />
                        </View>
                        <View style={styles.bannerText}>
                            <Text style={styles.bannerTitle}>{displayTitle}</Text>
                            <Text style={styles.bannerDescription} numberOfLines={1}>
                                {displayDescription}
                            </Text>
                        </View>
                    </View>

                    {showBadge && (
                        <Animated.View style={[styles.bannerBadge, pulseStyle]}>
                            <Text style={styles.bannerBadgeText}>Bientôt</Text>
                        </Animated.View>
                    )}
                </LinearGradient>
            </TouchableOpacity>
        );
    }

    // ===========================================
    // RENDER CARD (default)
    // ===========================================

    return (
        <Animated.View entering={FadeIn.duration(300)}>
            <TouchableOpacity
                onPress={handlePress}
                disabled={disabled}
                style={[
                    styles.cardContainer,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                    disabled && styles.disabled,
                    style,
                ]}
                accessibilityLabel={displayTitle}
                accessibilityHint={displayDescription}
                accessibilityRole="button"
            >
                {/* Gradient accent */}
                <LinearGradient
                    colors={[...Gradients.primary]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.cardAccent}
                />

                {/* Icon */}
                <View style={[styles.cardIconContainer, { backgroundColor: theme.primary + '15' }]}>
                    <Ionicons name={displayIcon} size={32} color={theme.primary} />
                </View>

                {/* Content */}
                <View style={styles.cardContent}>
                    <Text style={[styles.cardTitle, { color: theme.text }]}>
                        {displayTitle}
                    </Text>
                    <Text style={[styles.cardDescription, { color: theme.textSecondary }]}>
                        {displayDescription}
                    </Text>
                </View>

                {/* Badge */}
                {showBadge && (
                    <Animated.View
                        style={[
                            styles.cardBadge,
                            { backgroundColor: theme.warning },
                            pulseStyle,
                        ]}
                    >
                        <Ionicons name="time-outline" size={12} color="#FFF" />
                        <Text style={styles.cardBadgeText}>Bientôt</Text>
                    </Animated.View>
                )}

                {/* Arrow */}
                <Ionicons
                    name="chevron-forward"
                    size={20}
                    color={theme.textLight}
                    style={styles.cardArrow}
                />
            </TouchableOpacity>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    // Compact
    compactContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.sm,
        paddingHorizontal: Spacing.md,
        borderRadius: BorderRadius.md,
        gap: Spacing.xs,
    },
    compactText: {
        fontSize: FontSize.sm,
        fontWeight: '600',
    },
    compactBadge: {
        backgroundColor: '#FFB800',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
        marginLeft: 4,
    },
    compactBadgeText: {
        color: '#FFF',
        fontSize: 9,
        fontWeight: 'bold',
    },

    // Banner
    bannerContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: Spacing.md,
        borderRadius: BorderRadius.lg,
    },
    bannerContent: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        gap: Spacing.md,
    },
    bannerIcon: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    bannerText: {
        flex: 1,
    },
    bannerTitle: {
        color: '#FFF',
        fontSize: FontSize.lg,
        fontWeight: '600',
    },
    bannerDescription: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: FontSize.sm,
        marginTop: 2,
    },
    bannerBadge: {
        backgroundColor: 'rgba(255,255,255,0.2)',
        paddingHorizontal: Spacing.sm,
        paddingVertical: Spacing.xs,
        borderRadius: BorderRadius.sm,
    },
    bannerBadgeText: {
        color: '#FFF',
        fontSize: FontSize.xs,
        fontWeight: '600',
    },

    // Card
    cardContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        overflow: 'hidden',
    },
    cardAccent: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 3,
    },
    cardIconContainer: {
        width: 56,
        height: 56,
        borderRadius: BorderRadius.md,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: Spacing.md,
    },
    cardContent: {
        flex: 1,
    },
    cardTitle: {
        fontSize: FontSize.lg,
        fontWeight: '600',
        marginBottom: 4,
    },
    cardDescription: {
        fontSize: FontSize.sm,
        lineHeight: 18,
    },
    cardBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: Spacing.sm,
        paddingVertical: 4,
        borderRadius: BorderRadius.sm,
        marginRight: Spacing.sm,
    },
    cardBadgeText: {
        color: '#FFF',
        fontSize: FontSize.xs,
        fontWeight: '600',
    },
    cardArrow: {
        marginLeft: Spacing.xs,
    },

    // Disabled
    disabled: {
        opacity: 0.5,
    },
});

export default AIReadyPlaceholder;
