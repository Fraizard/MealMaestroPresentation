import React from 'react';
import { View, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Typography } from '../../components';
import { Spacing, BorderRadius, SemanticSpacing } from '../../constants';
import { Ingredient } from '../../types';
import { formatMacros } from '../../utils/nutrition';

interface RecipeIngredientForm {
  ingredient_id: string;
  ingredient_name: string;
  quantity: number;
  unit: string;
  is_optional: boolean;
  calories?: number;
  nutrition?: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g?: number;
  } | null;
}

interface IngredientsFormProps {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  searching: boolean;
  searchResults: Ingredient[];
  addIngredient: (ingredient: Ingredient) => void;
  ingredients: RecipeIngredientForm[];
  updateIngredient: (index: number, field: string, value: any) => void;
  setUnitPickerIndex: (index: number | null) => void;
  removeIngredient: (index: number) => void;
  theme: any;
}

export const IngredientsForm: React.FC<IngredientsFormProps> = ({
  searchQuery, setSearchQuery,
  searching, searchResults, addIngredient,
  ingredients, updateIngredient, setUnitPickerIndex, removeIngredient,
  theme
}) => {
  return (
    <View style={styles.formSection}>
      <Typography variant="heading" style={{ marginBottom: Spacing.lg }}>{'🥕 Ingrédients'}</Typography>

      {/* Recherche d'ingrédients */}
      <View style={[styles.searchContainer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Ionicons name="search" size={20} color={theme.textLight} />
        <TextInput
          style={[styles.searchInput, { color: theme.text, backgroundColor: 'transparent', height: '100%', paddingVertical: 0 }]}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Rechercher un ingrédient..."
          placeholderTextColor={theme.textLight}
          selectionColor={theme.primary}
          cursorColor={theme.primary}
        />
        {searching && <ActivityIndicator size="small" color={theme.primary} />}
      </View>

      {/* Résultats de recherche */}
      {searchResults.length > 0 && (
        <View style={[styles.searchResults, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {searchResults.map(ing => (
            <TouchableOpacity
              key={ing.id}
              style={[styles.searchResultItem, { borderBottomColor: theme.border }]}
              onPress={() => addIngredient(ing)}
            >
              <View style={{ flex: 1 }}>
                <Typography variant="body" color={theme.text}>{ing.name}</Typography>
                {formatMacros(ing.nutrition_per_100g) && (
                  <Typography variant="caption" color={theme.textSecondary}>
                    {formatMacros(ing.nutrition_per_100g)}
                  </Typography>
                )}
              </View>
              <Ionicons name="add-circle" size={24} color={theme.primary} />
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Liste des ingrédients ajoutés */}
      <View style={styles.ingredientsList}>
        {ingredients.map((ing, index) => {
          const isUnresolved = ing.ingredient_id?.startsWith('temp_');
          return (
            <View key={index} style={[styles.ingredientItem, { backgroundColor: theme.surface, borderColor: isUnresolved ? theme.warning : theme.border }]}>
              <View style={styles.ingredientInfo}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.xs }}>
                  <Typography variant="body" color={theme.text} style={{ fontWeight: '500' }}>{ing.ingredient_name}</Typography>
                  {isUnresolved ? (
                    <Ionicons name="warning" size={14} color={theme.warning} style={{ marginLeft: 4 }} />
                  ) : (
                    <Ionicons name="checkmark-circle" size={14} color={theme.success} style={{ marginLeft: 4 }} />
                  )}
                </View>
                {isUnresolved && (
                  <Typography variant="caption" color={theme.warning} style={{ marginBottom: Spacing.xs }}>
                    Non trouvé — recherchez un substitut
                  </Typography>
                )}
                <View style={styles.ingredientQuantity}>
                  <TextInput
                    style={[styles.quantityInput, { backgroundColor: theme.background, color: theme.text, height: 40, paddingVertical: 0 }]}
                    value={ing.quantity.toString()}
                    onChangeText={(v) => updateIngredient(index, 'quantity', parseFloat(v) || 0)}
                    keyboardType="numeric"
                    selectionColor={theme.primary}
                    cursorColor={theme.primary}
                  />
                  <TouchableOpacity
                    style={[styles.unitPicker, { backgroundColor: theme.background, borderColor: theme.border }]}
                    onPress={() => setUnitPickerIndex(index)}
                    accessibilityLabel={`Unité : ${ing.unit}. Appuyer pour changer`}
                    accessibilityRole="button"
                  >
                    <Typography variant="body" color={theme.text} style={{ fontSize: 13 }}>{ing.unit}</Typography>
                    <Ionicons name="chevron-down" size={12} color={theme.textSecondary} />
                  </TouchableOpacity>
                </View>
                {ing.calories !== undefined && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                    <Ionicons name="flame-outline" size={12} color={theme.textSecondary} />
                    <Typography variant="label" color={theme.textSecondary} style={{ fontSize: 10, marginLeft: 2 }}>
                      {ing.calories} kcal/100g
                    </Typography>
                  </View>
                )}
                {/* Affichage des macros si disponibles */}
                {ing.nutrition && (
                  <Typography variant="caption" color={theme.textSecondary} style={{ fontSize: 9 }}>
                    P: {Math.round(ing.nutrition.protein_g || 0)}g | G: {Math.round(ing.nutrition.carbs_g || 0)}g | L: {Math.round(ing.nutrition.fat_g || 0)}g | Fi: {Math.round(ing.nutrition.fiber_g || 0)}g
                  </Typography>
                )}
              </View>
              <TouchableOpacity onPress={() => removeIngredient(index)}>
                <Ionicons name="trash-outline" size={20} color={theme.error} />
              </TouchableOpacity>
            </View>
          );
        })}
      </View>

      {ingredients.length === 0 && (
        <Typography variant="body" color={theme.textLight} align="center" style={{ marginTop: Spacing.xl }}>
          Recherchez et ajoutez des ingrédients
        </Typography>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  formSection: {
    marginBottom: SemanticSpacing.SectionGap,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.xl,
    paddingHorizontal: Spacing.md,
    height: 52,
    borderWidth: 1,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
  },
  searchResults: {
    borderRadius: BorderRadius.xl,
    marginTop: Spacing.sm,
    borderWidth: 1,
    overflow: 'hidden',
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderBottomWidth: 1,
  },
  ingredientsList: {
    marginTop: Spacing.md,
  },
  ingredientItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.xl,
    padding: SemanticSpacing.CardPadding,
    marginBottom: SemanticSpacing.ListItemGap,
    borderWidth: 1,
  },
  ingredientInfo: {
    flex: 1,
  },
  ingredientQuantity: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  quantityInput: {
    width: 60,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    textAlign: 'center',
  },
  unitPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minWidth: 64,
    height: 40,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm,
    borderWidth: 1,
  },
});
