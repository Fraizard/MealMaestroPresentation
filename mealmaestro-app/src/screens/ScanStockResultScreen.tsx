import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Image, Platform, FlatList } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { logger } from '../utils/logger';
import { formatMacros } from '../utils/nutrition';

import { Spacing, BorderRadius, Shadows } from '../constants';
import Typography from '../components/Typography';
import GlassCard from '../components/GlassCard';
import LoadingOverlay from '../components/LoadingOverlay';
import ManualAddModal from '../components/ManualAddModal';
import { useTheme, useToast } from '../contexts';
import { stockService } from '../services/stock.service';
import { useHouseholdStore } from '../stores';
import { RootStackParamList } from '../navigation/MainNavigator';

type ScanStockResultRouteProp = RouteProp<RootStackParamList, 'ScanStockResult'>;

interface ScannedItem {
  name: string; // The detected name
  matched_name?: string; // The DB name if found
  ingredient_id?: string;
  quantity: number;
  unit: string;
  match_found: boolean;
  category?: string;
  location?: string;
  confidence?: string;
  nutrition_per_100g?: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g?: number;
  };
}

const ScanStockResultScreen = () => {
  const { theme, isDark } = useTheme();
  const navigation = useNavigation<any>();
  const route = useRoute<ScanStockResultRouteProp>();
  const { analysisResult, imageUri } = route.params || {};
  const { activeHousehold } = useHouseholdStore();
  const { showSuccess, showError } = useToast();

  // Local state for the items list (mutable)
  const [items, setItems] = useState<ScannedItem[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (analysisResult?.analysis?.ingredients) {
      setItems(analysisResult.analysis.ingredients);
    }
  }, [analysisResult]);

  const handleQuantityChange = (index: number, delta: number) => {
    const newItems = [...items];
    const currentQty = parseFloat(newItems[index].quantity as any) || 0;
    newItems[index].quantity = Math.max(0, currentQty + delta);
    setItems(newItems);
  };

  const handleRemoveItem = (index: number) => {
    const newItems = [...items];
    newItems.splice(index, 1);
    setItems(newItems);
  };

  const handleSave = async () => {
    if (!activeHousehold) return;

    // Filter out items with 0 quantity
    const itemsToAdd = items.filter(i => i.quantity > 0 && i.match_found && i.ingredient_id);
    const unmatchedItems = items.filter(i => i.quantity > 0 && !i.match_found);

    if (itemsToAdd.length === 0 && unmatchedItems.length === 0) {
      showError('Aucun article valide à ajouter.');
      return;
    }

    if (unmatchedItems.length > 0) {
      showError(`Attention: ${unmatchedItems.length} articles ne sont pas reconnus et seront ignorés.`);
      // In a real app we would force user to fix them, but here we proceed with valid ones
      if (itemsToAdd.length === 0) return;
    }

    setSaving(true);
    try {
      await stockService.bulkAdd(activeHousehold.id, itemsToAdd.map(i => ({
        ingredient_id: i.ingredient_id!,
        name: i.matched_name || i.name,
        quantity: i.quantity,
        unit: i.unit,
        location: i.location || 'fridge'
      })));

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      showSuccess(`${itemsToAdd.length} articles ajoutés au stock !`);
      navigation.navigate('Stock');
    } catch (error) {
      logger.error('Failed to bulk add stock:', error);
      showError('Erreur lors de la sauvegarde du stock.');
    } finally {
      setSaving(false);
    }
  };

  const renderItem = ({ item, index }: { item: ScannedItem; index: number }) => (
    <GlassCard style={styles.itemCard}>
      <View style={styles.itemIcon}>
        <Ionicons
          name={item.match_found ? "checkmark-circle" : "alert-circle"}
          size={24}
          color={item.match_found ? theme.success : theme.warning}
        />
      </View>
      <View style={styles.itemInfo}>
        <Typography variant="body" style={{ fontWeight: '600' }}>
          {item.matched_name || item.name}
        </Typography>
        {!item.match_found && (
          <Typography variant="caption" color={theme.warning}>
            Ingrédient non reconnu (sera ignoré)
          </Typography>
        )}
        {item.match_found && item.name !== item.matched_name && (
          <Typography variant="caption" color={theme.textSecondary}>
            Détecté: {item.name}
          </Typography>
        )}
        {item.match_found && formatMacros(item.nutrition_per_100g) && (
          <Typography variant="caption" color={theme.textSecondary}>
            {formatMacros(item.nutrition_per_100g)}
          </Typography>
        )}
      </View>

      {/* Quantity Controls */}
      <View style={styles.qtyContainer}>
        <TouchableOpacity onPress={() => handleQuantityChange(index, -1)} style={[styles.qtyBtn, { borderColor: theme.border }]}>
          <Ionicons name="remove" size={16} color={theme.text} />
        </TouchableOpacity>
        <Typography variant="body" style={{ marginHorizontal: 8, minWidth: 20, textAlign: 'center' }}>
          {item.quantity}
        </Typography>
        <TouchableOpacity onPress={() => handleQuantityChange(index, 1)} style={[styles.qtyBtn, { borderColor: theme.border }]}>
          <Ionicons name="add" size={16} color={theme.text} />
        </TouchableOpacity>
        <Typography variant="caption" color={theme.textSecondary} style={{ marginLeft: 4 }}>
          {item.unit}
        </Typography>
      </View>

      <TouchableOpacity onPress={() => handleRemoveItem(index)} style={styles.deleteBtn}>
        <Ionicons name="trash-outline" size={20} color={theme.error} />
      </TouchableOpacity>
    </GlassCard>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <LinearGradient
        colors={isDark ? ['#1A1A2E', '#16213E'] : ['#FDFBF7', '#F5F3EF']}
        style={StyleSheet.absoluteFill}
      />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <Typography variant="heading" style={{ flex: 1, textAlign: 'center' }}>
          Validation du Scan
        </Typography>
        <View style={{ width: 40 }} />
      </View>

      {/* Image Preview (Small) */}
      {imageUri && (
        <View style={styles.imagePreviewContainer}>
          <Image source={{ uri: imageUri }} style={styles.imagePreview} />
          <View style={styles.imageOverlay} />
          <Typography variant="caption" color="#FFF" style={styles.imageLabel}>
            Photo analysée
          </Typography>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.listContent}>
        <Typography variant="subheading" style={{ marginLeft: Spacing.lg, marginBottom: Spacing.sm }}>
          Articles détectés ({items.length})
        </Typography>

        {items.length === 0 ? (
          <Typography variant="body" align="center" color={theme.textSecondary} style={{ marginTop: Spacing.xl }}>
            Aucun article détecté.
          </Typography>
        ) : (
          items.map((item, index) => (
            <View key={index} style={{ marginBottom: Spacing.md, paddingHorizontal: Spacing.lg }}>
              {renderItem({ item, index })}
            </View>
          ))
        )}
      </ScrollView>

      {/* Footer Actions */}
      <View style={[styles.footer, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: theme.primary }]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <Typography variant="body" color="#FFF">Enregistrement...</Typography>
          ) : (
            <Typography variant="body" color="#FFF" style={{ fontWeight: 'bold' }}>
              Ajouter au Stock
            </Typography>
          )}
        </TouchableOpacity>
      </View>

      <LoadingOverlay visible={saving} message="Ajout au stock..." />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: Spacing.md,
    paddingHorizontal: Spacing.lg,
    zIndex: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  imagePreviewContainer: {
    height: 120,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  imagePreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  imageOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  imageLabel: {
    position: 'absolute',
    bottom: 8,
    left: 12,
    fontWeight: '600',
  },
  listContent: {
    paddingBottom: 100,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
  },
  itemIcon: {
    marginRight: Spacing.md,
  },
  itemInfo: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  qtyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteBtn: {
    padding: 4,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.lg,
    paddingBottom: Platform.OS === 'ios' ? 34 : Spacing.lg,
    borderTopWidth: 1,
  },
  saveBtn: {
    height: 50,
    borderRadius: BorderRadius.xl,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.md,
  },
});

export default ScanStockResultScreen;
