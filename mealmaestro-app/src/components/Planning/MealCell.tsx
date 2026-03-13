import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Typography } from '../index';
import { getAuthSource } from '../../utils/images';

export interface MealCellProps {
  meal: any;
  day: any;
  mealType: string;
  onPress: () => void;
  onDelete: (e: any) => void;
  onConsume: (e: any) => void;
  onUnconsume: (e: any) => void;
  onLeftovers?: (e: any) => void;
  onLongPress?: () => void;
  theme: any;
  isToday: boolean;
  isHistoryMode: boolean;
  isPastDay: boolean;
  isChild?: boolean;
}

export const MealCell: React.FC<MealCellProps> = ({
  meal, day, mealType, onPress, onDelete, onConsume, onUnconsume, onLeftovers, onLongPress, theme, isToday, isHistoryMode, isPastDay, isChild
}) => {
  const isConsumed = meal?.status === 'consumed';
  const hasNotes = !!meal?.notes;
  const wasEdited = !!meal?.actual_recipe_id;

  const getStatusIcon = () => {
    if (!meal) return null;
    if (isConsumed) return { icon: 'checkmark-circle' as const, color: theme.primary };
    if (isPastDay) return { icon: 'play-skip-forward' as const, color: theme.textLight };
    return { icon: 'restaurant' as const, color: theme.primary };
  };

  const statusIcon = getStatusIcon();

  return (
    <TouchableOpacity
      style={[
        styles.gridCell,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
        !meal && {
          justifyContent: 'center',
          alignItems: 'center',
        },
        meal && {
          backgroundColor: theme.primary + '15',
          borderColor: theme.primary + '40'
        },
        isConsumed && {
          backgroundColor: theme.primary + '15',
          borderColor: theme.primary + '40'
        },
        isPastDay && !isConsumed && meal && {
          backgroundColor: theme.textLight + '10',
          borderColor: theme.textLight + '30',
        },
        isToday && { borderWidth: 2, borderColor: theme.primary + '60' }
      ]}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.7}
    >
      {meal ? (
        <>
          {meal.recipe?.image_url && (
            <Image
              source={getAuthSource(meal.recipe.image_url)!}
              style={styles.gridMealImage}
              contentFit="cover"
              transition={200}
            />
          )}

          {isHistoryMode && statusIcon && (
            <View style={styles.statusIconContainer}>
              <Ionicons name={statusIcon.icon} size={14} color={statusIcon.color} />
            </View>
          )}

          {(wasEdited || hasNotes) && (
            <View style={[styles.editedBadge, { backgroundColor: theme.warning }]}>
              <Ionicons name="pencil" size={8} color={theme.onPrimary} />
            </View>
          )}

          {!isHistoryMode && !isChild && (
            <View style={styles.actionButtonsContainer}>
              {!isConsumed ? (
                <TouchableOpacity
                  onPress={onConsume}
                  style={[styles.actionBtn, { backgroundColor: theme.surface }]}
                  accessibilityLabel="Marquer consommé"
                  activeOpacity={0.6}
                >
                  <Ionicons name="checkmark" size={13} color={theme.primary} />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={onUnconsume}
                  style={[styles.actionBtn, { backgroundColor: theme.primary, borderColor: theme.primary }]}
                  accessibilityLabel="Annuler la consommation"
                  activeOpacity={0.6}
                >
                  <Ionicons name="checkmark" size={13} color={theme.onPrimary} />
                </TouchableOpacity>
              )}
              {isConsumed && onLeftovers && (
                <TouchableOpacity
                  onPress={onLeftovers}
                  style={[styles.actionBtn, { backgroundColor: theme.surface }]}
                  accessibilityLabel="Garder comme restes"
                  activeOpacity={0.6}
                >
                  <Ionicons name="copy-outline" size={13} color={theme.warning} />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={onDelete}
                style={[styles.actionBtn, { backgroundColor: theme.surface }]}
                accessibilityLabel="Supprimer du planning"
                activeOpacity={0.6}
              >
                <Ionicons name="close" size={13} color={theme.error} />
              </TouchableOpacity>
            </View>
          )}

          {meal.recipe?.image_url ? (
            <LinearGradient
              colors={['transparent', 'rgba(0,0,0,0.75)']}
              style={styles.gridCellBanner}
            >
              <Typography
                variant="caption"
                color="#FFFFFF"
                style={[
                  styles.gridCellTitle,
                  isConsumed ? { textDecorationLine: 'line-through' as const, opacity: 0.8 } : {},
                  isPastDay && !isConsumed ? { opacity: 0.5 } : {},
                ]}
                numberOfLines={2}
              >
                {meal.recipe?.title || 'Repas'}
              </Typography>
            </LinearGradient>
          ) : (
            <Typography
              variant="caption"
              color={isConsumed ? theme.primary : isPastDay && !isConsumed ? theme.textLight : theme.text}
              style={[
                styles.gridCellTitle,
                isConsumed ? { textDecorationLine: 'line-through' as const, opacity: 0.8 } : {},
                isPastDay && !isConsumed ? { opacity: 0.5 } : {},
              ]}
              numberOfLines={3}
            >
              {meal.recipe?.title || 'Repas'}
            </Typography>
          )}
        </>
      ) : (
        <Ionicons name="add" size={20} color={theme.textLight} />
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  gridCell: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    height: '100%',
  },
  gridMealImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  statusIconContainer: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 12,
    padding: 4,
    zIndex: 2,
  },
  editedBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    padding: 4,
    borderRadius: 12,
    zIndex: 2,
  },
  actionButtonsContainer: {
    position: 'absolute',
    top: 6,
    right: 6,
    flexDirection: 'column',
    gap: 6,
    zIndex: 3,
  },
  actionBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  gridCellBanner: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 8,
    paddingTop: 16,
  },
  gridCellTitle: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
});
