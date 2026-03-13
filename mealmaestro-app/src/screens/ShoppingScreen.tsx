import React, { useState, useCallback } from 'react';
import {
    View, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, RefreshControl, Platform, Alert
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, CompositeNavigationProp } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Spacing, BorderRadius, Shadows, SemanticSpacing, LayoutConstraints, WebStyles, FontSize } from '../constants/theme';
import { Typography, BudgetSummaryCard, GradientHeader, EmptyStateCard } from '../components';
import AIActionModal, { PlanningMode } from '../components/AIActionModal';
import { shoppingService, ShoppingList, BudgetSummary } from '../services/shopping.service';
import { useHouseholdStore } from '../stores';
import { useTheme, useToast } from '../contexts';
import { useBreakpoint, useIsChild } from '../hooks';
import { RootStackParamList, MainTabParamList } from '../navigation/MainNavigator';
import { logger } from '../utils/logger';
import { getCurrentWeekRef, formatWeekLabel } from '../utils/dates';

// --- Helpers ---

function generateListName(): string {
    const now = new Date();
    const day = now.getDate();
    const months = ['jan.', 'fév.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    const dayOfWeek = now.getDay() || 7;
    const monday = new Date(now);
    monday.setDate(now.getDate() - dayOfWeek + 1);
    return `Courses — Sem. du ${monday.getDate()} ${months[monday.getMonth()]}`;
}

type ShoppingScreenNavigationProp = CompositeNavigationProp<
    BottomTabNavigationProp<MainTabParamList, 'Shopping'>,
    NativeStackNavigationProp<RootStackParamList>
>;

const ShoppingScreen = () => {
    const { theme } = useTheme();
    const { showSuccess, showError } = useToast();
    const navigation = useNavigation<ShoppingScreenNavigationProp>();
    const insets = useSafeAreaInsets();
    const { activeHousehold } = useHouseholdStore();
    const { isTablet } = useBreakpoint();
    const { isChild } = useIsChild();

    const [lists, setLists] = useState<ShoppingList[]>([]);
    const [budgetSummary, setBudgetSummary] = useState<BudgetSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [creating, setCreating] = useState(false);
    const [showAIModal, setShowAIModal] = useState(false);
    const [generatingAI, setGeneratingAI] = useState(false);

    const loadLists = async () => {
        if (!activeHousehold) {
            setLoading(false);
            return;
        }
        try {
            setLoading(true);
            const [listsRes, budgetRes] = await Promise.all([
                shoppingService.getLists(activeHousehold.id),
                shoppingService.getBudgetSummary(activeHousehold.id).catch(() => null),
            ]);
            setLists(listsRes.data || []);
            if (budgetRes?.data) setBudgetSummary(budgetRes.data);
        } catch (error) {
            logger.error('Error loading shopping lists:', error);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            loadLists();
        }, [activeHousehold])
    );

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        await loadLists();
        setRefreshing(false);
    }, [activeHousehold]);

    const handleCreateList = async () => {
        if (!activeHousehold || creating) return;
        setCreating(true);
        try {
            const response = await shoppingService.createList(activeHousehold.id, {
                name: generateListName(),
                week_reference: getCurrentWeekRef(),
                status: 'active',
            });
            showSuccess('Nouvelle liste créée');
            navigation.navigate('ShoppingListDetail', { listId: response.data.id });
        } catch (error) {
            showError('Erreur lors de la création');
        } finally {
            setCreating(false);
        }
    };

    const handleAIGenerate = async (mode?: PlanningMode) => {
        if (!activeHousehold || !mode) return;
        setShowAIModal(false);
        setGeneratingAI(true);
        try {
            const today = new Date();
            const dow = today.getDay();
            let startDate = new Date(today);
            let daysToGenerate = 0;

            if (mode === 'current_week') {
                const daysToSunday = dow === 0 ? 0 : 7 - dow;
                startDate = new Date(today);
                daysToGenerate = daysToSunday + 1;
            } else {
                const daysUntilMonday = dow === 0 ? 1 : 8 - dow;
                startDate = new Date(today);
                startDate.setDate(today.getDate() + daysUntilMonday);
                daysToGenerate = 7;
            }

            const endDate = new Date(startDate);
            endDate.setDate(startDate.getDate() + daysToGenerate - 1);

            // 1) create the list
            const listRes = await shoppingService.createList(activeHousehold.id, {
                name: `Courses IA — ${mode === 'current_week' ? 'Cette semaine' : 'Semaine proc.'}`,
                status: 'active',
            });
            const listId = listRes.data.id;

            // 2) Generate from planning
            await shoppingService.generateFromPlanning(activeHousehold.id, listId, {
                start_date: startDate.toISOString().split('T')[0],
                end_date: endDate.toISOString().split('T')[0],
                deduct_stock: true
            });

            showSuccess('Liste générée avec succès');
            loadLists();
            navigation.navigate('ShoppingListDetail', { listId });
        } catch (error) {
            logger.error('Error generating AI list:', error);
            showError('Erreur lors de la génération de la liste.');
        } finally {
            setGeneratingAI(false);
        }
    };

    const handleDeleteList = async (listId: string, listName: string) => {
        const doDelete = async () => {
            try {
                if (activeHousehold) {
                    await shoppingService.deleteList(activeHousehold.id, listId);
                    showSuccess('Liste supprimée');
                    loadLists();
                }
            } catch (error) {
                showError('Impossible de supprimer la liste');
            }
        };

        if (Platform.OS === 'web') {
            if (window.confirm(`Supprimer la liste "${listName}" ?`)) {
                await doDelete();
            }
        } else {
            Alert.alert(
                'Supprimer la liste',
                `Supprimer "${listName}" ?`,
                [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Supprimer', style: 'destructive', onPress: doDelete },
                ]
            );
        }
    };


    // No active household
    if (!activeHousehold) {
        return (
            <View style={[styles.container, styles.centered, { backgroundColor: theme.background }]}>
                <Ionicons name="home-outline" size={64} color={theme.textLight} />
                <Typography variant="heading" style={styles.emptyTitle}>{'\n'}Pas de foyer actif</Typography>
                <Typography variant="body" color={theme.textSecondary} align="center">
                    Sélectionnez un foyer pour accéder aux listes de courses
                </Typography>
                <TouchableOpacity
                    style={[styles.ctaButton, { backgroundColor: theme.primary }]}
                    onPress={() => navigation.navigate('Household')}
                >
                    <Ionicons name="home" size={20} color={theme.onPrimary} />
                    <Typography variant="body" color={theme.onPrimary}>Gérer mon foyer</Typography>
                </TouchableOpacity>
            </View>
        );
    }

    if (loading) {
        return (
            <View style={[styles.container, styles.centered, { backgroundColor: theme.background }]}>
                <ActivityIndicator size="large" color={theme.primary} />
            </View>
        );
    }

    const activeLists = lists.filter(l => l.status === 'active' || l.status === 'draft');
    const completedLists = lists.filter(l => l.status === 'completed');
    const showBudget = budgetSummary && budgetSummary.weeks.length > 0;

    return (
        <View style={[styles.container, { backgroundColor: theme.background }]}>
            {/* Header Gradient */}
            <GradientHeader style={styles.headerContainer}>
                <View style={styles.headerTop}>
                    <View style={{ alignItems: 'center', flex: 1 }}>
                        <Typography variant="display" color={theme.onPrimary} style={{ fontSize: 28 }}>Courses</Typography>
                    </View>
                </View>
            </GradientHeader>

            <ScrollView
                style={styles.scrollContent}
                contentContainerStyle={[styles.scrollContainer, { maxWidth: LayoutConstraints.maxContentWidth, alignSelf: 'center' as const, width: '100%' }]}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.primary]} tintColor={theme.primary} />
                }
            >


                {/* Correction for header overlap when no budget card */}
                {!showBudget && <View style={{ height: Spacing.xxl }} />}

                {/* Budget Summary */}
                {showBudget && (
                    <View style={styles.section}>
                        <BudgetSummaryCard data={budgetSummary} />
                    </View>
                )}

                {/* Empty state */}
                {lists.length === 0 && (
                    <EmptyStateCard
                        icon="cart-outline"
                        iconSize={72}
                        title="Aucune liste"
                        message="Créez votre première liste de courses pour commencer"
                    />
                )}

                {/* Active lists */}
                {activeLists.length > 0 && (
                    <View style={styles.section}>
                        <Typography variant="label" color={theme.textSecondary} style={styles.sectionTitle}>
                            LISTES EN COURS
                        </Typography>
                        {activeLists.map((list, index) => {
                            const itemCount = Number(list.item_count) || 0;
                            const checkedCount = Number(list.checked_count) || 0;
                            const progress = itemCount > 0 ? (checkedCount / itemCount) : 0;

                            return (
                                <Animated.View key={list.id} entering={FadeInDown.delay(index * 80).duration(300)}>
                                    <TouchableOpacity
                                        style={[styles.listCard, { backgroundColor: theme.surface, borderColor: theme.border }, WebStyles.cursorPointer]}
                                        onPress={() => navigation.navigate('ShoppingListDetail', { listId: list.id })}
                                        activeOpacity={0.9}
                                        accessibilityLabel={`Liste ${list.name}`}
                                        accessibilityRole="button"
                                    >
                                        <View style={styles.cardHeader}>
                                            <View style={styles.cardIconContainer}>
                                                <Ionicons name="cart" size={24} color={theme.primary} />
                                            </View>
                                            <View style={styles.cardInfo}>
                                                <Typography variant="subheading" style={styles.cardTitle} numberOfLines={1}>
                                                    {list.name}
                                                </Typography>
                                                {list.week_reference && (
                                                    <Typography variant="caption" color={theme.textSecondary}>
                                                        {formatWeekLabel(list.week_reference)}
                                                    </Typography>
                                                )}
                                            </View>
                                            <Ionicons name="chevron-forward" size={20} color={theme.textLight} />
                                        </View>

                                        {/* Progress Bar */}
                                        <View style={styles.progressContainer}>
                                            <View style={[styles.progressBarInfo]}>
                                                <Typography variant="caption" color={theme.textSecondary}>
                                                    {Math.round(progress * 100)}%
                                                </Typography>
                                                <Typography variant="caption" color={theme.textSecondary}>
                                                    {checkedCount}/{itemCount}
                                                </Typography>
                                            </View>
                                            <View style={[styles.progressBarTrack, { backgroundColor: theme.border }]}>
                                                <View style={[styles.progressBarFill, { width: `${progress * 100}%`, backgroundColor: theme.primary }]} />
                                            </View>
                                        </View>
                                    </TouchableOpacity>
                                </Animated.View>
                            );
                        })}
                    </View>
                )}

                {/* History */}
                {completedLists.length > 0 && (
                    <View style={styles.section}>
                        <Typography variant="label" color={theme.textSecondary} style={styles.sectionTitle}>
                            HISTORIQUE
                        </Typography>
                        {completedLists.map((list, index) => {
                            const itemCount = Number(list.item_count) || 0;
                            return (
                                <Animated.View key={list.id} entering={FadeInDown.delay(index * 60).duration(250)}>
                                    <View style={[styles.historyCard, { backgroundColor: theme.surface }]}>
                                        <TouchableOpacity
                                            style={styles.historyCardContent}
                                            onPress={() => navigation.navigate('ShoppingListDetail', { listId: list.id })}
                                        >
                                            <View style={[styles.historyIcon, { backgroundColor: theme.primary + '20' }]}>
                                                <Ionicons name="checkmark" size={16} color={theme.primary} />
                                            </View>
                                            <View style={styles.historyInfo}>
                                                <Typography variant="body" style={styles.historyTitle} numberOfLines={1}>
                                                    {list.name}
                                                </Typography>
                                                <Typography variant="caption" color={theme.textSecondary}>
                                                    {list.week_reference ? formatWeekLabel(list.week_reference) : new Date(list.created_at).toLocaleDateString()}
                                                </Typography>
                                            </View>
                                            <View style={styles.historyMeta}>
                                                <Typography variant="caption" color={theme.textSecondary}>{itemCount} arts.</Typography>
                                                {list.total_actual > 0 && (
                                                    <Typography variant="caption" color={theme.text} style={{ fontWeight: '600' }}>{parseFloat(String(list.total_actual)).toFixed(2)}€</Typography>
                                                )}
                                            </View>
                                        </TouchableOpacity>

                                        {!isChild && (
                                            <TouchableOpacity
                                                style={styles.deleteButton}
                                                onPress={() => handleDeleteList(list.id, list.name)}
                                                accessibilityLabel="Supprimer la liste"
                                            >
                                                <Ionicons name="trash-outline" size={20} color={theme.error} />
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                </Animated.View>
                            );
                        })}
                    </View>
                )}

                <View style={{ height: 100 + insets.bottom }} />
            </ScrollView>

            {/* FABs */}
            {!isChild && (
                <View style={[styles.fabContainer, { bottom: 120 + insets.bottom }]}>
                    {/* FAB IA */}
                    <TouchableOpacity
                        style={[styles.fabSecondary, {
                            backgroundColor: theme.surface,
                            borderWidth: 1.5,
                            borderColor: theme.primary,
                            ...Shadows.md,
                            opacity: generatingAI ? 0.75 : 1
                        }]}
                        onPress={() => {
                            if (generatingAI) return;
                            if (Platform.OS !== 'web') {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                            }
                            setShowAIModal(true);
                        }}
                        accessibilityLabel="Générer une liste avec l'IA"
                        accessibilityRole="button"
                    >
                        {generatingAI ? (
                            <ActivityIndicator color={theme.primary} size="small" />
                        ) : (
                            <Ionicons name="sparkles" size={24} color={theme.primary} />
                        )}
                    </TouchableOpacity>

                    {/* FAB Principal */}
                    <TouchableOpacity
                        style={[styles.fab, { backgroundColor: theme.primary, ...Shadows.lg }]}
                        onPress={handleCreateList}
                        disabled={creating}
                        accessibilityLabel="Créer une nouvelle liste de courses"
                        accessibilityRole="button"
                    >
                        {creating ? (
                            <ActivityIndicator color={theme.onPrimary} />
                        ) : (
                            <Ionicons name="add" size={32} color={theme.onPrimary} />
                        )}
                    </TouchableOpacity>
                </View>
            )}

            <AIActionModal
                visible={showAIModal}
                onClose={() => setShowAIModal(false)}
                onConfirm={handleAIGenerate}
                title="Générer les courses"
                confirmLabel="Générer la liste"
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    centered: {
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.xl,
    },
    headerContainer: {
        marginBottom: Spacing.md,
    },
    headerTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: Spacing.md,
    },
    headerIconBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
    },
    fabContainer: {
        position: 'absolute',
        right: SemanticSpacing.ScreenPadding,
        alignItems: 'center',
        gap: Spacing.md,
    },
    fabSecondary: {
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center',
    },
    fab: {
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scrollContent: {
        flex: 1,
        marginTop: -Spacing.lg, // Overlap slightly with header
        zIndex: 1,
    },
    scrollContainer: {
        padding: SemanticSpacing.ScreenPadding,
    },
    section: {
        marginBottom: SemanticSpacing.SectionGap,
    },
    sectionTitle: {
        marginBottom: Spacing.sm,
        marginLeft: Spacing.xs,
        letterSpacing: 1,
        fontSize: 12,
        fontWeight: '600',
    },
    listCard: {
        borderRadius: BorderRadius.xl,
        padding: SemanticSpacing.CardPadding,
        marginBottom: SemanticSpacing.ListItemGap,
        borderWidth: 1,
        ...Shadows.sm,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: Spacing.md,
    },
    cardIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 16,
        backgroundColor: 'rgba(0,0,0,0.03)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: Spacing.md,
    },
    cardInfo: {
        flex: 1,
    },
    cardTitle: {
        marginBottom: 2,
    },
    progressContainer: {
        marginTop: Spacing.xs,
    },
    progressBarInfo: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: Spacing.xs,
    },
    progressBarTrack: {
        height: 6,
        borderRadius: 3,
        overflow: 'hidden',
        width: '100%',
    },
    progressBarFill: {
        height: '100%',
        borderRadius: 3,
    },
    historyCard: {
        borderRadius: BorderRadius.lg,
        marginBottom: Spacing.sm,
        flexDirection: 'row',
        alignItems: 'center',
        overflow: 'hidden',
        paddingRight: Spacing.sm,
    },
    historyCardContent: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
    },
    historyIcon: {
        width: 32,
        height: 32,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: Spacing.md,
    },
    historyInfo: {
        flex: 1,
    },
    historyTitle: {
        fontSize: FontSize.md,
    },
    historyMeta: {
        alignItems: 'flex-end',
        marginLeft: Spacing.md,
    },
    deleteButton: {
        padding: Spacing.md,
        borderRadius: BorderRadius.lg,
    },
    emptyState: {
        alignItems: 'center',
        paddingVertical: Spacing.xxl * 2,
    },
    emptyTitle: {
        marginTop: Spacing.lg,
        marginBottom: Spacing.sm,
    },
    ctaButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.md,
        paddingHorizontal: Spacing.xl,
        borderRadius: BorderRadius.lg,
        marginTop: Spacing.xl,
        gap: Spacing.sm,
    }
});

export default ShoppingScreen;
