import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Typography } from '../index';
import { MealCell } from './MealCell';
import { DayMeals } from '../../services/planning.service';
import { SemanticSpacing, Spacing } from '../../constants';

export interface MobileDayViewProps {
  day: DayMeals;
  onMealPress: (meal: any | null, day: DayMeals, mealType: string) => void;
  onDelete: (meal: any, e: any) => void;
  onConsume: (meal: any, e: any) => void;
  onUnconsume: (meal: any, e: any) => void;
  onLeftovers: (meal: any, e: any) => void;
  onLongPress: (meal: any) => void;
  getMealIcon: (type: string) => string;
  getMealLabel: (type: string) => string;
  theme: any;
  isToday: boolean;
  isHistoryMode: boolean;
  isPastDay: boolean;
  isChild: boolean;
  activeHousehold: any;
  width: number;
}

export const MobileDayView: React.FC<MobileDayViewProps> = React.memo(({
  day, onMealPress, onDelete, onConsume, onUnconsume, onLeftovers, onLongPress,
  getMealIcon, getMealLabel, theme, isToday, isHistoryMode, isPastDay, isChild, activeHousehold, width
}) => {
  return (
    <View style={{ width: width, paddingHorizontal: SemanticSpacing.ScreenPadding }}>
      <View style={[styles.mobileDayHeader, isToday && { backgroundColor: theme.primary + '15', borderColor: theme.primary, borderWidth: 1 }]}>
        <Typography variant="subheading" style={{ textTransform: 'capitalize', fontWeight: '700' }} color={isToday ? theme.primary : theme.text}>
          {day.dayName}
        </Typography>
        <Typography variant="caption" color={theme.textSecondary}>
          {new Date(day.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
        </Typography>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        {(['breakfast', 'lunch', 'snack', 'dinner'] as const).map((mealType) => {
          const meal = day.meals[mealType];
          return (
            <View key={mealType} style={styles.mobileMealRow}>
              <View style={styles.mobileMealHeader}>
                <Ionicons name={getMealIcon(mealType) as any} size={22} color={theme.primary} style={{ marginRight: 8 }} />
                <Typography variant="subheading" style={{ fontWeight: '600', flex: 1 }}>
                  {getMealLabel(mealType)}
                </Typography>
              </View>

              <View style={{ height: 140, marginBottom: Spacing.md }}>
                <MealCell
                  meal={meal}
                  day={day}
                  mealType={mealType}
                  onPress={() => onMealPress(meal, day, mealType)}
                  onDelete={(e: any) => onDelete(meal, e)}
                  onConsume={(e: any) => onConsume(meal, e)}
                  onUnconsume={(e: any) => onUnconsume(meal, e)}
                  onLeftovers={meal?.status === 'consumed' && activeHousehold ? (e: any) => onLeftovers(meal, e) : undefined}
                  onLongPress={meal?.status === 'consumed' ? () => onLongPress(meal) : undefined}
                  theme={theme}
                  isToday={isToday}
                  isHistoryMode={isHistoryMode}
                  isPastDay={isPastDay}
                  isChild={isChild}
                />
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  mobileDayHeader: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    marginBottom: Spacing.md,
    borderRadius: 12,
  },
  mobileMealRow: {
    marginBottom: Spacing.lg,
  },
  mobileMealHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
});
