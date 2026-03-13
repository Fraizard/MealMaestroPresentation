/**
 * NutritionRing — SVG circular progress indicator for nutrition values
 *
 * @created Phase 7B
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '../contexts/ThemeContext';
import Typography from './Typography';
import { Spacing } from '../constants/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface NutritionRingProps {
    value: number;
    target: number;
    label: string;
    unit: string;
    size?: 'xs' | 'sm' | 'lg';
    color?: string;
}

const SIZES = {
    xs: { radius: 20, stroke: 4, fontSize: 'caption' as const },
    sm: { radius: 28, stroke: 5, fontSize: 'bodySmall' as const },
    lg: { radius: 48, stroke: 7, fontSize: 'heading' as const },
};

const NutritionRing: React.FC<NutritionRingProps> = ({
    value,
    target,
    label,
    unit,
    size = 'sm',
    color: overrideColor,
}) => {
    const { theme } = useTheme();
    const config = SIZES[size];
    const svgSize = (config.radius + config.stroke) * 2;
    const circumference = 2 * Math.PI * config.radius;

    const pct = target > 0 ? value / target : 0;
    const clampedPct = Math.min(pct, 1); // cap at 100% for visual

    const getColor = () => {
        if (overrideColor) return overrideColor;
        if (target === 0) return theme.textLight;
        if (pct < 0.8) return theme.warning;
        if (pct <= 1.1) return theme.success;
        return theme.error;
    };

    const color = getColor();
    const offset = circumference * (1 - clampedPct);

    return (
        <View
            style={styles.container}
            accessibilityLabel={`${label}: ${Math.round(value)} ${unit} sur ${target} ${unit}`}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: target, now: value }}
        >
            <Svg width={svgSize} height={svgSize}>
                {/* Background circle */}
                <Circle
                    cx={svgSize / 2}
                    cy={svgSize / 2}
                    r={config.radius}
                    stroke={theme.border}
                    strokeWidth={config.stroke}
                    fill="none"
                />
                {/* Progress circle */}
                <Circle
                    cx={svgSize / 2}
                    cy={svgSize / 2}
                    r={config.radius}
                    stroke={color}
                    strokeWidth={config.stroke}
                    fill="none"
                    strokeDasharray={`${circumference}`}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    transform={`rotate(-90, ${svgSize / 2}, ${svgSize / 2})`}
                />
            </Svg>
            {/* Center label */}
            <View style={[styles.center, { width: svgSize, height: svgSize }]}>
                <Typography variant={config.fontSize} color={color} style={{ fontWeight: '700' }}>
                    {Math.round(value)}
                </Typography>
                {size === 'lg' && (
                    <Typography variant="caption" color={theme.textSecondary}>
                        {unit}
                    </Typography>
                )}
            </View>
            <Typography
                variant="caption"
                color={theme.textSecondary}
                align="center"
                style={{ marginTop: Spacing.xs }}
            >
                {label}
            </Typography>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
    },
    center: {
        position: 'absolute',
        top: 0,
        left: 0,
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default React.memo(NutritionRing);
