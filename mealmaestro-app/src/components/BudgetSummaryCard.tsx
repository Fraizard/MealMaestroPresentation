/**
 * BudgetSummaryCard — Weekly budget summary with mini bars and trend arrow
 *
 * @created Phase 7D
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import Typography from './Typography';
import { BudgetSummary } from '../services/shopping.service';
import { Spacing, BorderRadius, Shadows, SemanticSpacing } from '../constants/theme';

interface BudgetSummaryCardProps {
    data: BudgetSummary;
}

const RECENT_WEEKS_COUNT = 4;
const MIN_BAR_HEIGHT = 2;

const BudgetSummaryCard: React.FC<BudgetSummaryCardProps> = ({ data }) => {
    const { theme } = useTheme();

    const weeks = data.weeks.slice(0, RECENT_WEEKS_COUNT);
    const maxSpent = Math.max(...weeks.map(w => w.total_actual), data.weekly_budget || 1, 1);

    const trendIcon = data.trend === 'up' ? 'trending-up' as const : data.trend === 'down' ? 'trending-down' as const : 'remove' as const;
    const trendColor = data.trend === 'up' ? theme.error : data.trend === 'down' ? theme.success : theme.textSecondary;

    return (
        <Animated.View
            entering={FadeInDown.duration(280)}
            style={[styles.container, { backgroundColor: theme.surface, ...Shadows.sm }]}
        >
            <View style={styles.header}>
                <Typography variant="subheading">Budget</Typography>
                {data.trend && (
                    <View style={[styles.trendBadge, { backgroundColor: trendColor + '15' }]}>
                        <Ionicons name={trendIcon} size={14} color={trendColor} />
                        <Typography variant="caption" color={trendColor}>
                            {data.trend === 'up' ? 'Hausse' : data.trend === 'down' ? 'Baisse' : 'Stable'}
                        </Typography>
                    </View>
                )}
            </View>

            {/* Mini bars for last 4 weeks */}
            <View style={styles.barsRow}>
                {weeks.map((week, i) => {
                    const height = maxSpent > 0 ? (week.total_actual / maxSpent) * 50 : 0;
                    return (
                        <View key={week.id || i} style={styles.barColumn}>
                            <View style={[styles.barTrack, { backgroundColor: theme.border + '40' }]}>
                                <View
                                    style={[
                                        styles.barFill,
                                        {
                                            height: Math.max(MIN_BAR_HEIGHT, height),
                                            backgroundColor: week.total_actual > (data.weekly_budget || Infinity)
                                                ? theme.error + '80'
                                                : theme.primary + '60',
                                        },
                                    ]}
                                />
                            </View>
                            <Typography variant="caption" color={theme.textSecondary} style={{ fontSize: 9 }}>
                                {week.total_actual > 0 ? `${parseFloat(String(week.total_actual)).toFixed(0)}€` : '-'}
                            </Typography>
                        </View>
                    );
                })}
            </View>

            {/* Monthly total */}
            <View style={[styles.monthRow, { borderTopColor: theme.border }]}>
                <Typography variant="bodySmall" color={theme.textSecondary}>
                    Ce mois
                </Typography>
                <Typography variant="body" style={{ fontWeight: '700' }}>
                    {parseFloat(String(data.month_total)).toFixed(2)}€
                </Typography>
            </View>

            {/* Budget target */}
            {data.weekly_budget && (
                <Typography variant="caption" color={theme.textSecondary} align="center">
                    Objectif: {data.weekly_budget}€/semaine
                </Typography>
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
    trendBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: Spacing.sm,
        paddingVertical: 2,
        borderRadius: BorderRadius.full,
        gap: 4,
    },
    barsRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'flex-end',
        marginBottom: Spacing.md,
    },
    barColumn: {
        alignItems: 'center',
        flex: 1,
    },
    barTrack: {
        width: '60%',
        height: 50,
        justifyContent: 'flex-end',
        borderRadius: 4,
        overflow: 'hidden',
        marginBottom: 4,
    },
    barFill: {
        width: '100%',
        borderRadius: 4,
    },
    monthRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: Spacing.sm,
        borderTopWidth: 1,
        marginBottom: Spacing.xs,
    },
});

export default React.memo(BudgetSummaryCard);
