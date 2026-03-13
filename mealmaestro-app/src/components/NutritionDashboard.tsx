/**
 * NutritionDashboard — Composite: 1 large ring (calories) + 3 small (P/G/L) + weekly chart
 *
 * @created Phase 7B
 */

import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import Typography from './Typography';
import NutritionRing from './NutritionRing';
import WeeklyNutritionChart from './WeeklyNutritionChart';
import { NutritionData } from '../services/dashboard.service';
import { Spacing, BorderRadius, Shadows, SemanticSpacing, WebStyles } from '../constants/theme';

interface NutritionDashboardProps {
    nutrition: NutritionData;
}

const DEFAULT_TARGETS = {
    calories: 2000,
    protein_g: 60,
    carbs_g: 250,
    fat_g: 70,
    fiber_g: 30,
};

const NutritionDashboard: React.FC<NutritionDashboardProps> = ({ nutrition }) => {
    const { theme } = useTheme();
    const [expanded, setExpanded] = useState(false);

    const targets = {
        calories: nutrition.targets?.calories || DEFAULT_TARGETS.calories,
        protein_g: nutrition.targets?.protein_g || DEFAULT_TARGETS.protein_g,
        carbs_g: nutrition.targets?.carbs_g || DEFAULT_TARGETS.carbs_g,
        fat_g: nutrition.targets?.fat_g || DEFAULT_TARGETS.fat_g,
        fiber_g: nutrition.targets?.fiber_g || DEFAULT_TARGETS.fiber_g,
    };

    const today = nutrition.today;

    return (
        <Animated.View
            entering={FadeInDown.delay(100).duration(280)}
            style={[styles.container, { backgroundColor: theme.surface, ...Shadows.sm }]}
        >
            {/* Header */}
            <TouchableOpacity
                style={[styles.header, WebStyles.cursorPointer]}
                onPress={() => setExpanded(!expanded)}
                accessibilityLabel={expanded ? 'Masquer les détails nutrition' : 'Voir les détails nutrition'}
                accessibilityRole="button"
            >
                <Typography variant="subheading" accessibilityRole="header">
                    📊 Nutrition du jour
                </Typography>
                <Ionicons
                    name={expanded ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={theme.textSecondary}
                />
            </TouchableOpacity>

            {/* Rings row */}
            <View style={styles.ringsRow}>
                <NutritionRing
                    value={today.calories}
                    target={targets.calories}
                    label="Calories"
                    unit="kcal"
                    size="lg"
                />
                <View style={styles.macrosColumn}>
                    <NutritionRing
                        value={today.protein_g}
                        target={targets.protein_g}
                        label="Protéines"
                        unit="g"
                        size="sm"
                    />
                    <NutritionRing
                        value={today.carbs_g}
                        target={targets.carbs_g}
                        label="Glucides"
                        unit="g"
                        size="sm"
                    />
                    <NutritionRing
                        value={today.fat_g}
                        target={targets.fat_g}
                        label="Lipides"
                        unit="g"
                        size="sm"
                    />
                    <NutritionRing
                        value={today.fiber_g || 0}
                        target={targets.fiber_g}
                        label="Fibres"
                        unit="g"
                        size="sm"
                    />
                </View>
            </View>

            {/* Expanded: weekly chart */}
            {expanded && (
                <Animated.View entering={FadeIn.duration(300)} style={styles.chartSection}>
                    <Typography
                        variant="bodySmall"
                        color={theme.textSecondary}
                        style={{ marginBottom: Spacing.sm }}
                    >
                        Calories cette semaine
                    </Typography>
                    <WeeklyNutritionChart
                        dailyData={nutrition.daily_breakdown}
                        target={targets.calories}
                    />
                    <Typography
                        variant="caption"
                        color={theme.textSecondary}
                        align="center"
                        style={{ marginTop: Spacing.sm }}
                    >
                        Moyenne : {nutrition.week_average.calories} kcal/jour
                    </Typography>
                </Animated.View>
            )}
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        borderRadius: BorderRadius.xl,
        padding: SemanticSpacing.CardPadding,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: Spacing.md,
    },
    ringsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
    },
    macrosColumn: {
        flexDirection: 'row',
        gap: Spacing.md,
    },
    chartSection: {
        marginTop: Spacing.lg,
        paddingTop: Spacing.lg,
        borderTopWidth: 1,
        borderTopColor: 'rgba(0,0,0,0.05)',
    },
});

export default React.memo(NutritionDashboard);
