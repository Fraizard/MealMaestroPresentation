/**
 * WeeklyNutritionChart — 7 vertical bars (Mon–Sun) for weekly calorie intake
 *
 * @created Phase 7B
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import Typography from './Typography';
import { Spacing, BorderRadius } from '../constants/theme';

interface WeeklyNutritionChartProps {
    dailyData: Record<string, { calories: number }>;
    target: number;
}

const DAY_LABELS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

const WeeklyNutritionChart: React.FC<WeeklyNutritionChartProps> = ({ dailyData, target }) => {
    const { theme } = useTheme();
    const todayStr = new Date().toISOString().split('T')[0];

    // Get sorted dates (Mon→Sun)
    const dates = Object.keys(dailyData).sort();
    const maxValue = Math.max(target, ...dates.map(d => dailyData[d]?.calories || 0), 1);
    const BAR_HEIGHT = 100;

    return (
        <View style={styles.container} accessibilityLabel="Calories de la semaine">
            {/* Target line */}
            {target > 0 && (
                <View
                    style={[
                        styles.targetLine,
                        {
                            bottom: (target / maxValue) * BAR_HEIGHT + 20,
                            borderColor: theme.textLight,
                        },
                    ]}
                >
                    <Typography variant="caption" color={theme.textLight} style={styles.targetLabel}>
                        {target}
                    </Typography>
                </View>
            )}

            <View style={styles.barsRow}>
                {dates.map((date, i) => {
                    const cal = dailyData[date]?.calories || 0;
                    const height = maxValue > 0 ? (cal / maxValue) * BAR_HEIGHT : 0;
                    const isToday = date === todayStr;

                    return (
                        <View
                            key={date}
                            style={styles.barColumn}
                            accessibilityLabel={`${DAY_LABELS[i] || ''}: ${Math.round(cal)} kcal`}
                        >
                            <View style={[styles.barTrack, { height: BAR_HEIGHT, backgroundColor: theme.border + '40' }]}>
                                <View
                                    style={[
                                        styles.barFill,
                                        {
                                            height: Math.max(2, height),
                                            backgroundColor: isToday ? theme.primary : theme.primary + '60',
                                            borderRadius: BorderRadius.sm,
                                        },
                                    ]}
                                />
                            </View>
                            <Typography
                                variant="caption"
                                color={isToday ? theme.primary : theme.textSecondary}
                                style={isToday ? [styles.dayLabel, { fontWeight: '700' as const }] : styles.dayLabel}
                            >
                                {DAY_LABELS[i] || ''}
                            </Typography>
                        </View>
                    );
                })}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'relative',
        paddingTop: Spacing.sm,
    },
    barsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
    },
    barColumn: {
        flex: 1,
        alignItems: 'center',
        marginHorizontal: 2,
    },
    barTrack: {
        width: '100%',
        justifyContent: 'flex-end',
        borderRadius: BorderRadius.sm,
        overflow: 'hidden',
    },
    barFill: {
        width: '100%',
    },
    dayLabel: {
        marginTop: Spacing.xs,
    },
    targetLine: {
        position: 'absolute',
        left: 0,
        right: 0,
        borderTopWidth: 1,
        borderStyle: 'dashed',
        zIndex: 1,
    },
    targetLabel: {
        position: 'absolute',
        right: 0,
        top: -14,
    },
});

export default React.memo(WeeklyNutritionChart);
