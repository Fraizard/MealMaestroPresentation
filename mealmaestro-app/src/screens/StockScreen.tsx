/**
 * StockScreen - Gestion du stock MealMaestro
 *
 * @updated 2026-01-30 - Refonte design, FAB fonctionnel, animations, accessibilité
 * @updated 2026-02-08 - Phase 4: Typography, SemanticSpacing, BorderRadius.xl
 */

import React, { useState, useCallback } from 'react';
import {
    View, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, RefreshControl, Modal, Platform, Alert, ActivityIndicator
} from 'react-native';
import Animated, { FadeInDown, FadeIn, FadeInUp } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Spacing, FontSize, BorderRadius, Shadows, Gradients, SemanticSpacing, LayoutConstraints, WebStyles } from '../constants/theme';
import { getCategoryLabel, getCategoryIcon } from '../constants/categories';
import { stockService, StockItem, StockStats } from '../services/stock.service';
import { useHouseholdStore } from '../stores';
import { useTheme, useToast } from '../contexts';
import { RootStackParamList } from '../navigation/MainNavigator';
import { AnimatedButton, AIReadyPlaceholder, ListItemSkeleton, Typography, ManualAddModal, AIActionModal, EmptyStateCard, GradientHeader } from '../components';
import { logger } from '../utils/logger';
import { formatMacros } from '../utils/nutrition';
import { useBreakpoint, useEscapeClose, useIsChild } from '../hooks';

type StockScreenNavigationProp = NativeStackNavigationProp<RootStackParamList>;

type Location = 'fridge' | 'freezer' | 'pantry' | 'other';

const LOCATIONS: { value: Location; label: string; icon: string }[] = [
    { value: 'fridge', label: 'Frigo', icon: 'snow-outline' },
    { value: 'freezer', label: 'Congél', icon: 'cube-outline' },
    { value: 'pantry', label: 'Placard', icon: 'file-tray-stacked-outline' },
    { value: 'other', label: 'Autre', icon: 'archive-outline' },
];

