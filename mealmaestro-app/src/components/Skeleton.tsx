/**
 * Skeleton - Composant de chargement animé
 * Affiche un placeholder pendant le chargement des données
 *
 * @updated 2026-02-07 - Migration vers react-native-reanimated
 */

import React from 'react';
import { View, StyleSheet, ViewStyle, DimensionValue } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';
import { BorderRadius } from '../constants';
import { useTheme } from '../contexts/ThemeContext';

interface SkeletonProps {
    width?: DimensionValue;
    height?: number;
    borderRadius?: number;
    style?: ViewStyle;
}

const Skeleton: React.FC<SkeletonProps> = ({
    width = '100%',
    height = 20,
    borderRadius = BorderRadius.sm,
    style
}) => {
    const { theme } = useTheme();
    const opacity = useSharedValue(0.3);

    React.useEffect(() => {
        opacity.value = withRepeat(
            withTiming(0.7, { duration: 800 }),
            -1,
            true
        );
    }, []);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
    }));

    return (
        <Animated.View
            style={[
                styles.skeleton,
                {
                    width,
                    height,
                    borderRadius,
                    backgroundColor: theme.border,
                },
                animatedStyle,
                style
            ]}
            importantForAccessibility="no"
            accessible={false}
        />
    );
};

// Skeleton pour une carte de recette
export const RecipeCardSkeleton: React.FC = () => {
    const { theme } = useTheme();

    return (
        <View style={[styles.recipeCard, { backgroundColor: theme.surface }]} importantForAccessibility="no" accessible={false}>
            <Skeleton width="100%" height={150} borderRadius={BorderRadius.md} />
            <View style={styles.recipeCardContent}>
                <Skeleton width="70%" height={18} />
                <View style={styles.recipeCardMeta}>
                    <Skeleton width={60} height={14} />
                    <Skeleton width={60} height={14} />
                </View>
            </View>
        </View>
    );
};

// Skeleton pour un item de liste
export const ListItemSkeleton: React.FC = () => {
    const { theme } = useTheme();

    return (
        <View style={[styles.listItem, { backgroundColor: theme.surface }]} importantForAccessibility="no" accessible={false}>
            <Skeleton width={24} height={24} borderRadius={12} />
            <View style={styles.listItemContent}>
                <Skeleton width="60%" height={16} />
                <Skeleton width="30%" height={12} style={{ marginTop: 4 }} />
            </View>
        </View>
    );
};

// Skeleton pour le planning
export const PlanningDaySkeleton: React.FC = () => {
    const { theme } = useTheme();

    return (
        <View style={[styles.planningDay, { backgroundColor: theme.surface }]} importantForAccessibility="no" accessible={false}>
            <Skeleton width={80} height={14} />
            <Skeleton width="100%" height={60} style={{ marginTop: 8 }} borderRadius={BorderRadius.md} />
            <Skeleton width="100%" height={60} style={{ marginTop: 8 }} borderRadius={BorderRadius.md} />
        </View>
    );
};

const styles = StyleSheet.create({
    skeleton: {
        overflow: 'hidden'
    },
    recipeCard: {
        borderRadius: BorderRadius.lg,
        overflow: 'hidden',
        marginBottom: 16
    },
    recipeCardContent: {
        padding: 12
    },
    recipeCardMeta: {
        flexDirection: 'row',
        gap: 16,
        marginTop: 8
    },
    listItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        borderRadius: BorderRadius.md,
        marginBottom: 8,
        gap: 12
    },
    listItemContent: {
        flex: 1
    },
    planningDay: {
        padding: 12,
        borderRadius: BorderRadius.md,
        marginBottom: 12
    }
});

export default Skeleton;
