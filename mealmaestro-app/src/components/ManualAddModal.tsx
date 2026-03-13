/**
 * ManualAddModal - Modal d'ajout manuel d'ingrédient au stock
 *
 * Permet de rechercher un ingrédient dans la base de données (OpenFoodFacts/Interne)
 * et de l'ajouter au stock avec quantité et emplacement.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View, StyleSheet, Modal, TouchableOpacity, TextInput,
  ActivityIndicator, ScrollView, Platform, KeyboardAvoidingView
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, BorderRadius, Shadows, LayoutConstraints, WebStyles } from '../constants/theme';
import { logger } from '../utils/logger';
import Typography from './Typography';
import AnimatedButton from './AnimatedButton';
import { ingredientService } from '../services/ingredients.service';
import { stockService } from '../services/stock.service';
import { Ingredient } from '../types';
import { useTheme } from '../contexts';
import { formatMacros } from '../utils/nutrition';
import { convertUnit, REFERENCE_UNIT_GROUPS, normalizeUnit } from '../utils/units';
import { useHouseholdStore } from '../stores';
import { useEscapeClose, useBreakpoint } from '../hooks';

interface ManualAddModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const LOCATIONS = [
  { value: 'fridge', label: 'Frigo', icon: 'snow-outline' },
  { value: 'pantry', label: 'Placard', icon: 'file-tray-stacked-outline' },
  { value: 'freezer', label: 'Congélateur', icon: 'cube-outline' },
  { value: 'other', label: 'Autre', icon: 'archive-outline' },
];

const ManualAddModal: React.FC<ManualAddModalProps> = ({ visible, onClose, onSuccess }) => {
  const { theme } = useTheme();
  const { activeHousehold } = useHouseholdStore();
  const { isDesktop } = useBreakpoint();

  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);

  // Selection state
  const [selectedIngredient, setSelectedIngredient] = useState<Ingredient | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('g');
  const [showUnitPicker, setShowUnitPicker] = useState(false);
  const [location, setLocation] = useState('fridge');
  const [adding, setAdding] = useState(false);

  const searchTimeout = useRef<NodeJS.Timeout | null>(null);

  useEscapeClose(visible ? onClose : undefined);

  // Reset state on open
  useEffect(() => {
    if (visible) {
      setSearchQuery('');
      setSuggestions([]);
      setSelectedIngredient(null);
      setQuantity('1');
      setUnit('g');
      setShowUnitPicker(false);
      setLocation('fridge');
      setAdding(false);
    }
  }, [visible]);

  // Search logic
  const handleSearch = (text: string) => {
    setSearchQuery(text);

    if (searchTimeout.current) clearTimeout(searchTimeout.current);

    if (text.length < 2) {
      setSuggestions([]);
      return;
    }

    setSearching(true);
    searchTimeout.current = setTimeout(async () => {
      try {
        const response = await ingredientService.search(text, 5);
        setSuggestions(response.data || []);
      } catch (error) {
        logger.error('Search error:', error);
      } finally {
        setSearching(false);
      }
    }, 400);
  };

  const handleSelectIngredient = (ingredient: Ingredient) => {
    setSelectedIngredient(ingredient);
    setUnit(normalizeUnit(ingredient.default_unit || 'g'));
    setShowUnitPicker(false);
    setSuggestions([]);
    setSearchQuery('');
  };

  const handleUnitSelect = (newUnit: string) => {
    const qty = parseFloat(quantity.replace(',', '.'));
    if (!isNaN(qty) && qty > 0) {
      const converted = convertUnit(qty, unit, newUnit);
      if (converted !== null) {
        setQuantity(String(parseFloat(converted.toFixed(4))));
      }
    }
    setUnit(newUnit);
    setShowUnitPicker(false);
  };

  const handleBackToSearch = () => {
    setSearchQuery(''); // Start fresh search
    setSelectedIngredient(null);
    setSuggestions([]);
  };

  const handleAdd = async () => {
    if (!activeHousehold || !selectedIngredient) return;

    // Validation
    const qty = parseFloat(quantity.replace(',', '.'));
    if (isNaN(qty) || qty <= 0) {
      // Should show error toast or visual feedback
      return;
    }

    setAdding(true);
    try {
      await stockService.addItem(activeHousehold.id, {
        ingredient_id: selectedIngredient.id,
        quantity: qty,
        unit: unit || normalizeUnit(selectedIngredient.default_unit || 'pièce'),
        location: location as any,
      });
      onSuccess();
      onClose();
    } catch (error) {
      logger.error('Add item error:', error);
      // Show error
    } finally {
      setAdding(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalOverlay}
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
        />

        <Animated.View
          entering={FadeIn.duration(150)}
          style={[
            styles.modalContent,
            { backgroundColor: theme.surface, ...Shadows.xl, maxWidth: LayoutConstraints.maxModalWidth }
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <Typography variant="heading">
              {selectedIngredient ? 'Détails du produit' : 'Ajouter un produit'}
            </Typography>
            {selectedIngredient && (
              <TouchableOpacity onPress={handleBackToSearch} style={{ position: 'absolute', left: 0 }}>
                <Ionicons name="arrow-back" size={24} color={theme.text} />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={24} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Step 1: Search */}
          {!selectedIngredient && (
            <View style={styles.stepContainer}>
              <View style={[styles.searchContainer, { backgroundColor: theme.background, borderColor: theme.border }]}>
                <Ionicons name="search" size={20} color={theme.textLight} />
                <TextInput
                  style={[styles.searchInput, { color: theme.text }]}
                  placeholder="Rechercher (ex: Pomme, Lait...)"
                  placeholderTextColor={theme.textLight}
                  value={searchQuery}
                  onChangeText={handleSearch}
                  autoFocus
                />
                {searching && <ActivityIndicator size="small" color={theme.primary} />}
              </View>

              <ScrollView
                style={[styles.suggestionsList, { maxHeight: isDesktop ? 400 : 300 }]}
                keyboardShouldPersistTaps="handled"
              >
                {suggestions.length > 0 ? (
                  suggestions.map((item, index) => (
                    <TouchableOpacity
                      key={item.id}
                      style={[styles.suggestionItem, { borderBottomColor: theme.border }]}
                      onPress={() => handleSelectIngredient(item)}
                    >
                      <View style={[styles.suggestionIcon, { backgroundColor: theme.primary + '15' }]}>
                        <Ionicons name="nutrition-outline" size={18} color={theme.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Typography variant="body">{item.name}</Typography>
                        <Typography variant="caption" color={theme.textSecondary}>
                          {item.category}{formatMacros(item.nutrition_per_100g) ? ` · ${formatMacros(item.nutrition_per_100g)}` : ''}
                        </Typography>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color={theme.textLight} />
                    </TouchableOpacity>
                  ))
                ) : searchQuery.length > 2 && !searching ? (
                  <View style={styles.emptyState}>
                    <Typography variant="body" color={theme.textSecondary}>Aucun résultat trouvé</Typography>
                    <Typography variant="caption" color={theme.textLight}>Essayez un autre terme</Typography>
                  </View>
                ) : null}
              </ScrollView>
            </View>
          )}

          {/* Step 2: Details */}
          {selectedIngredient && (
            <View style={styles.stepContainer}>
              <View style={[styles.selectedHeader, { borderBottomColor: theme.border }]}>
                <View style={[styles.selectedIcon, { backgroundColor: theme.primary + '20' }]}>
                  <Ionicons name="nutrition" size={32} color={theme.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Typography variant="subheading">{selectedIngredient.name}</Typography>
                  <Typography variant="caption" color={theme.textSecondary}>{selectedIngredient.category}</Typography>
                  {formatMacros(selectedIngredient.nutrition_per_100g) && (
                    <Typography variant="caption" color={theme.primary} style={{ marginTop: 2 }}>
                      {formatMacros(selectedIngredient.nutrition_per_100g)}
                    </Typography>
                  )}
                </View>
              </View>

              <ScrollView style={{ flexGrow: 1 }}>
                {/* Quantity */}
                <View style={styles.formSection}>
                  <Typography variant="label" color={theme.textSecondary} style={{ marginBottom: Spacing.xs }}>
                    QUANTITÉ
                  </Typography>
                  <View style={styles.row}>
                    <TextInput
                      style={[styles.input, styles.qtyInput, { backgroundColor: theme.background, color: theme.text, borderColor: theme.border }]}
                      value={quantity}
                      onChangeText={setQuantity}
                      keyboardType="numeric"
                      placeholder="1"
                      placeholderTextColor={theme.textLight}
                    />
                    <TouchableOpacity
                      style={[styles.unitPickerBtn, { backgroundColor: theme.background, borderColor: showUnitPicker ? theme.primary : theme.border }]}
                      onPress={() => setShowUnitPicker(v => !v)}
                      accessibilityLabel={`Unité : ${unit}. Appuyer pour changer`}
                      accessibilityRole="button"
                    >
                      <Typography variant="body" color={theme.text} style={{ fontSize: 15 }}>{unit}</Typography>
                      <Ionicons name={showUnitPicker ? 'chevron-up' : 'chevron-down'} size={14} color={theme.textSecondary} />
                    </TouchableOpacity>
                  </View>

                </View>

                {/* Location */}
                <View style={styles.formSection}>
                  <Typography variant="label" color={theme.textSecondary} style={{ marginBottom: Spacing.xs }}>
                    EMPLACEMENT
                  </Typography>
                  <View style={styles.locationGrid}>
                    {LOCATIONS.map(loc => (
                      <TouchableOpacity
                        key={loc.value}
                        style={[
                          styles.locationCard,
                          { backgroundColor: theme.background, borderColor: theme.border },
                          location === loc.value && { backgroundColor: theme.primary + '15', borderColor: theme.primary }
                        ]}
                        onPress={() => setLocation(loc.value)}
                      >
                        <Ionicons
                          name={loc.icon as any}
                          size={20}
                          color={location === loc.value ? theme.primary : theme.textSecondary}
                        />
                        <Typography
                          variant="caption"
                          color={location === loc.value ? theme.primary : theme.textSecondary}
                          align="center"
                          style={{ marginTop: 2, fontSize: 10 }}
                        >
                          {loc.label}
                        </Typography>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </ScrollView>

              <View style={styles.footer}>
                <AnimatedButton
                  title={adding ? "Ajout..." : "Ajouter au stock"}
                  onPress={handleAdd}
                  variant="primary"
                  icon="add-circle"
                  loading={adding}
                  fullWidth
                />
              </View>
            </View>
          )}
        </Animated.View>
      </KeyboardAvoidingView>

      {/* Picker d'unité — Modal superposé */}
      <Modal
        visible={showUnitPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowUnitPicker(false)}
      >
        <TouchableOpacity
          style={styles.unitPickerOverlay}
          activeOpacity={1}
          onPress={() => setShowUnitPicker(false)}
        >
          <TouchableOpacity activeOpacity={1} onPress={e => e.stopPropagation()}>
            <Animated.View entering={FadeIn.duration(150)} style={[styles.unitPickerPanel, { backgroundColor: theme.surface }]}>
              <Typography variant="subheading" align="center" style={{ marginBottom: Spacing.lg }}>
                Choisir une unité
              </Typography>
              {REFERENCE_UNIT_GROUPS.map(group => (
                <View key={group.label} style={{ marginBottom: Spacing.md }}>
                  <Typography variant="label" color={theme.textSecondary} style={{ marginBottom: Spacing.xs }}>
                    {group.label.toUpperCase()}
                  </Typography>
                  <View style={styles.unitChipRow}>
                    {(group.units as unknown as string[]).map(u => {
                      const isSelected = unit === u;
                      return (
                        <TouchableOpacity
                          key={u}
                          style={[
                            styles.unitChip,
                            {
                              backgroundColor: isSelected ? theme.primary : theme.background,
                              borderColor: isSelected ? theme.primary : theme.border,
                            }
                          ]}
                          onPress={() => handleUnitSelect(u)}
                          accessibilityLabel={u}
                          accessibilityState={{ selected: isSelected }}
                        >
                          <Typography
                            variant="body"
                            color={isSelected ? theme.onPrimary : theme.text}
                            style={{ fontWeight: isSelected ? '600' : '400', fontSize: 13 }}
                          >
                            {u}
                          </Typography>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}
            </Animated.View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  modalContent: {
    width: '100%',
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    maxHeight: '90%',
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
    position: 'relative',
    minHeight: 32,
  },
  closeBtn: {
    position: 'absolute',
    right: 0,
    padding: Spacing.xs,
  },
  stepContainer: {
    gap: Spacing.md,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    height: 48,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    height: '100%',
  },
  suggestionsList: {
    marginTop: Spacing.xs,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    gap: Spacing.md,
  },
  suggestionIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  selectedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    marginBottom: Spacing.md,
  },
  selectedIcon: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  formSection: {
    marginBottom: Spacing.lg,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  input: {
    height: 48,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
  },
  qtyInput: {
    flex: 1,
  },
  unitPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flex: 1,
    height: 48,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
  },
  unitPickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  unitPickerPanel: {
    width: 300,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
  },
  unitChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  unitChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
  },
  locationGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  locationCard: {
    width: '48%', // Force 2 columns with slight gap
    height: 80, // Fixed compact height
    padding: Spacing.xs,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    marginTop: Spacing.sm,
  },
});

export default ManualAddModal;
