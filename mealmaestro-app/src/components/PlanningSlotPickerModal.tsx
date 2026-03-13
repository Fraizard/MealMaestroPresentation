import React, { useState } from 'react';
import { View, StyleSheet, Modal, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, BorderRadius, Shadows, SemanticSpacing } from '../constants';
import Typography from './Typography';
import { useTheme } from '../contexts/ThemeContext';
import * as Haptics from 'expo-haptics';

interface PlanningSlotPickerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (date: string, mealType: string) => void;
  weekDays: { date: string; dayName: string }[];
}

const MEAL_TYPES = [
  { key: 'breakfast', label: 'Petit-déjeuner', icon: 'cafe-outline' },
  { key: 'lunch', label: 'Déjeuner', icon: 'sunny-outline' },
  { key: 'dinner', label: 'Dîner', icon: 'moon-outline' },
  { key: 'snack', label: 'Snack', icon: 'nutrition-outline' },
];

const PlanningSlotPickerModal: React.FC<PlanningSlotPickerModalProps> = ({
  visible,
  onClose,
  onSelect,
  weekDays
}) => {
  const { theme } = useTheme();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedMealType, setSelectedMealType] = useState<string | null>(null);

  // Pre-select today if visible changes to true and nothing selected
  React.useEffect(() => {
    if (visible && !selectedDate) {
      const today = new Date().toISOString().split('T')[0];
      const hasToday = weekDays.some(d => d.date === today);
      if (hasToday) setSelectedDate(today);
      else if (weekDays.length > 0) setSelectedDate(weekDays[0].date);
    }
  }, [visible, weekDays]);

  const handleConfirm = () => {
    if (selectedDate && selectedMealType) {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      onSelect(selectedDate, selectedMealType);
      // Reset for next time
      setSelectedMealType(null);
    }
  };

  const isReady = !!selectedDate && !!selectedMealType;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.container, { backgroundColor: theme.surface }]}>
          <View style={styles.header}>
            <Typography variant="heading" style={{ fontSize: 18, fontWeight: '700' }}>
              Choisir un créneau
            </Typography>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={theme.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.content}>
            {/* Day Selection */}
            <Typography variant="subheading" style={styles.sectionTitle}>
              Jour
            </Typography>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.daysRow}>
              {weekDays.map((day) => {
                const isSelected = selectedDate === day.date;
                return (
                  <TouchableOpacity
                    key={day.date}
                    style={[
                      styles.dayChip,
                      {
                        backgroundColor: isSelected ? theme.primary : theme.surfaceVariant,
                        borderColor: isSelected ? theme.primary : theme.border
                      }
                    ]}
                    onPress={() => {
                      setSelectedDate(day.date);
                      if (Platform.OS !== 'web') Haptics.selectionAsync();
                    }}
                  >
                    <Typography
                      variant="caption"
                      color={isSelected ? theme.onPrimary : theme.textSecondary}
                      style={{ textTransform: 'uppercase', fontWeight: '700', fontSize: 10 }}
                    >
                      {day.dayName.slice(0, 3)}
                    </Typography>
                    <Typography
                      variant="body"
                      color={isSelected ? theme.onPrimary : theme.text}
                      style={{ fontWeight: '600' }}
                    >
                      {new Date(day.date).getDate()}
                    </Typography>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Meal Type Selection */}
            <Typography variant="subheading" style={styles.sectionTitle}>
              Repas
            </Typography>
            <View style={styles.mealTypesGrid}>
              {MEAL_TYPES.map((type) => {
                const isSelected = selectedMealType === type.key;
                return (
                  <TouchableOpacity
                    key={type.key}
                    style={[
                      styles.mealTypeCard,
                      {
                        backgroundColor: isSelected ? theme.primary + '15' : theme.surface,
                        borderColor: isSelected ? theme.primary : theme.border
                      }
                    ]}
                    onPress={() => {
                      setSelectedMealType(type.key);
                      if (Platform.OS !== 'web') Haptics.selectionAsync();
                    }}
                  >
                    <Ionicons
                      name={type.icon as any}
                      size={24}
                      color={isSelected ? theme.primary : theme.textSecondary}
                    />
                    <Typography
                      variant="bodySmall"
                      color={isSelected ? theme.primary : theme.text}
                      style={{ marginTop: 4, fontWeight: isSelected ? '600' : '400' }}
                    >
                      {type.label}
                    </Typography>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <TouchableOpacity
              style={[
                styles.confirmBtn,
                { backgroundColor: isReady ? theme.primary : theme.border },
                !isReady && { opacity: 0.5 }
              ]}
              disabled={!isReady}
              onPress={handleConfirm}
            >
              <Typography variant="body" color={isReady ? theme.onPrimary : theme.textSecondary} style={{ fontWeight: '600' }}>
                Valider
              </Typography>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  container: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
    borderRadius: BorderRadius.lg,
    ...Shadows.lg,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  closeBtn: {
    padding: 4,
  },
  content: {
    paddingHorizontal: Spacing.lg,
  },
  sectionTitle: {
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
    fontWeight: '600',
  },
  daysRow: {
    gap: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  dayChip: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    minWidth: 50,
  },
  mealTypesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  mealTypeCard: {
    width: '48%', // roughly half
    aspectRatio: 1.5,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    padding: Spacing.lg,
    borderTopWidth: 1,
  },
  confirmBtn: {
    paddingVertical: 14,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default PlanningSlotPickerModal;
