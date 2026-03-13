/**
 * DayNutritionSummary — Compact nutrition bar for a single day (used in history mode)
 *
 * @created Phase 7C
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import Typography from './Typography';
import NutritionRing from './NutritionRing';
import { Spacing } from '../constants/theme';

interface DayNutritionSummaryProps {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g?: number;
    targets?: {
        calories: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        fiber_g?: number;
    };
}

const DEFAULT_TARGETS = { calories: 2000, protein_g: 60, carbs_g: 250, fat_g: 70, fiber_g: 30 };

const DayNutritionSummary: React.FC<DayNutritionSummaryProps> = ({
    calories,
    protein_g,
    carbs_g,
    fat_g,
    fiber_g = 0,
    targets = DEFAULT_TARGETS,
}) => {
    const { theme } = useTheme();

    if (calories === 0 && protein_g === 0) return null;

    return (
        <View style={[styles.container, { backgroundColor: theme.surface + '80' }]}>
            <NutritionRing value={calories} target={targets.calories} label="Cal" unit="kcal" size="sm" />
            <NutritionRing value={protein_g} target={targets.protein_g} label="P" unit="g" size="sm" />
            <NutritionRing value={carbs_g} target={targets.carbs_g} label="G" unit="g" size="sm" />
            <NutritionRing value={fat_g} target={targets.fat_g} label="L" unit="g" size="sm" />
            <NutritionRing value={fiber_g} target={targets.fiber_g || DEFAULT_TARGETS.fiber_g} label="Fi" unit="g" size="sm" />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        paddingVertical: Spacing.sm,
        borderRadius: 8,
        marginTop: Spacing.xs,
    },
});

export default React.memo(DayNutritionSummary);