const StockScreen = () => {
    const navigation = useNavigation<StockScreenNavigationProp>();
    const insets = useSafeAreaInsets();
    const { theme, isDark } = useTheme();
    const { showSuccess, showError } = useToast();
    const { activeHousehold } = useHouseholdStore();
    const { isTablet, isDesktop } = useBreakpoint();
    const { isChild } = useIsChild();

    const [items, setItems] = useState<StockItem[]>([]);
    const [stats, setStats] = useState<StockStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedLocation, setSelectedLocation] = useState<Location | 'all'>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [showAddModal, setShowAddModal] = useState(false);

    useEscapeClose(showAddModal ? () => setShowAddModal(false) : undefined);

    // Charger le stock
    const loadStock = async () => {
        if (!activeHousehold) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            const [stockRes, statsRes] = await Promise.all([
                stockService.getStock(activeHousehold.id, selectedLocation !== 'all' ? selectedLocation : undefined),
                stockService.getStats(activeHousehold.id)
            ]);
            setItems(stockRes.data);
            setStats(statsRes.data);
        } catch (error) {
            logger.info('Error loading stock:', error);
        } finally {
            setLoading(false);
        }
    };

    const route = useRoute<RouteProp<RootStackParamList, 'Stock'>>();

    useFocusEffect(
        useCallback(() => {
            loadStock();
            if (route.params?.openAddModal) {
                // Reset params to avoid reopening on every focus if needed but here we just open
                // We might want to clear params but let's just open for now.
                // Actually better to clear it, but let's just use it once.
                setShowAddModal(true);
                navigation.setParams({ openAddModal: undefined });
            }
        }, [activeHousehold, selectedLocation, route.params?.openAddModal])
    );

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        await loadStock();
        setRefreshing(false);
    }, [activeHousehold, selectedLocation]);

    // Consommer un article
    const consumeItem = async (item: StockItem) => {
        if (!activeHousehold) return;

        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }

        try {
            await stockService.consumeItem(activeHousehold.id, item.id, 1);
            showSuccess('Article consommé');
            loadStock();
        } catch (error) {
            logger.info('Error consuming item:', error);
            showError('Erreur lors de la consommation');
        }
    };

    // Supprimer un article
    const deleteItem = async (itemId: string) => {
        if (!activeHousehold) return;

        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }

        setItems(items.filter(i => i.id !== itemId));

        try {
            await stockService.deleteItem(activeHousehold.id, itemId);
            showSuccess('Article supprimé');
        } catch (error) {
            logger.info('Error deleting item:', error);
            loadStock();
        }
    };

    const handleFABPress = async () => {
        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
        setShowAddModal(true);
    };

    const handleScannerPress = () => {
        setShowAddModal(false);
        navigation.navigate('Scanner');
    };

    const handleManualAddPress = () => {
        setShowAddModal(false);
        setShowManualAdd(true);
    };

    const handleListScanPress = async () => {
        setShowAddModal(false);

        Alert.alert(
            "Scanner une liste",
            "Quelle source utiliser ?",
            [
                {
                    text: "Caméra",
                    onPress: () => processImageScan(true)
                },
                {
                    text: "Galerie",
                    onPress: () => processImageScan(false)
                },
                {
                    text: "Annuler",
                    style: "cancel"
                }
            ]
        );
    };

    const [analyzing, setAnalyzing] = useState(false);
    const [showManualAdd, setShowManualAdd] = useState(false);
    const [aiModalVisible, setAiModalVisible] = useState(false);

    const processImageScan = async (useCamera: boolean) => {
        try {
            // Importation dynamique pour éviter les erreurs web si non supporté
            const ImagePicker = require('expo-image-picker');

            // Permissions
            if (useCamera) {
                const { status } = await ImagePicker.requestCameraPermissionsAsync();
                if (status !== 'granted') {
                    showError('Permission caméra refusée');
                    return;
                }
            } else {
                const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
                if (status !== 'granted') {
                    showError('Permission galerie refusée');
                    return;
                }
            }

            // Ouvrir la galerie ou caméra (ici galerie par défaut pour une liste)
            const result = useCamera
                ? await ImagePicker.launchCameraAsync({
                    mediaTypes: ['images'],
                    allowsEditing: true,
                    quality: 0.8,
                })
                : await ImagePicker.launchImageLibraryAsync({
                    mediaTypes: ['images'],
                    allowsEditing: true,
                    quality: 0.8,
                });

            if (!result.canceled && result.assets && result.assets.length > 0) {
                setLoading(true); // Keep loading to show skeleton/overlay if desired
                setAnalyzing(true); // Trigger animation
                showSuccess('Analyse de la liste en cours...');

                try {
                    // Appel API Analyse
                    const response = await stockService.scanShoppingList(activeHousehold!.id, result.assets[0].uri);

                    if (response.success && response.data.items) {
                        navigation.navigate('ScanListResult', { items: response.data.items });
                    } else {
                        showError('Aucun article détecté sur la liste');
                    }
                } catch (error) {
                    logger.error('List analysis error:', error);
                    showError('Echec de l\'analyse de la liste');
                } finally {
                    setLoading(false);
                    setAnalyzing(false);
                }
            }
        } catch (error) {
            logger.error('Pick Image Error:', error);
            showError("Erreur lors de la sélection de l'image");
        }
    };

    const handleFridgeAnalysis = async () => {
        if (!activeHousehold) return;

        if (Platform.OS === 'web') {
            Alert.alert('Non disponible', 'Cette fonctionnalité n\'est pas encore disponible sur la version web.');
            return;
        }

        // 1. Demander la source (Caméra ou Galerie) - ou faire direct caméra pour le flow "Analyse Frigo" ?
        // On va utiliser Alert pour demander comme pour la liste de courses pour rester simple
        Alert.alert(
            "Analyse Frigo / Placard",
            "Prenez une photo de l'intérieur de votre frigo ou d'un placard. L'IA identifiera les ingrédients.",
            [
                {
                    text: "Caméra",
                    onPress: () => processFridgeScan(true)
                },
                {
                    text: "Galerie",
                    onPress: () => processFridgeScan(false)
                },
                {
                    text: "Annuler",
                    style: "cancel"
                }
            ]
        );
    };

    const processFridgeScan = async (useCamera: boolean) => {
        try {
            const ImagePicker = require('expo-image-picker'); // Dynamic import

            const permissionResult = useCamera
                ? await ImagePicker.requestCameraPermissionsAsync()
                : await ImagePicker.requestMediaLibraryPermissionsAsync();

            if (permissionResult.status !== 'granted') {
                showError("Permission refusée pour accéder à la caméra/galerie");
                return;
            }

            const result = useCamera
                ? await ImagePicker.launchCameraAsync({
                    mediaTypes: ['images'],
                    quality: 0.7,
                })
                : await ImagePicker.launchImageLibraryAsync({
                    mediaTypes: ['images'],
                    quality: 0.7,
                });

            if (!result.canceled && result.assets && result.assets.length > 0) {
                const imageUri = result.assets[0].uri;
                setAnalyzing(true);
                showSuccess("Analyse en cours... Cela peut prendre quelques secondes.");

                try {
                    // Call backend analysis
                    const response = await stockService.analyzeVision(activeHousehold!.id, imageUri);
                    setAnalyzing(false);

                    if (response.success && response.data) {
                        // Navigate to validation screen
                        // @ts-ignore - Navigation type issue
                        navigation.navigate('ScanStockResult', {
                            analysisResult: response.data,
                            imageUri: imageUri
                        });
                    } else {
                        showError(response.message || "Erreur lors de l'analyse");
                    }
                } catch (err) {
                    setAnalyzing(false);
                    logger.error('Vision Analysis Failed:', err);
                    showError("L'IA n'a pas pu analyser cette photo. Réessayez.");
                }
            }
        } catch (error) {
            setAnalyzing(false);
            logger.error('Fridge Scan Error:', error);
            showError("Erreur technique lors du scan");
        }
    };

    // Pas de foyer actif
    if (!activeHousehold) {
        return (
            <View style={[styles.container, styles.emptyContainer, { backgroundColor: theme.background }]}>
                <Animated.View entering={FadeIn.duration(300)} style={styles.emptyContent}>
                    <EmptyStateCard
                        icon="home-outline"
                        title="Pas de foyer actif"
                        message="Sélectionnez un foyer pour accéder au stock partagé"
                    />
                </Animated.View>
            </View>
        );
    }

    // Filtrer par recherche
    const filteredItems = searchQuery
        ? items.filter(i => i.ingredient?.name.toLowerCase().includes(searchQuery.toLowerCase()))
        : items;

    // Grouper par catégorie
    const groupedItems: Record<string, StockItem[]> = {};
    filteredItems.forEach(item => {
        const category = item.ingredient?.category || 'other';
        if (!groupedItems[category]) {
            groupedItems[category] = [];
        }
        groupedItems[category].push(item);
    });

    return (
        <View style={[styles.container, { backgroundColor: theme.background }]}>
            {/* Header avec gradient standardisé */}
            <GradientHeader useGradientPreset style={styles.headerContainer}>
                <View style={styles.headerTop}>
                    <TouchableOpacity
                        onPress={() => navigation.goBack()}
                        style={styles.headerBackBtn}
                        accessibilityLabel="Retour"
                    >
                        <Ionicons name="arrow-back" size={22} color="#FFF" />
                    </TouchableOpacity>
                    <View style={{ alignItems: 'center', flex: 1 }}>
                        <Typography variant="display" color="#FFF" style={{ fontSize: 28 }}>
                            Mes Aliments
                        </Typography>
                    </View>
                    {/* Spacer to balance back button */}
                    <View style={{ width: 36 }} />
                </View>
            </GradientHeader>

            {/* Stats strip floating over header */}
            {stats && (
                <Animated.View
                    entering={FadeInDown.delay(100).duration(280)}
                    style={[styles.statsFloater, { backgroundColor: theme.surface, ...Shadows.md }]}
                >
                    <View style={[styles.statItem]} accessibilityLabel={`${stats.total} articles`}>
                        <Typography variant="heading" color={theme.primary} style={{ fontSize: 20 }}>{stats.total}</Typography>
                        <Typography variant="caption" color={theme.textSecondary}>articles</Typography>
                    </View>
                </Animated.View>
            )}

            {/* Barre de recherche */}
            <Animated.View
                entering={FadeInDown.delay(50).duration(280)}
                style={[styles.searchContainer, { backgroundColor: theme.surface, borderColor: theme.border, ...Shadows.sm }]}
            >
                <Ionicons name="search" size={20} color={theme.textLight} />
                <TextInput
                    style={[styles.searchInput, { color: theme.text }]}
                    placeholder="Rechercher..."
                    placeholderTextColor={theme.textLight}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    accessibilityLabel="Rechercher un article"
                />
                {searchQuery.length > 0 && (
                    <TouchableOpacity
                        onPress={() => setSearchQuery('')}
                        accessibilityLabel="Effacer la recherche"
                    >
                        <Ionicons name="close-circle" size={20} color={theme.textLight} />
                    </TouchableOpacity>
                )}
            </Animated.View>

            {/* Filtres par emplacement */}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.locationFilters}
                contentContainerStyle={styles.locationFiltersContent}
            >
                <TouchableOpacity
                    style={[
                        styles.locationChip,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                        selectedLocation === 'all' && { backgroundColor: theme.primary, borderColor: theme.primary }
                    ]}
                    onPress={async () => {
                        if (Platform.OS !== 'web') await Haptics.selectionAsync();
                        setSelectedLocation('all');
                    }}
                    accessibilityLabel="Afficher tous les emplacements"
                    accessibilityRole="button"
                    accessibilityState={{ selected: selectedLocation === 'all' }}
                >
                    <Typography
                        variant="bodySmall"
                        color={selectedLocation === 'all' ? theme.onPrimary : theme.text}
                    >
                        Tout
                    </Typography>
                </TouchableOpacity>
                {LOCATIONS.map(loc => (
                    <TouchableOpacity
                        key={loc.value}
                        style={[
                            styles.locationChip,
                            { backgroundColor: theme.surface, borderColor: theme.border },
                            selectedLocation === loc.value && { backgroundColor: theme.primary, borderColor: theme.primary }
                        ]}
                        onPress={async () => {
                            if (Platform.OS !== 'web') await Haptics.selectionAsync();
                            setSelectedLocation(loc.value);
                        }}
                        accessibilityLabel={`Afficher ${loc.label}`}
                        accessibilityRole="button"
                        accessibilityState={{ selected: selectedLocation === loc.value }}
                    >
                        <Ionicons name={loc.icon as any} size={14} color={selectedLocation === loc.value ? theme.onPrimary : theme.primary} />
                        <Typography
                            variant="bodySmall"
                            color={selectedLocation === loc.value ? theme.onPrimary : theme.text}
                        >
                            {loc.label}
                        </Typography>
                    </TouchableOpacity>
                ))}
            </ScrollView>

            {loading ? (
                <View style={styles.loadingContainer}>
                    {[1, 2, 3, 4].map((_, index) => (
                        <ListItemSkeleton key={index} />
                    ))}
                </View>
            ) : (
                <ScrollView
                    style={[styles.content, { maxWidth: LayoutConstraints.maxContentWidth, alignSelf: 'center', width: '100%' }]}
                    contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}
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
                    {/* AI Placeholder removed */}

                    {/* Liste groupée par catégorie */}
                    {Object.entries(groupedItems).map(([category, categoryItems], categoryIndex) => (
                        <Animated.View
                            key={category}
                            entering={FadeInDown.delay(100 + categoryIndex * 50).duration(280)}
                            style={styles.categorySection}
                        >
                            <Typography variant="label" color={theme.textSecondary} style={styles.categoryTitle}>
                                {getCategoryIcon(category)} {getCategoryLabel(category)}
                            </Typography>
                            {categoryItems.map((item, itemIndex) => {
                                return (
                                    <View
                                        key={item.id}
                                        style={[
                                            styles.itemCard,
                                            {
                                                backgroundColor: theme.surface,
                                                borderColor: theme.border,
                                            },
                                        ]}
                                        accessibilityLabel={`${item.ingredient?.name || 'Ingrédient'}, ${item.quantity} ${item.unit}`}
                                    >
                                        <View style={styles.itemMain}>
                                            <Typography variant="body">
                                                {item.ingredient?.name || 'Ingrédient'}
                                            </Typography>
                                            <View style={styles.itemMeta}>
                                                <Typography variant="bodySmall" color={theme.textSecondary}>
                                                    {item.quantity} {item.unit}
                                                </Typography>
                                                {formatMacros(item.ingredient?.nutrition_per_100g) && (
                                                    <View style={[styles.macroBadge, { backgroundColor: theme.surfaceVariant }]}>
                                                        <Typography variant="caption" color={theme.textSecondary}>
                                                            {formatMacros(item.ingredient?.nutrition_per_100g)}
                                                        </Typography>
                                                    </View>
                                                )}
                                            </View>
                                        </View>
                                        {!isChild && (
                                            <View style={styles.itemActions}>
                                                <TouchableOpacity
                                                    style={[styles.actionBtn, { backgroundColor: theme.primary + '15' }, WebStyles.cursorPointer]}
                                                    onPress={() => consumeItem(item)}
                                                    accessibilityLabel={`Consommer ${item.ingredient?.name}`}
                                                    accessibilityRole="button"
                                                >
                                                    <Ionicons name="remove" size={18} color={theme.primary} />
                                                </TouchableOpacity>
                                                <TouchableOpacity
                                                    style={[styles.actionBtn, { backgroundColor: theme.error + '15' }, WebStyles.cursorPointer]}
                                                    onPress={() => deleteItem(item.id)}
                                                    accessibilityLabel={`Supprimer ${item.ingredient?.name}`}
                                                    accessibilityRole="button"
                                                >
                                                    <Ionicons name="trash-outline" size={18} color={theme.error} />
                                                </TouchableOpacity>
                                            </View>
                                        )}
                                    </View>
                                );
                            })}
                        </Animated.View>
                    ))}

                    {filteredItems.length === 0 && (
                        <Animated.View entering={FadeIn.duration(300)}>
                            <EmptyStateCard
                                icon="archive-outline"
                                title="Stock vide"
                                message="Scannez des produits pour les ajouter"
                            />
                        </Animated.View>
                    )}

                    <View style={{ height: 100 }} />
                </ScrollView>
            )}

            {/* FABs (hidden for children) */}
            {!isChild && (
                <View style={[styles.fabContainer, { bottom: 120 + insets.bottom }]}>
                    {/* FAB IA */}
                    <TouchableOpacity
                        style={[styles.fabSecondary, { backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.primary, ...Shadows.md, opacity: analyzing ? 0.75 : 1 }]}
                        onPress={() => {
                            if (Platform.OS !== 'web') Haptics.selectionAsync();
                            setAiModalVisible(true);
                        }}
                        disabled={analyzing}
                        accessibilityLabel="Analyse IA du frigo"
                        accessibilityRole="button"
                    >
                        {analyzing ? (
                            <ActivityIndicator size="small" color={theme.primary} />
                        ) : (
                            <Ionicons name="sparkles" size={24} color={theme.primary} />
                        )}
                    </TouchableOpacity>

                    {/* FAB Principal (+) */}
                    <TouchableOpacity
                        style={[styles.fab, { backgroundColor: theme.primary, ...Shadows.lg }, WebStyles.cursorPointer]}
                        onPress={handleFABPress}
                        accessibilityLabel="Ajouter un article au stock"
                        accessibilityRole="button"
                    >
                        <Ionicons name="add" size={32} color={theme.onPrimary} />
                    </TouchableOpacity>
                </View>
            )}

            {/* Modal d'ajout */}
            <Modal
                visible={showAddModal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowAddModal(false)}
            >
                <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setShowAddModal(false)}
                >
                    <Animated.View
                        entering={FadeInUp.duration(280)}
                        style={[styles.modalContent, { backgroundColor: theme.surface, ...Shadows.xl, maxWidth: LayoutConstraints.maxModalWidth }]}
                    >
                        <Typography variant="heading" align="center">
                            Ajouter un article
                        </Typography>
                        <Typography variant="body" color={theme.textSecondary} align="center" style={styles.modalSubtitle}>
                            Comment souhaitez-vous ajouter ?
                        </Typography>

                        <View style={styles.modalButtons}>
                            <AnimatedButton
                                title="Scanner un produit"
                                icon="barcode-outline"
                                variant="gradient"
                                onPress={handleScannerPress}
                                fullWidth
                                style={{ marginBottom: Spacing.sm }}
                            />
                            <AnimatedButton
                                title="Scanner une liste (IA)"
                                icon="document-text-outline"
                                variant="secondary"
                                onPress={handleListScanPress}
                                fullWidth
                                style={{ marginBottom: Spacing.sm }}
                            />
                            <AnimatedButton
                                title="Ajouter manuellement"
                                icon="create-outline"
                                variant="outline"
                                onPress={handleManualAddPress}
                                fullWidth
                            />
                        </View>

                        <TouchableOpacity
                            onPress={() => setShowAddModal(false)}
                            style={styles.modalCloseBtn}
                            accessibilityLabel="Fermer"
                        >
                            <Typography variant="body" color={theme.textSecondary}>
                                Annuler
                            </Typography>
                        </TouchableOpacity>
                    </Animated.View>
                </TouchableOpacity>
            </Modal>

            <ManualAddModal
                visible={showManualAdd}
                onClose={() => setShowManualAdd(false)}
                onSuccess={() => {
                    showSuccess('Ingrédient ajouté !');
                    loadStock();
                }}
            />

            <AIActionModal
                visible={aiModalVisible}
                onClose={() => setAiModalVisible(false)}
                onConfirm={() => {
                    setAiModalVisible(false);
                    handleFridgeAnalysis();
                }}
                title="Analyse du Frigo"
                description="L'IA va scanner votre stock pour vous suggérer des recettes réalisables immédiatement."
                confirmLabel="Lancer l'analyse"
                showPeriodSelector={false}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1
    },
    headerContainer: {
        marginBottom: 0,
    },
    headerTop: {
        flexDirection: 'row' as const,
        justifyContent: 'space-between' as const,
        alignItems: 'center' as const,
        marginTop: Spacing.md,
        zIndex: 1,
    },
    headerBackBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center' as const,
        alignItems: 'center' as const,
    },
    headerContent: {
        zIndex: 1,
    },
    statsRow: {
        flexDirection: 'row',
        paddingVertical: Spacing.sm,
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        gap: Spacing.sm,
        borderBottomWidth: 1,
    },
    statBadge: {
        backgroundColor: 'rgba(255,255,255,0.2)',
        paddingVertical: Spacing.xs,
        paddingHorizontal: Spacing.md,
        borderRadius: BorderRadius.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs,
    },
    emptyContainer: {
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.xl
    },
    emptyContent: {
        alignItems: 'center',
    },
    getHeaderMargin: {
        // Helper to adjust content overlap if needed
    },
    statsFloater: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        marginHorizontal: SemanticSpacing.ScreenPadding,
        marginTop: -30,
        paddingVertical: 12,
        paddingHorizontal: Spacing.md,
        borderRadius: 16,
        zIndex: 10,
    },
    statItem: {
        alignItems: 'center',
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: SemanticSpacing.ScreenPadding,
        marginTop: Spacing.md,
        padding: Spacing.md,
        borderRadius: BorderRadius.xl,
        borderWidth: 1,
        gap: Spacing.sm,
    },
    searchInput: {
        flex: 1,
        fontSize: FontSize.md,
    },
    locationFilters: {
        marginTop: Spacing.md,
        maxHeight: 45,
    },
    locationFiltersContent: {
        paddingHorizontal: SemanticSpacing.ScreenPadding,
    },
    locationChip: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.xs,
        paddingHorizontal: Spacing.md,
        borderRadius: BorderRadius.full,
        borderWidth: 1,
        marginRight: Spacing.sm,
        gap: Spacing.xs,
    },
    locationIcon: {
        fontSize: 14,
    },
    loadingContainer: {
        flex: 1,
        padding: SemanticSpacing.ScreenPadding,
    },
    content: {
        flex: 1,
        padding: SemanticSpacing.ScreenPadding,
        paddingTop: Spacing.sm,
    },
    aiSection: {
        marginBottom: Spacing.md,
    },
    categorySection: {
        marginBottom: Spacing.lg,
    },
    categoryTitle: {
        marginBottom: Spacing.sm,
        marginLeft: Spacing.xs,
    },
    itemCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        marginBottom: Spacing.sm,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        ...Shadows.xs,
    },
    itemMain: {
        flex: 1,
    },
    itemMeta: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: Spacing.xs,
        gap: Spacing.sm,
    },
    macroBadge: {
        paddingVertical: 2,
        paddingHorizontal: Spacing.xs,
        borderRadius: BorderRadius.sm,
        marginLeft: Spacing.xs,
    },
    itemActions: {
        flexDirection: 'row',
        gap: Spacing.xs,
    },
    actionBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
    },
    fabContainer: {
        position: 'absolute',
        right: SemanticSpacing.ScreenPadding,
        alignItems: 'center',
        gap: 16,
        zIndex: 100,
    },
    fab: {
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 10,
    },
    fabSecondary: {
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.lg,
    },
    modalContent: {
        width: '100%',
        maxWidth: 400,
        borderRadius: BorderRadius.xl,
        padding: Spacing.xl,
    },
    modalSubtitle: {
        marginTop: Spacing.xs,
        marginBottom: Spacing.xl,
    },
    modalButtons: {
        gap: Spacing.sm,
    },
    modalCloseBtn: {
        marginTop: Spacing.lg,
        alignItems: 'center',
    },
});

export default StockScreen;
