import React from 'react';
import { View, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Typography } from '../index';
import { MealCell } from './MealCell';
import { DayMeals } from '../../services/planning.service';
import { SemanticSpacing, Spacing, BorderRadius } from '../../constants';

export interface PlanningDesktopGridProps {
  weekData: { days: DayMeals[] } | null;
  onMealPress: (meal: any | null, day: DayMeals, mealType: string) => void;
  onDelete: (meal: any, e: any) => void;
  onConsume: (meal: any, e: any) => void;
  onUnconsume: (meal: any, e: any) => void;
  onLeftovers: (meal: any, e: any) => void;
  onLongPress: (meal: any) => void;
  getMealIcon: (type: string) => string;
  getMealLabel: (type: string) => string;
  getDayNutrition: (day: DayMeals) => any;
  refreshing: boolean;
  onRefresh: () => void;
  theme: any;
  isToday: (dateStr: string) => boolean;
  isHistoryMode: boolean;
  isPastDay: (dateStr: string) => boolean;
  isChild: boolean;
  activeHousehold: any;
  insets: any;
}

export const PlanningDesktopGrid: React.FC<PlanningDesktopGridProps> = React.memo(({
  weekData, onMealPress, onDelete, onConsume, onUnconsume, onLeftovers, onLongPress,
  getMealIcon, getMealLabel, getDayNutrition, refreshing, onRefresh, theme,
  isToday, isHistoryMode, isPastDay, isChild, activeHousehold, insets
}) => {
  return (
    <View style={{ flex: 1, marginTop: -10 }}>
      <View style={{
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        paddingTop: Spacing.lg,
        backgroundColor: theme.background,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        paddingBottom: Spacing.sm,
        zIndex: 10,
      }}>
        <View style={styles.gridHeaderRow}>
          <View style={[styles.gridLabelCell, { backgroundColor: 'transparent' }]} />
          {weekData?.days.map((day, index) => (
            <View
              key={day.date}
              style={[
                styles.gridDayHeader,
                isToday(day.date) && { backgroundColor: theme.primary + '20', borderRadius: 8 }
              ]}
            >
              <Typography
                variant="caption"
                color={isToday(day.date) ? theme.primary : theme.text}
                style={styles.gridDayName}
              >
                {day.dayName.slice(0, 3)}
              </Typography>
              <Typography
                variant="body"
                color={isToday(day.date) ? theme.primary : theme.textSecondary}
                style={styles.gridDayDate}
              >
                {new Date(day.date).getDate()}
              </Typography>
            </View>
          ))}
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        removeClippedSubviews={true}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 100 + insets.bottom }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[theme.primary]}
            tintColor={theme.primary}
          />
        }
      >
        {/* Vue Grille Horizontale - Contenu */}
        <View style={[styles.weekGrid, { paddingTop: 0 }]}>

          {/* Lignes de repas */}
          {(['breakfast', 'lunch', 'snack', 'dinner'] as const).map((mealType) => (
            <View key={mealType} style={styles.gridMealRow}>
              {/* Label du type de repas */}
              <View style={[styles.gridLabelCell, { backgroundColor: theme.surface }]}>
                <Ionicons name={getMealIcon(mealType) as any} size={16} color={theme.primary} style={styles.gridMealIcon} />
                <Typography variant="caption" color={theme.textSecondary} style={styles.gridMealLabel}>
                  {getMealLabel(mealType).slice(0, 6)}
                </Typography>
              </View>

              {/* Cellules pour chaque jour */}
              {weekData?.days.map((day) => {
                const meal = day.meals[mealType];

                return (
                  <View key={`${day.date}-${mealType}`} style={{ flex: 1, marginRight: Spacing.sm }}>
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
                      isToday={isToday(day.date)}
                      isHistoryMode={isHistoryMode}
                      isPastDay={isPastDay(day.date)}
                      isChild={isChild}
                    />
                  </View>
                );
              })}
            </View>
          ))}
        </View>

        {/* Day nutrition summary row (history mode) */}
        {isHistoryMode && weekData?.days && (
          <View style={styles.dayNutritionRow}>
            <View style={styles.gridLabelCell} />
            {weekData.days.map((day) => {
              const dayNutrition = getDayNutrition(day);
              return (
                <View key={`nutr-${day.date}`} style={styles.dayNutritionCell}>
                  {dayNutrition.calories > 0 ? (
                    <>
                      <Typography variant="caption" color={theme.primary} style={{ fontWeight: '600' }}>
                        {Math.round(dayNutrition.calories)}
                      </Typography>
                      <Typography variant="caption" color={theme.textSecondary} style={{ fontSize: 9 }}>
                        kcal
                      </Typography>
                    </>
                  ) : (
                    <Typography variant="caption" color={theme.textLight}>-</Typography>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Espace en bas */}
        <View style={{ height: 100 }} />
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  weekGrid: {
    flex: 1,
    paddingHorizontal: SemanticSpacing.ScreenPadding,
    paddingTop: Spacing.lg,
  },
  gridHeaderRow: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
  },
  gridLabelCell: {
    width: 50,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: BorderRadius.md,
  },
  gridDayHeader: {
    flex: 1,
    marginRight: Spacing.sm,
    alignItems: 'center',
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.md,
  },
  gridDayName: {
    textTransform: 'uppercase',
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 2,
  },
  gridDayDate: {
    fontWeight: 'bold',
    fontSize: 16,
  },
  gridMealRow: {
    flexDirection: 'row',
    marginBottom: Spacing.md,
    flex: 1,
  },
  gridMealIcon: {
    fontSize: 20,
    marginBottom: 2,
  },
  gridMealLabel: {
    fontSize: 10,
    textAlign: 'center',
  },
  dayNutritionRow: {
    flexDirection: 'row',
    marginTop: Spacing.sm,
    paddingHorizontal: SemanticSpacing.ScreenPadding,
    paddingBottom: Spacing.xl,
  },
  dayNutritionCell: {
    flex: 1,
    marginRight: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
