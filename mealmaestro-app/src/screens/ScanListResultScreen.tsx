/**
 * ScanListResultScreen - Validation des articles détectés par l'IA
 * Chaque article doit être résolu à un ingrédient de la base de données.
 */

import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, TextInput, Platform, ActivityIndicator } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { logger } from '../utils/logger';
import * as Haptics from 'expo-haptics';

import { Spacing, FontSize, BorderRadius, Shadows, Gradients, SemanticSpacing, WebStyles } from '../constants/theme';
import { Typography, AnimatedButton, GlassCard } from '../components';
import { useTheme, useToast } from '../contexts';
import { RootStackParamList } from '../navigation/MainNavigator';
import { stockService } from '../services/stock.service';
import { ingredientService } from '../services/ingredients.service';
import { useHouseholdStore } from '../stores';
import { Ingredient } from '../types';
import { formatMacros } from '../utils/nutrition';

type ScreenRouteProp = RouteProp<RootStackParamList, 'ScanListResult'>;
type ScreenNavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface ScannedItem {
  name: string;
  quantity: number;
  unit: string;
  category: string;
  raw_text?: string;
  ingredient_id?: string;
  ingredient?: Ingredient;
  matched: boolean;
}

const ScanListResultScreen = () => {
  const navigation = useNavigation<ScreenNavigationProp>();
  const route = useRoute<ScreenRouteProp>();
  const { theme } = useTheme();
  const { showSuccess, showError } = useToast();
  const { activeHousehold } = useHouseholdStore();

  const rawItems = route.params?.items || [];
  const [items, setItems] = useState<ScannedItem[]>(
    rawItems.map((i: any) => ({ ...i, matched: false }))
  );
  const [loading, setLoading] = useState(false);
  const [resolving, setResolving] = useState(true);

  // Per-item search state
  const [searchingIndex, setSearchingIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Ingredient[]>([]);
  const searchTimeout = useRef<NodeJS.Timeout | null>(null);

  // Auto-resolve all items on mount
  useEffect(() => {
    const resolveItems = async () => {
      const resolved = await Promise.all(
        items.map(async (item) => {
          try {
            const response = await ingredientService.search(item.name, 1);
            const match = response.data?.[0];
            if (match) {
              return {
                ...item,
                ingredient_id: match.id,
                ingredient: match,
                matched: true,
                unit: match.default_unit || item.unit,
              };
            }
          } catch (_e) { /* ignore */ }
          return { ...item, matched: false };
        })
      );
      setItems(resolved);
      setResolving(false);
    };
    resolveItems();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearch = (text: string, index: number) => {
    setSearchQuery(text);
    setSearchingIndex(index);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (text.length < 2) {
      setSearchResults([]);
      return;
    }
    searchTimeout.current = setTimeout(async () => {
      try {
        const response = await ingredientService.search(text, 8);
        setSearchResults(response.data || []);
      } catch (_e) {
        setSearchResults([]);
      }
    }, 300);
  };

  const selectIngredient = (index: number, ingredient: Ingredient) => {
    const newItems = [...items];
    newItems[index] = {
      ...newItems[index],
      name: ingredient.name,
      ingredient_id: ingredient.id,
      ingredient,
      matched: true,
      unit: ingredient.default_unit || newItems[index].unit,
    };
    setItems(newItems);
    setSearchingIndex(null);
    setSearchQuery('');
    setSearchResults([]);
  };

  const handleQuantityChange = (index: number, delta: number) => {
    const newItems = [...items];
    const currentQty = parseFloat(newItems[index].quantity as any) || 0;
    newItems[index].quantity = Math.max(0, currentQty + delta);
    setItems(newItems);
  };

  const handleDeleteItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
    if (searchingIndex === index) {
      setSearchingIndex(null);
      setSearchQuery('');
      setSearchResults([]);
    }
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleAddEmptyItem = () => {
    const newIndex = items.length;
    setItems([...items, { name: '', quantity: 1, unit: 'pièce', category: 'other', matched: false }]);
    setSearchingIndex(newIndex);
    setSearchQuery('');
    if (Platform.OS !== 'web') Haptics.selectionAsync();
  };

  const handleConfirm = async () => {
    if (!activeHousehold) return;

    const unresolvedCount = items.filter(i => !i.matched || !i.ingredient_id).length;
    if (unresolvedCount > 0) {
      showError(`${unresolvedCount} article(s) non résolu(s). Associez-les à un ingrédient.`);
      return;
    }

    if (items.length === 0) {
      showError('Aucun article à ajouter');
      return;
    }

    setLoading(true);
    try {
      const response = await stockService.bulkAdd(
        activeHousehold.id,
        items.map(i => ({
          ingredient_id: i.ingredient_id!,
          name: i.ingredient?.name || i.name,
          quantity: i.quantity,
          unit: i.unit,
          location: 'pantry',
        }))
      );

      if (response.success) {
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        showSuccess(`${items.length} articles ajoutés au stock`);
        navigation.navigate('Stock');
      } else {
        throw new Error(response.message || "Erreur lors de l'ajout");
      }
    } catch (error) {
      logger.error(error);
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      showError("Erreur lors de l'ajout des articles");
    } finally {
      setLoading(false);
    }
  };

  const matchedCount = items.filter(i => i.matched).length;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <LinearGradient
        colors={[...Gradients.primary]}
        style={[styles.header, { paddingTop: Platform.OS === 'ios' ? 60 : 40 }]}
      >
        <View style={styles.headerContent}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <Typography variant="heading" color="#FFF">Résultat du Scan</Typography>
          <View style={{ width: 40 }} />
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Typography variant="body" color={theme.textSecondary} style={styles.subtitle}>
          {resolving
            ? 'Résolution des ingrédients...'
            : `${matchedCount}/${items.length} articles associés à la base de données.`
          }
        </Typography>

        {resolving && (
          <ActivityIndicator size="large" color={theme.primary} style={{ marginVertical: Spacing.xl }} />
        )}

        {!resolving && items.map((item, index) => (
          <GlassCard key={index} style={styles.itemCard} intensity={20}>
            <View style={styles.cardHeader}>
              <Ionicons
                name={item.matched ? 'checkmark-circle' : 'alert-circle'}
                size={22}
                color={item.matched ? theme.success : theme.warning}
                style={{ marginRight: Spacing.sm }}
              />

              {/* Matched: show name + macros. Unmatched: show search input */}
              {item.matched && searchingIndex !== index ? (
                <TouchableOpacity
                  style={{ flex: 1 }}
                  onPress={() => {
                    setSearchingIndex(index);
                    setSearchQuery(item.name);
                  }}
                >
                  <Typography variant="body" style={{ fontWeight: '600' }}>
                    {item.ingredient?.name || item.name}
                  </Typography>
                  {formatMacros(item.ingredient?.nutrition_per_100g) && (
                    <Typography variant="caption" color={theme.textSecondary}>
                      {formatMacros(item.ingredient?.nutrition_per_100g)}
                    </Typography>
                  )}
                </TouchableOpacity>
              ) : (
                <View style={{ flex: 1 }}>
                  <TextInput
                    style={[styles.nameInput, { color: theme.text, borderBottomColor: theme.primary, borderBottomWidth: 1 }]}
                    value={searchingIndex === index ? searchQuery : item.name}
                    onChangeText={(text) => handleSearch(text, index)}
                    placeholder="Rechercher un ingrédient..."
                    placeholderTextColor={theme.textLight}
                    autoFocus={searchingIndex === index && !item.matched}
                    onFocus={() => {
                      setSearchingIndex(index);
                      setSearchQuery(item.name);
                    }}
                  />
                  {!item.matched && item.name !== '' && searchingIndex !== index && (
                    <Typography variant="caption" color={theme.warning}>
                      Non résolu — appuyez pour rechercher
                    </Typography>
                  )}
                </View>
              )}

              <TouchableOpacity onPress={() => handleDeleteItem(index)} style={styles.deleteButton}>
                <Ionicons name="close-circle" size={24} color={theme.error} />
              </TouchableOpacity>
            </View>

            {/* Search suggestions dropdown */}
            {searchingIndex === index && searchResults.length > 0 && (
              <View style={[styles.suggestionsContainer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                {searchResults.map((ingredient) => (
                  <TouchableOpacity
                    key={ingredient.id}
                    style={[styles.suggestionItem, { borderBottomColor: theme.border }, WebStyles.cursorPointer]}
                    onPress={() => selectIngredient(index, ingredient)}
                  >
                    <Ionicons name="nutrition-outline" size={16} color={theme.primary} style={{ marginRight: Spacing.xs }} />
                    <View style={{ flex: 1 }}>
                      <Typography variant="bodySmall">{ingredient.name}</Typography>
                      {formatMacros(ingredient.nutrition_per_100g) && (
                        <Typography variant="caption" color={theme.textSecondary}>
                          {formatMacros(ingredient.nutrition_per_100g)}
                        </Typography>
                      )}
                    </View>
                    <Ionicons name="add-circle-outline" size={18} color={theme.primary} />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Quantity + Unit row */}
            <View style={styles.row}>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Typography variant="caption" color={theme.textSecondary}>Quantité</Typography>
                <View style={styles.qtyContainer}>
                  <TouchableOpacity
                    onPress={() => handleQuantityChange(index, -1)}
                    style={[styles.qtyBtn, { borderColor: theme.border }]}
                  >
                    <Ionicons name="remove" size={16} color={theme.text} />
                  </TouchableOpacity>
                  <TextInput
                    style={[styles.qtyInput, { color: theme.text }]}
                    value={item.quantity.toString()}
                    keyboardType="numeric"
                    onChangeText={(text) => {
                      const newItems = [...items];
                      newItems[index] = { ...newItems[index], quantity: parseFloat(text) || 0 };
                      setItems(newItems);
                    }}
                  />
                  <TouchableOpacity
                    onPress={() => handleQuantityChange(index, 1)}
                    style={[styles.qtyBtn, { borderColor: theme.border }]}
                  >
                    <Ionicons name="add" size={16} color={theme.text} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Typography variant="caption" color={theme.textSecondary}>Unité</Typography>
                <Typography variant="bodySmall" color={theme.text} style={styles.unitDisplay}>
                  {item.unit}
                </Typography>
              </View>
            </View>
          </GlassCard>
        ))}

        {!resolving && (
          <TouchableOpacity
            style={[styles.addButton, { borderColor: theme.primary }]}
            onPress={handleAddEmptyItem}
          >
            <Ionicons name="add-circle-outline" size={24} color={theme.primary} />
            <Typography variant="body" color={theme.primary}>Ajouter un article manquant</Typography>
          </TouchableOpacity>
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      <View style={[styles.footer, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
        <AnimatedButton
          title={loading ? 'Ajout en cours...' : `Ajouter ${matchedCount} article${matchedCount > 1 ? 's' : ''}`}
          onPress={handleConfirm}
          variant="primary"
          fullWidth
          loading={loading}
          disabled={matchedCount === 0 || resolving}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingBottom: Spacing.lg,
    paddingHorizontal: SemanticSpacing.ScreenPadding,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
  },
  content: {
    padding: SemanticSpacing.ScreenPadding,
    paddingTop: Spacing.xl,
  },
  subtitle: {
    marginBottom: Spacing.lg,
    textAlign: 'center',
  },
  itemCard: {
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderRadius: BorderRadius.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  nameInput: {
    fontSize: FontSize.md,
    fontWeight: '600',
    flex: 1,
    paddingVertical: 4,
  },
  deleteButton: {
    padding: 4,
    marginLeft: Spacing.sm,
  },
  suggestionsContainer: {
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
    maxHeight: 200,
    overflow: 'hidden',
    ...Shadows.md,
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.lg,
  },
  inputGroup: {
    gap: Spacing.xs,
  },
  qtyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  qtyBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyInput: {
    fontSize: FontSize.md,
    fontWeight: 'bold',
    textAlign: 'center',
    minWidth: 40,
  },
  unitDisplay: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: BorderRadius.lg,
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.lg,
    borderTopWidth: 1,
    paddingBottom: Platform.OS === 'ios' ? 40 : Spacing.lg,
  },
});

export default ScanListResultScreen;
