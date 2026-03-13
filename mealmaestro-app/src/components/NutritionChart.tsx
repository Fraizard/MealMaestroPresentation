import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import Typography from './Typography';
import { useTheme } from '../contexts/ThemeContext';
import { Spacing } from '../constants/theme';
import { getMacroColor } from '../constants';

interface NutritionChartProps {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  servings: number;
}

export const NutritionChart: React.FC<NutritionChartProps> = ({
  calories,
  protein,
  carbs,
  fat,
  fiber = 0,
  servings
}) => {
  const { theme } = useTheme();
  const size = 180;
  const strokeWidth = 14;
  const center = size / 2;
  const radius = (size - strokeWidth) / 2;

  const proteinCals = protein * 4;
  const carbsCals = carbs * 4;
  const fatCals = fat * 9;
  const fiberCals = fiber * 2;
  const totalCals = proteinCals + carbsCals + fatCals + fiberCals || 1;

  const proteinPct = proteinCals / totalCals;
  const carbsPct = carbsCals / totalCals;
  const fatPct = fatCals / totalCals;
  const fiberPct = fiberCals / totalCals;

  const proteinAngle = proteinPct * 360;
  const carbsAngle = carbsPct * 360;
  const fatAngle = fatPct * 360;

  const polarToCartesian = (centerX: number, centerY: number, r: number, angleInDegrees: number) => {
    const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
    return {
      x: centerX + (r * Math.cos(angleInRadians)),
      y: centerY + (r * Math.sin(angleInRadians))
    };
  };

  const createArc = (startAngle: number, endAngle: number) => {
    const start = polarToCartesian(center, center, radius, endAngle);
    const end = polarToCartesian(center, center, radius, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';

    return [
      'M', start.x, start.y,
      'A', radius, radius, 0, largeArcFlag, 0, end.x, end.y
    ].join(' ');
  };

  return (
    <View style={styles.container}>
      <View style={styles.chartContainer}>
        <Svg width={size} height={size}>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={theme.border}
            strokeWidth={strokeWidth}
            fill="transparent"
          />

          {totalCals > 1 && (
            <>
              {proteinPct > 0 && (
                <Path
                  d={createArc(0, proteinAngle)}
                  stroke={getMacroColor(theme, 'protein_g')}
                  strokeWidth={strokeWidth}
                  fill="transparent"
                  strokeLinecap="round"
                />
              )}
              {carbsPct > 0 && (
                <Path
                  d={createArc(proteinAngle, proteinAngle + carbsAngle)}
                  stroke={getMacroColor(theme, 'carbs_g')}
                  strokeWidth={strokeWidth}
                  fill="transparent"
                  strokeLinecap="round"
                />
              )}
              {fatPct > 0 && (
                <Path
                  d={createArc(proteinAngle + carbsAngle, proteinAngle + carbsAngle + fatAngle)}
                  stroke={getMacroColor(theme, 'fat_g')}
                  strokeWidth={strokeWidth}
                  fill="transparent"
                  strokeLinecap="round"
                />
              )}
              {fiberPct > 0 && (
                <Path
                  d={createArc(proteinAngle + carbsAngle + fatAngle, 360)}
                  stroke={getMacroColor(theme, 'fiber_g')}
                  strokeWidth={strokeWidth}
                  fill="transparent"
                  strokeLinecap="round"
                />
              )}
            </>
          )}
        </Svg>

        <View style={[styles.centerText, { width: size - strokeWidth * 2, height: size - strokeWidth * 2, borderRadius: size }]}>
          <Typography variant="heading" style={{ fontSize: 28, lineHeight: 32 }}>
            {Math.round(calories * servings)}
          </Typography>
          <Typography variant="caption" color={theme.textSecondary}>
            kcal
          </Typography>
        </View>
      </View>

      <View style={styles.legendContainer}>
        <LegendItem color={getMacroColor(theme, 'protein_g')} label="Protéines" value={`${Math.round(protein * servings)}g`} percent={Math.round(proteinPct * 100)} />
        <LegendItem color={getMacroColor(theme, 'carbs_g')} label="Glucides" value={`${Math.round(carbs * servings)}g`} percent={Math.round(carbsPct * 100)} />
        <LegendItem color={getMacroColor(theme, 'fat_g')} label="Lipides" value={`${Math.round(fat * servings)}g`} percent={Math.round(fatPct * 100)} />
        <LegendItem color={getMacroColor(theme, 'fiber_g')} label="Fibres" value={`${Math.round(fiber * servings)}g`} percent={Math.round(fiberPct * 100)} />
      </View>
    </View>
  );
};

const LegendItem = ({ color, label, value, percent }: { color: string, label: string, value: string, percent: number }) => (
  <View style={styles.legendItem}>
    <View style={[styles.dot, { backgroundColor: color }]} />
    <View style={{ flex: 1 }}>
      <Typography variant="caption" color="textSecondary">{label}</Typography>
      <Typography variant="bodySmall" style={{ fontWeight: '600' }}>{value} ({percent}%)</Typography>
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginVertical: Spacing.md,
  },
  chartContainer: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerText: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  legendContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 2,
  }
});
