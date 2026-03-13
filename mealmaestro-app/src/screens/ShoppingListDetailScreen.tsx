import React, { useState, useCallback, useRef } from 'react';
import {
    View, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, ActivityIndicator, RefreshControl, Modal, Platform, Alert, KeyboardAvoidingView
} from 'react-native';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Spacing, BorderRadius, SemanticSpacing, LayoutConstraints, WebStyles, Shadows, Gradients } from '../constants/theme';
import { getCategoryLabel, getCategoryIcon } from '../constants/categories';
import { Typography, PriceInput, BudgetProgressBar, GradientHeader, EmptyStateCard } from '../components';
import { shoppingService, ShoppingItem, ShoppingList } from '../services/shopping.service';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ingredientService } from '../services/ingredients.service';
import { Ingredient } from '../types';
import { useHouseholdStore } from '../stores';
import { useTheme, useToast } from '../contexts';
import { useBreakpoint, useEscapeClose, useIsChild } from '../hooks';
import { RootStackParamList } from '../navigation/MainNavigator';
import { logger } from '../utils/logger';
import { formatMacros } from '../utils/nutrition';
import { formatWeekLabel } from '../utils/dates';

type DetailRouteProp = RouteProp<RootStackParamList, 'ShoppingListDetail'>;
type DetailNavigationProp = NativeStackNavigationProp<RootStackParamList>;

