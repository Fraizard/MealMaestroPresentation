/**
 * BudgetProgressBar — Horizontal bar showing spent vs budget with gradient
 *
 * @created Phase 7D
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import Typography from './Typography';
import { Spacing, BorderRadius } from '../constants/theme';

const MAX_BUDGET_OVERFLOW = 1.5;

interface BudgetProgressBarProps {
    spent: number;
    budget: number;
}

const BudgetProgressBar: React.FC<BudgetProgressBarProps> = ({ spent: rawSpent, budget: rawBudget }) => {
    const { theme } = useTheme();
    const spent = typeof rawSpent === 'number' ? rawSpent : parseFloat(String(rawSpent)) || 0;
    const budget = typeof rawBudget === 'number' ? rawBudget : parseFloat(String(rawBudget)) || 0;
    const pct = budget > 0 ? Math.min(spent / budget, MAX_BUDGET_OVERFLOW) : 0;
    const displayPct = Math.min(pct * 100, 100);

    const getBarColor = () => {
        if (pct <= 0.6) return theme.success;
        if (pct <= 0.85) return theme.warning;
        return theme.error;
    };

    return (
        <View style={styles.container} accessibilityLabel={`Budget: ${spent.toFixed(2)}€ sur ${budget.toFixed(2)}€`}>
            <View style={styles.labelsRow}>
                <Typography variant="bodySmall" style={{ fontWeight: '600' }}>
                    {spent.toFixed(2)}€
                </Typography>
                <Typography variant="caption" color={theme.textSecondary}>
                    / {budget.toFixed(2)}€
                </Typography>
            </View>
            <View style={[styles.track, { backgroundColor: theme.border }]}>
                <View
                    style={[
                        styles.fill,
                        { width: `${displayPct}%`, backgroundColor: getBarColor() },
                    ]}
                />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {},
    labelsRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: 4,
        marginBottom: Spacing.xs,
    },
    track: {
        height: 8,
        borderRadius: 4,
        overflow: 'hidden',
    },
    fill: {
        height: '100%',
        borderRadius: 4,
    },
});

export default React.memo(BudgetProgressBar);