const ShoppingListDetailScreen = () => {
    const { theme } = useTheme();
    const { showSuccess, showError } = useToast();
    const navigation = useNavigation<DetailNavigationProp>();
    const route = useRoute<DetailRouteProp>();
    const { listId } = route.params;
    const insets = useSafeAreaInsets();
    const { activeHousehold } = useHouseholdStore();
    const { isTablet } = useBreakpoint();
    const { isChild } = useIsChild();

    const [list, setList] = useState<ShoppingList | null>(null);
    const [items, setItems] = useState<ShoppingItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [newItemName, setNewItemName] = useState('');
    const [showCompleted, setShowCompleted] = useState(true);

    // Autocompletion
    const [suggestions, setSuggestions] = useState<Ingredient[]>([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const searchTimeout = useRef<NodeJS.Timeout | null>(null);

    // Selected item for quantity/unit input
    const [pendingItem, setPendingItem] = useState<{ ingredient: Ingredient } | null>(null);
    const [pendingQuantity, setPendingQuantity] = useState('1');
    const [pendingUnit, setPendingUnit] = useState('');

    // Modal generation
    const [showGenerateModal, setShowGenerateModal] = useState(false);
    const [generating, setGenerating] = useState(false);

    useEscapeClose(showGenerateModal ? () => setShowGenerateModal(false) : undefined);

    const isReadOnly = list?.status === 'completed';

    const loadList = async () => {
        if (!activeHousehold) return;
        try {
            setLoading(true);
            const response = await shoppingService.getListById(activeHousehold.id, listId);
            setList(response.data);
            setItems(response.data.items || []);
        } catch (error) {
            logger.error('Error loading shopping list:', error);
            showError('Impossible de charger la liste');
        } finally {
            setLoading(false);
        }
    };

    // Load on mount
    React.useEffect(() => {
        loadList();
    }, [listId, activeHousehold]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        await loadList();
        setRefreshing(false);
    }, [activeHousehold, listId]);

    // Ingredient search with debounce
    const searchIngredients = (text: string) => {
        setNewItemName(text);
        if (searchTimeout.current) clearTimeout(searchTimeout.current);
        if (text.length < 2) {
            setSuggestions([]);
            setShowSuggestions(false);
            return;
        }
        searchTimeout.current = setTimeout(async () => {
            try {
                const response = await ingredientService.search(text, 5);
                setSuggestions(response.data || []);
                setShowSuggestions(true);
            } catch (error) {
                logger.info('Search error:', error);
            }
        }, 300);
    };

    const selectSuggestion = (ingredient: Ingredient) => {
        setShowSuggestions(false);
        setNewItemName('');
        setPendingItem({ ingredient });
        setPendingQuantity('1');
        setPendingUnit(ingredient.default_unit || 'g');
    };

    const cancelPending = () => {
        setPendingItem(null);
        setPendingQuantity('1');
        setPendingUnit('');
    };

    const confirmPendingItem = async () => {
        if (!activeHousehold || !list || !pendingItem?.ingredient) return;
        const qty = parseFloat(pendingQuantity) || 1;
        const data = {
            ingredient_id: pendingItem.ingredient.id,
            quantity: qty,
            unit: pendingUnit || pendingItem.ingredient.default_unit || 'pièce',
        };
        try {
            const response = await shoppingService.addItem(activeHousehold.id, list.id, data);
            setItems(prev => [...prev, response.data]);
            showSuccess(`"${pendingItem.ingredient.name}" ajouté`);
        } catch (error) {
            showError("Erreur lors de l'ajout");
        }
        cancelPending();
    };

    const handleGenerateFromPlanning = async (days: number) => {
        if (!activeHousehold || !list) return;
        setGenerating(true);
        const today = new Date();
        const endDate = new Date(today);
        endDate.setDate(endDate.getDate() + days);
        const start_date = today.toISOString().split('T')[0];
        const end_date = endDate.toISOString().split('T')[0];
        try {
            const response = await shoppingService.generateFromPlanning(
                activeHousehold.id, list.id,
                { start_date, end_date, deduct_stock: true }
            );
            showSuccess(response.message || `${response.data.added} ingrédients ajoutés`);
            setShowGenerateModal(false);
            await loadList();
        } catch (error: any) {
            showError(error.response?.data?.message || 'Erreur lors de la génération');
        } finally {
            setGenerating(false);
        }
    };

    const toggleItem = async (item: ShoppingItem) => {
        if (!activeHousehold || !list || isReadOnly) return;
        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(item.is_checked ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
        }
        const prevItems = items;
        setItems(items.map(i => i.id === item.id ? { ...i, is_checked: !i.is_checked } : i));
        try {
            await shoppingService.updateItem(activeHousehold.id, list.id, item.id, { is_checked: !item.is_checked });
        } catch (error) {
            logger.info('Error toggling item:', error);
            setItems(prevItems);
        }
    };

    const handlePriceChange = async (item: ShoppingItem, price: number) => {
        if (!activeHousehold || !list) return;
        setItems(items.map(i => i.id === item.id ? { ...i, actual_price: price } : i));
        try {
            await shoppingService.updateItem(activeHousehold.id, list.id, item.id, { actual_price: price });
        } catch (error) {
            logger.info('Error updating price:', error);
        }
    };

    const addItem = () => {
        if (!newItemName.trim()) return;
        if (suggestions.length > 0) {
            // Sélectionner automatiquement la première suggestion
            selectSuggestion(suggestions[0]);
        } else {
            showError('Aucun ingrédient trouvé. Recherchez dans la base de données.');
        }
    };

    const deleteItem = async (itemId: string) => {
        if (!activeHousehold || !list) return;
        const prevItems = items;
        setItems(items.filter(i => i.id !== itemId));
        try {
            await shoppingService.deleteItem(activeHousehold.id, list.id, itemId);
        } catch (error) {
            logger.info('Error deleting item:', error);
            setItems(prevItems);
        }
    };

    const clearCompleted = async () => {
        if (!activeHousehold || !list) return;
        const prevItems = items;
        setItems(items.filter(i => !i.is_checked));
        try {
            await shoppingService.clearChecked(activeHousehold.id, list.id);
        } catch (error) {
            logger.info('Error clearing checked:', error);
            setItems(prevItems);
        }
    };

    const handleCompleteList = async () => {
        if (!activeHousehold || !list) return;

        const doComplete = async () => {
            try {
                await shoppingService.completeList(activeHousehold.id, list.id);
                showSuccess('Liste terminée');
                navigation.goBack();
            } catch (error) {
                showError('Erreur lors de la finalisation');
            }
        };

        if (Platform.OS === 'web') {
            if (confirm('Terminer cette liste ? Elle sera archivée.')) {
                await doComplete();
            }
        } else {
            Alert.alert(
                'Terminer la liste',
                'Cette liste sera archivée. Continuer ?',
                [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Terminer', style: 'destructive', onPress: doComplete },
                ]
            );
        }
    };

    if (loading) {
        return (
            <View style={[styles.container, styles.centered, { backgroundColor: theme.background }]}>
                <ActivityIndicator size="large" color={theme.primary} />
            </View>
        );
    }

    const uncheckedItems = items.filter(item => !item.is_checked);
    const checkedItems = items.filter(item => item.is_checked);

    const groupedItems: Record<string, ShoppingItem[]> = {};
    uncheckedItems.forEach(item => {
        const category = item.ingredient?.category || 'other';
        if (!groupedItems[category]) groupedItems[category] = [];
        groupedItems[category].push(item);
    });

    const progress = items.length > 0 ? Math.round((checkedItems.length / items.length) * 100) : 0;

    const getItemName = (item: ShoppingItem) => item.ingredient?.name || item.custom_name || 'Article';

    return (
        <KeyboardAvoidingView
            style={[styles.container, { backgroundColor: theme.background }]}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            {/* Header Gradient */}
            <GradientHeader useGradientPreset style={styles.headerContainer}>
                <Animated.View entering={FadeIn.duration(300)} style={styles.headerContent}>
                    <View style={styles.headerTop}>
                        <TouchableOpacity
                            onPress={() => navigation.goBack()}
                            style={[styles.backButton, WebStyles.cursorPointer]}
                            accessibilityLabel="Retour"
                            accessibilityRole="button"
                        >
                            <Ionicons name="arrow-back" size={24} color="#FFF" />
                        </TouchableOpacity>

                        <View style={styles.titleContainer}>
                            <Typography variant="display" color="#FFF" style={{ fontSize: 22 }} numberOfLines={1}>
                                {list?.week_reference ? formatWeekLabel(list.week_reference) : (list?.name || 'Liste de courses')}
                            </Typography>
                        </View>

                        <View style={styles.headerActions}>
                            {!isReadOnly && !isChild && (
                                <>
                                    <TouchableOpacity
                                        style={[styles.actionButton, { backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.primary }, WebStyles.cursorPointer]}
                                        onPress={() => setShowGenerateModal(true)}
                                        accessibilityLabel="Générer depuis le planning"
                                        accessibilityRole="button"
                                    >
                                        <Ionicons name="sparkles" size={18} color={theme.primary} />
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.actionButton, { backgroundColor: 'rgba(255,255,255,0.2)' }, WebStyles.cursorPointer]}
                                        onPress={handleCompleteList}
                                        accessibilityLabel="Terminer la liste"
                                        accessibilityRole="button"
                                    >
                                        <Ionicons name="checkmark-done" size={18} color="#FFF" />
                                    </TouchableOpacity>
                                </>
                            )}
                            {isReadOnly && (
                                <View style={[styles.badge, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                                    <Typography variant="caption" color="#FFF">Terminée</Typography>
                                </View>
                            )}
                        </View>
                    </View>
                </Animated.View>
            </GradientHeader>

            {/* Floating Progress bar */}
            <Animated.View
                entering={FadeInDown.delay(100).duration(280)}
                style={[styles.progressFloater, { backgroundColor: theme.surface, ...Shadows.md }]}
            >
                <View style={styles.progressContainer}>
                    <View
                        style={[styles.progressBar, { backgroundColor: theme.border }]}
                        accessibilityRole="progressbar"
                        accessibilityValue={{ min: 0, max: 100, now: progress }}
                    >
                        <View style={[styles.progressFill, { width: `${progress}%`, backgroundColor: theme.primary }]} />
                    </View>
                    <Typography variant="bodySmall" color={theme.textSecondary} style={styles.progressText}>
                        {checkedItems.length}/{items.length}
                    </Typography>
                </View>
            </Animated.View>

            {/* Add item input (hidden in read-only) */}
            {!isReadOnly && !pendingItem && (
                <View style={styles.addItemContainer}>
                    <View style={{ flex: 1, position: 'relative', zIndex: 100 }}>
                        <TextInput
                            style={[styles.addItemInput, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
                            value={newItemName}
                            onChangeText={searchIngredients}
                            placeholder="Ajouter un article..."
                            placeholderTextColor={theme.textLight}
                            onSubmitEditing={addItem}
                            returnKeyType="done"
                            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                            accessibilityLabel="Ajouter un article"
                        />
                        {showSuggestions && suggestions.length > 0 && (
                            <View style={[styles.suggestionsContainer, { backgroundColor: theme.surface, borderColor: theme.border, ...Shadows.lg }]}>
                                {suggestions.map((ingredient, index) => (
                                    <TouchableOpacity
                                        key={ingredient.id}
                                        style={[
                                            styles.suggestionItem,
                                            index < suggestions.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border },
                                            WebStyles.cursorPointer,
                                        ]}
                                        onPress={() => selectSuggestion(ingredient)}
                                        accessibilityLabel={`Ajouter ${ingredient.name}`}
                                        accessibilityRole="button"
                                    >
                                        <Ionicons name="nutrition-outline" size={18} color={theme.primary} style={{ marginRight: Spacing.sm }} />
                                        <View style={{ flex: 1 }}>
                                            <Typography variant="body">{ingredient.name}</Typography>
                                            <Typography variant="caption" color={theme.textSecondary}>
                                                {ingredient.default_unit || 'g'}{ingredient.category ? ` · ${ingredient.category}` : ''}{formatMacros(ingredient.nutrition_per_100g) ? ` · ${formatMacros(ingredient.nutrition_per_100g)}` : ''}
                                            </Typography>
                                        </View>
                                        <Ionicons name="add-circle-outline" size={20} color={theme.primary} />
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}
                    </View>
                    <TouchableOpacity
                        style={[styles.addItemButton, { backgroundColor: theme.primary }, WebStyles.cursorPointer]}
                        onPress={addItem}
                        accessibilityLabel="Ajouter l'article"
                        accessibilityRole="button"
                    >
                        <Ionicons name="add" size={24} color={theme.onPrimary} />
                    </TouchableOpacity>
                </View>
            )}

            {/* Pending item — quantity & unit picker */}
            {!isReadOnly && pendingItem && (
                <Animated.View
                    entering={FadeInDown.duration(200)}
                    style={[styles.pendingCard, { backgroundColor: theme.surface, ...Shadows.md }]}
                >
                    <View style={styles.pendingHeader}>
                        <Ionicons name="nutrition-outline" size={20} color={theme.primary} />
                        <View style={{ flex: 1, marginLeft: Spacing.sm }}>
                            <Typography variant="body" style={{ fontWeight: '600' }}>
                                {pendingItem.ingredient.name}
                            </Typography>
                            {formatMacros(pendingItem.ingredient.nutrition_per_100g) && (
                                <Typography variant="caption" color={theme.textSecondary}>
                                    {formatMacros(pendingItem.ingredient.nutrition_per_100g)}
                                </Typography>
                            )}
                        </View>
                        <TouchableOpacity onPress={cancelPending} style={WebStyles.cursorPointer} accessibilityLabel="Annuler">
                            <Ionicons name="close" size={22} color={theme.textSecondary} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.pendingRow}>
                        <View style={{ flex: 1 }}>
                            <Typography variant="caption" color={theme.textSecondary} style={{ marginBottom: 4 }}>Quantité</Typography>
                            <TextInput
                                style={[styles.pendingInput, { backgroundColor: theme.background, borderColor: theme.border, color: theme.text }]}
                                value={pendingQuantity}
                                onChangeText={setPendingQuantity}
                                keyboardType="numeric"
                                selectTextOnFocus
                                autoFocus
                                accessibilityLabel="Quantité"
                            />
                        </View>
                        <View style={{ flex: 1.5 }}>
                            <Typography variant="caption" color={theme.textSecondary} style={{ marginBottom: 4 }}>Unité</Typography>
                            <View style={styles.unitRow}>
                                {['g', 'kg', 'mL', 'L', 'pièce'].map(u => (
                                    <TouchableOpacity
                                        key={u}
                                        style={[
                                            styles.unitChip,
                                            { borderColor: theme.border },
                                            pendingUnit === u && { backgroundColor: theme.primary, borderColor: theme.primary },
                                            WebStyles.cursorPointer,
                                        ]}
                                        onPress={() => setPendingUnit(u)}
                                        accessibilityLabel={`Unité ${u}`}
                                        accessibilityRole="radio"
                                        accessibilityState={{ selected: pendingUnit === u }}
                                    >
                                        <Typography
                                            variant="caption"
                                            color={pendingUnit === u ? theme.onPrimary : theme.text}
                                            style={{ fontWeight: pendingUnit === u ? '700' : '400' }}
                                        >
                                            {u}
                                        </Typography>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>
                    </View>

                    <TouchableOpacity
                        style={[styles.confirmButton, { backgroundColor: theme.primary }, WebStyles.cursorPointer]}
                        onPress={confirmPendingItem}
                        accessibilityLabel="Confirmer l'ajout"
                        accessibilityRole="button"
                    >
                        <Ionicons name="checkmark" size={20} color={theme.onPrimary} />
                        <Typography variant="body" color={theme.onPrimary} style={{ marginLeft: Spacing.xs, fontWeight: '600' }}>
                            Ajouter
                        </Typography>
                    </TouchableOpacity>
                </Animated.View>
            )}

            <ScrollView
                style={[styles.content, { maxWidth: LayoutConstraints.maxContentWidth, alignSelf: 'center' as const, width: '100%' }]}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.primary]} />
                }
            >
                {/* Items grouped by category */}
                {Object.entries(groupedItems).map(([category, categoryItems]) => (
                    <View key={category} style={styles.categorySection}>
                        <Typography variant="label" color={theme.textSecondary} style={styles.categoryTitle}>
                            {getCategoryIcon(category)} {getCategoryLabel(category)}
                        </Typography>
                        {categoryItems.map(item => (
                            <View
                                key={item.id}
                                style={[styles.itemRow, { backgroundColor: theme.surface }]}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: false }}
                                accessibilityLabel={getItemName(item)}
                            >
                                {/* Checkbox — tap zone dédiée */}
                                <TouchableOpacity
                                    style={[styles.checkboxHitArea, WebStyles.cursorPointer]}
                                    onPress={() => toggleItem(item)}
                                    disabled={isReadOnly}
                                    accessibilityLabel={`Cocher ${getItemName(item)}`}
                                >
                                    <View style={[styles.checkbox, { borderColor: theme.primary }]} />
                                </TouchableOpacity>

                                {/* Info */}
                                <View style={styles.itemInfo}>
                                    <Typography variant="body">{getItemName(item)}</Typography>
                                    <View style={styles.itemMetaRow}>
                                        <Typography variant="bodySmall" color={theme.textSecondary}>
                                            {item.quantity} {item.unit || 'unité'}
                                        </Typography>
                                        {item.estimated_price != null && parseFloat(String(item.estimated_price)) > 0 && (
                                            <View style={[styles.priceBadge, { backgroundColor: theme.primary + '12' }]}>
                                                <Typography variant="caption" color={theme.primary}>
                                                    ~{parseFloat(String(item.estimated_price)).toFixed(2)}€
                                                </Typography>
                                            </View>
                                        )}
                                    </View>
                                    {formatMacros(item.ingredient?.nutrition_per_100g) && (
                                        <Typography variant="caption" color={theme.textLight}>
                                            {formatMacros(item.ingredient?.nutrition_per_100g)}
                                        </Typography>
                                    )}
                                </View>

                                {/* Delete */}
                                {!isReadOnly && (
                                    <TouchableOpacity
                                        style={[styles.deleteButton, WebStyles.cursorPointer]}
                                        onPress={() => deleteItem(item.id)}
                                        accessibilityLabel={`Supprimer ${getItemName(item)}`}
                                        accessibilityRole="button"
                                    >
                                        <Ionicons name="close-circle" size={20} color={theme.textLight} />
                                    </TouchableOpacity>
                                )}
                            </View>
                        ))}
                    </View>
                ))}

                {uncheckedItems.length === 0 && items.length > 0 && (
                    <EmptyStateCard
                        icon="checkmark-done-circle-outline"
                        iconSize={56}
                        iconColor={theme.primary}
                        title="Tout est fait !"
                        message="Tous les articles ont été cochés"
                    />
                )}

                {items.length === 0 && (
                    <EmptyStateCard
                        icon="cart-outline"
                        iconSize={56}
                        title="Liste vide"
                        message={isReadOnly ? 'Cette liste ne contenait aucun article' : 'Ajoutez des articles ou générez depuis le planning'}
                    />
                )}

                {/* Checked items — section dépliable */}
                {checkedItems.length > 0 && (
                    <View style={styles.completedSection}>
                        <TouchableOpacity
                            style={[styles.completedHeader, WebStyles.cursorPointer]}
                            onPress={() => setShowCompleted(!showCompleted)}
                            accessibilityLabel={showCompleted ? 'Masquer les articles complétés' : 'Afficher les articles complétés'}
                        >
                            <View style={styles.completedHeaderLeft}>
                                <Ionicons
                                    name={showCompleted ? 'chevron-down' : 'chevron-forward'}
                                    size={20}
                                    color={theme.textSecondary}
                                />
                                <Typography variant="bodySmall" color={theme.textSecondary} style={styles.completedTitleMargin}>
                                    Dans le panier ({checkedItems.length})
                                </Typography>
                            </View>
                            {!isReadOnly && (
                                <TouchableOpacity
                                    onPress={clearCompleted}
                                    style={WebStyles.cursorPointer}
                                    accessibilityLabel="Effacer les articles complétés"
                                    accessibilityRole="button"
                                >
                                    <Typography variant="bodySmall" color={theme.error}>Effacer</Typography>
                                </TouchableOpacity>
                            )}
                        </TouchableOpacity>

                        {showCompleted && checkedItems.map(item => (
                            <View
                                key={item.id}
                                style={[styles.itemRow, { backgroundColor: theme.surface, opacity: 0.85 }]}
                            >
                                {/* Checkbox checked — tap to uncheck */}
                                <TouchableOpacity
                                    style={[styles.checkboxHitArea, WebStyles.cursorPointer]}
                                    onPress={() => toggleItem(item)}
                                    disabled={isReadOnly}
                                    accessibilityLabel={`Décocher ${getItemName(item)}`}
                                >
                                    <View style={[styles.checkbox, { backgroundColor: theme.primary, borderColor: theme.primary }]}>
                                        <Ionicons name="checkmark" size={14} color={theme.onPrimary} />
                                    </View>
                                </TouchableOpacity>

                                {/* Info */}
                                <View style={styles.itemInfo}>
                                    <Typography variant="body" color={theme.textSecondary} style={styles.itemNameCompleted}>
                                        {getItemName(item)}
                                    </Typography>
                                    <Typography variant="caption" color={theme.textLight}>
                                        {item.quantity} {item.unit || 'unité'}
                                    </Typography>
                                    {formatMacros(item.ingredient?.nutrition_per_100g) && (
                                        <Typography variant="caption" color={theme.textLight}>
                                            {formatMacros(item.ingredient?.nutrition_per_100g)}
                                        </Typography>
                                    )}
                                </View>

                                {/* Price input — zone indépendante, pas de conflit avec toggle */}
                                {!isReadOnly && !isChild && (
                                    <PriceInput
                                        value={item.actual_price}
                                        onChangePrice={(price) => handlePriceChange(item, price)}
                                    />
                                )}
                            </View>
                        ))}
                    </View>
                )}

                <View style={{ height: 100 }} />
            </ScrollView>

            {/* Budget footer (hidden for children) */}
            {!isChild && list && (parseFloat(String(list.total_estimated)) > 0 || checkedItems.some(i => i.actual_price)) && (
                <View style={[styles.budgetFooter, { backgroundColor: theme.surface, borderTopColor: theme.border, paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>
                    <BudgetProgressBar
                        spent={items.reduce((sum, i) => sum + (i.is_checked && i.actual_price ? parseFloat(String(i.actual_price)) : 0), 0)}
                        budget={parseFloat(String(list.total_estimated)) || items.reduce((sum, i) => sum + (parseFloat(String(i.estimated_price)) || 0), 0) || 50}
                    />
                </View>
            )}

            {/* Generate modal */}
            <Modal
                visible={showGenerateModal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowGenerateModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: theme.surface, maxWidth: LayoutConstraints.maxModalWidth }]}>
                        <Typography variant="heading" align="center" style={styles.modalTitleMargin}>
                            Générer la liste
                        </Typography>
                        <Typography variant="bodySmall" color={theme.textSecondary} align="center" style={styles.modalSubtitleMargin}>
                            Ajouter les ingrédients des recettes planifiées
                        </Typography>

                        <TouchableOpacity
                            style={[styles.modalOption, { backgroundColor: theme.primary + '15' }]}
                            onPress={() => handleGenerateFromPlanning(7)}
                            disabled={generating}
                        >
                            <Ionicons name="calendar-outline" size={24} color={theme.primary} />
                            <Typography variant="body" color={theme.primary}>7 prochains jours</Typography>
                            {generating && <ActivityIndicator size="small" color={theme.primary} />}
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.modalOption, { backgroundColor: theme.secondary + '15' }]}
                            onPress={() => handleGenerateFromPlanning(14)}
                            disabled={generating}
                        >
                            <Ionicons name="calendar" size={24} color={theme.secondary} />
                            <Typography variant="body" color={theme.secondary}>14 prochains jours</Typography>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.modalCancel}
                            onPress={() => setShowGenerateModal(false)}
                        >
                            <Typography variant="body" color={theme.textSecondary}>Annuler</Typography>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    centered: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerContainer: {
        marginBottom: Spacing.md,
    },
    headerContent: {
        zIndex: 1,
    },
    headerTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: Spacing.md,
    },
    backButton: {
        padding: Spacing.xs,
        width: 44,
    },
    titleContainer: {
        flex: 1,
        alignItems: 'center',
        paddingHorizontal: Spacing.sm,
    },
    headerActions: {
        flexDirection: 'row',
        gap: Spacing.sm,
        alignItems: 'center',
        minWidth: 80,
        justifyContent: 'flex-end',
    },
    actionButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    badge: {
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.xs,
        borderRadius: BorderRadius.xl,
    },
    progressFloater: {
        marginHorizontal: SemanticSpacing.ScreenPadding,
        marginTop: -30,
        padding: Spacing.md,
        borderRadius: 16,
        zIndex: 10,
    },
    progressContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md,
    },
    progressBar: {
        flex: 1,
        height: 8,
        borderRadius: 4,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: 4,
    },
    progressText: {
        minWidth: 40,
        textAlign: 'right' as const,
    },
    addItemContainer: {
        flexDirection: 'row',
        padding: SemanticSpacing.ScreenPadding,
        gap: Spacing.sm,
        zIndex: 1000,
        elevation: 10,
    },
    addItemInput: {
        flex: 1,
        borderRadius: BorderRadius.xl,
        padding: Spacing.md,
        height: 52,
        borderWidth: 1,
    },
    addItemButton: {
        width: 52,
        height: 52,
        borderRadius: BorderRadius.xl,
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        flex: 1,
        padding: Spacing.md,
        paddingTop: 0,
    },
    categorySection: {
        marginBottom: Spacing.lg,
    },
    categoryTitle: {
        marginBottom: Spacing.sm,
        marginLeft: Spacing.sm,
    },
    itemRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.sm + 2,
        paddingRight: Spacing.md,
        borderRadius: BorderRadius.lg,
        marginBottom: 3,
    },
    checkboxHitArea: {
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        justifyContent: 'center',
        alignItems: 'center',
    },
    checkbox: {
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 2,
        justifyContent: 'center',
        alignItems: 'center',
    },
    itemInfo: {
        flex: 1,
        marginRight: Spacing.sm,
    },
    itemMetaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs,
        marginTop: 2,
    },
    priceBadge: {
        paddingHorizontal: Spacing.xs + 2,
        paddingVertical: 1,
        borderRadius: BorderRadius.sm,
    },
    itemNameCompleted: {
        textDecorationLine: 'line-through',
    },
    deleteButton: {
        padding: Spacing.xs,
    },
    completedSection: {
        marginTop: Spacing.lg,
    },
    completedHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: Spacing.sm,
    },
    completedHeaderLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    completedTitleMargin: {
        marginLeft: Spacing.xs,
    },
    suggestionsContainer: {
        position: 'absolute',
        top: 56,
        left: 0,
        right: 0,
        borderWidth: 1,
        borderRadius: BorderRadius.lg,
        zIndex: 1000,
        elevation: 8,
        overflow: 'hidden',
    },
    macroBadge: {
        paddingVertical: 2,
        paddingHorizontal: Spacing.xs,
        borderRadius: BorderRadius.sm,
    },
    suggestionItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.sm + 2,
        paddingHorizontal: Spacing.md,
    },
    pendingCard: {
        marginHorizontal: SemanticSpacing.ScreenPadding,
        borderRadius: BorderRadius.xl,
        padding: Spacing.md,
    },
    pendingHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: Spacing.md,
    },
    pendingRow: {
        flexDirection: 'row',
        gap: Spacing.md,
        marginBottom: Spacing.md,
    },
    pendingInput: {
        borderWidth: 1,
        borderRadius: BorderRadius.lg,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        fontSize: 16,
        textAlign: 'center' as const,
    },
    unitRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: Spacing.xs,
    },
    unitChip: {
        paddingHorizontal: Spacing.sm + 2,
        paddingVertical: Spacing.xs + 2,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
    },
    confirmButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: Spacing.sm + 2,
        borderRadius: BorderRadius.xl,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContent: {
        width: '85%',
        borderRadius: BorderRadius.xl,
        padding: Spacing.xl,
    },
    modalTitleMargin: {
        marginBottom: Spacing.sm,
    },
    modalSubtitleMargin: {
        marginBottom: Spacing.lg,
    },
    modalOption: {
        padding: Spacing.md,
        borderRadius: BorderRadius.xl,
        marginBottom: Spacing.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
    },
    modalCancel: {
        marginTop: Spacing.sm,
        padding: Spacing.md,
        alignItems: 'center',
    },
    budgetFooter: {
        padding: SemanticSpacing.ScreenPadding,
        borderTopWidth: 1,
    },
});

export default ShoppingListDetailScreen;
