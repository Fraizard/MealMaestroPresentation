/**
 * PlanningScreen - Planning hebdomadaire MealMaestro
 *
 * @updated 2026-01-30 - Refonte design avec animations, gradient header, accessibilité
 * @updated 2026-02-08 - Phase 4: Typography, SemanticSpacing, theme.onPrimary
 * @updated 2026-02-09 - Removed react-native-gesture-handler for web compatibility
 */

import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
    View, StyleSheet, ScrollView, TouchableOpacity, FlatList,
    RefreshControl, Platform, Alert, ActivityIndicator, Modal, TextInput, Dimensions
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect, CompositeNavigationProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { Spacing, BorderRadius, Shadows, Gradients, SemanticSpacing, LayoutConstraints, WebStyles } from '../constants';
import { getAuthSource } from '../utils/images';
import { useBreakpoint, useIsChild } from '../hooks';
import { planningService, DayMeals } from '../services/planning.service';
import { useHouseholdStore, usePlanningStore } from '../stores';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts';
import { RootStackParamList, MainTabParamList } from '../navigation/MainNavigator';
import { GlassCard, AIReadyPlaceholder, PlanningDaySkeleton, Typography, DayNutritionSummary, RecipeSelectorModal, PlanningSlotPickerModal, AIActionModal, AIResultModal, GradientHeader } from '../components';
import { MealCell } from '../components/Planning/MealCell';
import { MobileDayView } from '../components/Planning/MobileDayView';
import { PlanningDesktopGrid } from '../components/Planning/PlanningDesktopGrid';
import type { PlanningMode } from '../components/AIActionModal';
import { logger } from '../utils/logger';
import { getMealLabel } from '../constants/meals';

type PlanningScreenNavigationProp = CompositeNavigationProp<
    BottomTabNavigationProp<MainTabParamList, 'Planning'>,
    NativeStackNavigationProp<RootStackParamList>
>;

// --- COMPONENTS IMPORTED FROM src/components/Planning/ ---

const PlanningScreen = () => {
    const navigation = useNavigation<PlanningScreenNavigationProp>();
    const insets = useSafeAreaInsets();
    const { theme, isDark, gradients } = useTheme();
    const { showSuccess, showError } = useToast();
    const { activeHousehold } = useHouseholdStore();
    const { isChild } = useIsChild();

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const { isGenerating: aiGenerating, generatedData, generationStartDate, generationError, startGeneration, clearResult } = usePlanningStore();
    const [weekData, setWeekData] = useState<{
        weekStart: string;
        weekEnd: string;
        days: DayMeals[];
    } | null>(null);
    const [currentWeekOffset, setCurrentWeekOffset] = useState(0);
    const [editMealModal, setEditMealModal] = useState<{ meal: any; visible: boolean }>({ meal: null, visible: false });
    const [editNote, setEditNote] = useState('');
    const [webSelectedDayIndex, setWebSelectedDayIndex] = useState(0);

    // Sync Web day index with today when week data loads
    useFocusEffect(
        useCallback(() => {
            if (weekData && Platform.OS === 'web') {
                const today = new Date().toISOString().split('T')[0];
                const idx = weekData.days.findIndex(d => d.date === today);
                if (idx >= 0) setWebSelectedDayIndex(idx);
            }
        }, [weekData])
    );

    // Contextual Recipe Selector State
    const [selectorVisible, setSelectorVisible] = useState(false);
    const [selectedSlot, setSelectedSlot] = useState<{ date: string; mealType: string } | null>(null);
    const selectedSlotRef = useRef<{ date: string; mealType: string } | null>(null);

    const isHistoryMode = currentWeekOffset < 0;
    const { isMobile, width } = useBreakpoint();
    const screenWidth = width;

    useFocusEffect(
        useCallback(() => {
            loadWeekMeals();
        }, [activeHousehold, currentWeekOffset])
    );

    const loadWeekMeals = async () => {
        try {
            setLoading(true);
            const targetDate = new Date();
            targetDate.setDate(targetDate.getDate() + (currentWeekOffset * 7));
            const dateStr = targetDate.toISOString().split('T')[0];

            let response;
            if (activeHousehold) {
                response = await planningService.getWeekMeals(activeHousehold.id, dateStr);
            } else {
                response = await planningService.getPersonalWeekMeals(dateStr);
            }

            setWeekData(response.data);
        } catch (error: any) {
            logger.info('Error loading week meals:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleClearPlanning = async () => {
        if (Platform.OS !== 'web') {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }

        const doClear = async () => {
            setLoading(true);
            try {
                await planningService.clearPlanning();
                await loadWeekMeals();
                if (Platform.OS === 'web') {
                    window.alert('Planning vidé');
                }
            } catch (error) {
                logger.error('Error clearing planning:', error);
                if (Platform.OS === 'web') {
                    window.alert('Erreur lors de la suppression');
                } else {
                    Alert.alert('Erreur', 'Impossible de vider le planning');
                }
            } finally {
                setLoading(false);
            }
        };

        if (Platform.OS === 'web') {
            if (window.confirm('Voulez-vous vraiment vider tout le planning de la semaine ?')) {
                doClear();
            }
        } else {
            Alert.alert(
                'Vider le planning',
                'Voulez-vous vraiment supprimer tous les repas planifiés pour cette semaine ?',
                [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Vider', style: 'destructive', onPress: doClear }
                ]
            );
        }
    };

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        await loadWeekMeals();
        setRefreshing(false);
    }, [currentWeekOffset, activeHousehold]);

    const goToPreviousWeek = async () => {
        if (Platform.OS !== 'web') {
            await Haptics.selectionAsync();
        }
        setCurrentWeekOffset(prev => prev - 1);
    };

    const goToNextWeek = async () => {
        if (Platform.OS !== 'web') {
            await Haptics.selectionAsync();
        }
        setCurrentWeekOffset(prev => prev + 1);
    };

    const goToCurrentWeek = async () => {
        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        setCurrentWeekOffset(0);
    };

    const handleMealPress = async (meal: any | null, day: DayMeals, mealType: string) => {
        if (Platform.OS !== 'web') {
            await Haptics.selectionAsync();
        }

        if (meal) {
            const recipeId = meal.actual_recipe_id || meal.recipe?.id;
            if (!recipeId) {
                showError('Recette non disponible');
                return;
            }
            navigation.navigate('RecipeDetail', { recipeId });
        } else {
            // Updated to use the contextual modal
            const slot = { date: day.date, mealType };
            logger.info('[PlanningScreen] Opening selector for slot:', slot);
            selectedSlotRef.current = slot;
            setSelectedSlot(slot);
            setSelectorVisible(true);
        }
    };

    // Unified Add Logic
    const [slotPickerVisible, setSlotPickerVisible] = useState(false);
    const [pendingRecipe, setPendingRecipe] = useState<any | null>(null);

    const handleSelectRecipe = async (recipe: any) => {
        // Utiliser le ref pour éviter le stale closure sur selectedSlot
        const slot = selectedSlotRef.current;
        logger.info('[PlanningScreen] handleSelectRecipe called with recipe:', recipe.title);
        logger.info('[PlanningScreen] selectedSlot (ref):', slot);

        // CAS 1: Ajout global (via FAB) -> Pas de slot sélectionné
        if (!slot) {
            logger.info('[PlanningScreen] No slot selected. Opening slot picker.');
            // On ferme le sélecteur de recette (géré par le parent/caller généralement, mais ici on s'assure de l'état local)
            setSelectorVisible(false); // Important: fermer le premier modal
            setTimeout(() => {
                setPendingRecipe(recipe);
                setSlotPickerVisible(true);
            }, 300); // Petit délai pour laisser la modale se fermer proprement
            return;
        }

        // CAS 2: Ajout contextuel (via bouton + du jour) -> Slot déjà défini
        const { date, mealType } = slot;
        logger.info('[PlanningScreen] Adding recipe to', { date, mealType });

        try {
            setLoading(true);
            if (activeHousehold) {
                logger.info('[PlanningScreen] Adding to household:', activeHousehold.id);
                await planningService.addPlanItem(activeHousehold.id, 'current', {
                    recipe_id: recipe.id,
                    date: date,
                    meal_type: mealType,
                    servings: recipe.servings || 1
                });
            } else {
                logger.info('[PlanningScreen] Adding to personal planning');
                await planningService.addPersonalPlanItem({
                    recipe_id: recipe.id,
                    planned_date: date,
                    meal_type: mealType,
                    servings: recipe.servings || 1
                });
            }

            logger.info('[PlanningScreen] Recipe added successfully!');
            if (Platform.OS !== 'web') {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
            showSuccess('Repas ajouté !');
            setSelectorVisible(false);
            selectedSlotRef.current = null;
            setSelectedSlot(null);
            setPendingRecipe(null);
            await loadWeekMeals();
        } catch (error: any) {
            logger.error('[PlanningScreen] Error adding meal via selector:', error);
            logger.error('[PlanningScreen] Error details:', error.response?.data || error.message);
            showError(error.response?.data?.message || "Erreur lors de l'ajout.");
        } finally {
            setLoading(false);
        }
    };

    const [aiConfirmVisible, setAiConfirmVisible] = useState(false);

    // Afficher l'erreur de génération dès que l'écran est au premier plan
    useEffect(() => {
        if (generationError) {
            showError(generationError);
            clearResult();
        }
    }, [generationError]);

    const handleAIGenerate = (mode?: PlanningMode) => {
        const resolvedMode = mode ?? 'current_week';
        setAiConfirmVisible(false);
        const today = new Date();
        const dow = today.getDay();

        let startDate: string;
        let daysToGenerate: number;

        if (resolvedMode === 'current_week') {
            startDate = today.toISOString().split('T')[0];
            daysToGenerate = dow === 0 ? 1 : 8 - dow;
        } else {
            const daysUntilMonday = dow === 0 ? 1 : 8 - dow;
            const monday = new Date(today);
            monday.setDate(today.getDate() + daysUntilMonday);
            startDate = monday.toISOString().split('T')[0];
            daysToGenerate = 7;
        }

        logger.info(`[AI Planning] Background generation — mode: ${resolvedMode}, start: ${startDate}, days: ${daysToGenerate}`);
        startGeneration({ useStock: true, canCreateNew: true, startDate, daysToGenerate });
    };

    const handleAcceptResult = async () => {
        if (!generatedData) return;
        try {
            setLoading(true);
            const applyResult = await planningService.applyGeneratedPlanning(generatedData, generationStartDate || undefined);
            if (applyResult.success) {
                showSuccess(`Planning appliqué ! ${applyResult.data?.count || ''} repas planifiés.`);
                clearResult();
                await loadWeekMeals();
            } else {
                showError(applyResult.message || 'Erreur lors de la sauvegarde du planning');
            }
        } catch (error: any) {
            logger.error('[AI Planning] Apply error:', error);
            showError(error?.response?.data?.message || 'Erreur lors de la sauvegarde');
        } finally {
            setLoading(false);
        }
    };

    const handleConsumeMeal = async (meal: any, e: any) => {
        e.stopPropagation();

        if (Platform.OS !== 'web') {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }

        try {
            const totalServings = meal?.servings || meal?.recipe?.servings || 1;
            const response = await planningService.consumeMeal(meal.id, totalServings);
            if (response.success) {
                showSuccess(response.message || 'Repas consommé ! Stock mis à jour.');
                await loadWeekMeals();
            }
        } catch (error: any) {
            logger.info('Consume meal error:', error);
            showError(error.response?.data?.message || 'Erreur lors de la mise à jour');
        }
    };

    const handleUnconsumeMeal = async (meal: any, e: any) => {
        e.stopPropagation();

        if (Platform.OS !== 'web') {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }

        try {
            const response = await planningService.unconsumeMeal(meal.id);
            if (response.success) {
                showSuccess(response.message || 'Repas déconsommé, stock restauré.');
                await loadWeekMeals();
            }
        } catch (error: any) {
            logger.info('Unconsume meal error:', error);
            showError(error.response?.data?.message || 'Erreur lors de l\'annulation');
        }
    };

    const handleDeleteMeal = async (meal: any, e: any) => {
        e.stopPropagation(); // Empêcher la navigation

        if (Platform.OS !== 'web') {
            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }

        const doDelete = async () => {
            setLoading(true);
            try {
                if (activeHousehold) {
                    await planningService.deletePlanItem(activeHousehold.id, meal.plan_id, meal.id);
                } else {
                    await planningService.deletePersonalPlanItem(meal.id);
                }
                showSuccess('Repas retiré du planning');
                await loadWeekMeals();
            } catch (error: any) {
                logger.error('Error deleting meal:', error);
                showError("Erreur lors de la suppression");
            } finally {
                setLoading(false);
            }
        };

        if (Platform.OS === 'web') {
            if (window.confirm(`Retirer "${meal.recipe?.title || 'ce repas'}" du planning ?`)) {
                doDelete();
            }
        } else {
            Alert.alert(
                'Retirer du planning',
                `Voulez-vous retirer "${meal.recipe?.title || 'ce repas'}" ?`,
                [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Retirer', style: 'destructive', onPress: doDelete }
                ]
            );
        }
    };

    const handleLeftovers = async (meal: any, e: any) => {
        e.stopPropagation();

        if (!activeHousehold) return; // Leftovers only for household mode

        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }

        try {
            const response = await planningService.cloneAsLeftovers(
                activeHousehold.id, meal.plan_id, meal.id
            );

            if (response.data?.requiresConfirmation) {
                const existing = response.data.existingMeal;
                const doForce = async () => {
                    try {
                        await planningService.cloneAsLeftovers(
                            activeHousehold.id, meal.plan_id, meal.id, { force: true }
                        );
                        showSuccess('Restes planifiés pour demain !');
                        await loadWeekMeals();
                    } catch (err: any) {
                        showError(err.response?.data?.message || 'Erreur lors du report');
                    }
                };

                if (Platform.OS === 'web') {
                    if (window.confirm(`Un repas existe déjà (${existing?.recipe?.title || 'repas'}). Le remplacer ?`)) {
                        doForce();
                    }
                } else {
                    Alert.alert(
                        'Repas existant',
                        `Un repas existe déjà (${existing?.recipe?.title || 'repas'}). Le remplacer ?`,
                        [
                            { text: 'Annuler', style: 'cancel' },
                            { text: 'Remplacer', style: 'destructive', onPress: doForce }
                        ]
                    );
                }
            } else {
                showSuccess(response.message || 'Restes planifiés pour demain !');
                await loadWeekMeals();
            }
        } catch (error: any) {
            logger.info('Leftovers error:', error);
            showError(error.response?.data?.message || 'Erreur lors du report des restes');
        }
    };

    const getMealIcon = (mealType: string) => {
        switch (mealType) {
            case 'breakfast': return 'cafe-outline';
            case 'lunch': return 'sunny-outline';
            case 'dinner': return 'moon-outline';
            case 'snack': return 'nutrition-outline';
            default: return 'restaurant-outline';
        }
    };

    const formatWeekRange = () => {
        if (!weekData) return '';
        const start = new Date(weekData.weekStart);
        const end = new Date(weekData.weekEnd);
        const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
        return `${start.toLocaleDateString('fr-FR', options)} - ${end.toLocaleDateString('fr-FR', options)}`;
    };

    const isToday = (dateStr: string) => {
        const today = new Date().toISOString().split('T')[0];
        return dateStr === today;
    };

    const isPastDay = (dateStr: string) => {
        const today = new Date().toISOString().split('T')[0];
        return dateStr < today;
    };

    const handleLongPressMeal = (meal: any) => {
        if (!meal || meal.status !== 'consumed') return;
        setEditNote(meal.notes || '');
        setEditMealModal({ meal, visible: true });
    };

    const handleSaveEditMeal = async () => {
        const meal = editMealModal.meal;
        if (!meal) return;
        try {
            await planningService.editConsumedMeal(meal.id, { notes: editNote });
            showSuccess('Note ajoutée');
            setEditMealModal({ meal: null, visible: false });
            await loadWeekMeals();
        } catch (error: any) {
            showError(error.response?.data?.message || 'Erreur lors de la modification');
        }
    };

    // Compute day nutrition from consumed meals
    const getDayNutrition = (day: DayMeals) => {
        let calories = 0, protein_g = 0, carbs_g = 0, fat_g = 0, fiber_g = 0;
        const meals = day.meals;
        for (const type of ['breakfast', 'lunch', 'dinner', 'snack'] as const) {
            const meal = meals[type];
            if (meal?.status === 'consumed' && meal.recipe?.nutrition_per_serving) {
                const n = meal.recipe.nutrition_per_serving;
                // nutrition_per_serving = 1 portion individuelle → pas de multiplication par servings
                calories += (n.calories || 0);
                protein_g += (n.protein_g || 0);
                carbs_g += (n.carbs_g || 0);
                fat_g += (n.fat_g || 0);
                fiber_g += (n.fiber_g || 0);
            }
        }
        return { calories, protein_g, carbs_g, fat_g, fiber_g };
    };

    const getWeekLabel = () => {
        if (currentWeekOffset === 0) return 'Cette semaine';
        if (currentWeekOffset === 1) return 'Semaine prochaine';
        if (currentWeekOffset === -1) return 'Semaine dernière';
        return formatWeekRange();
    };

    return (
        <View style={styles.container}>
            <GradientHeader style={styles.headerContainer}>
                <View style={styles.headerTop}>
                    {!isChild && (
                        <TouchableOpacity
                            onPress={handleClearPlanning}
                            style={[styles.headerIconBtn, { backgroundColor: 'rgba(255,255,255,0.2)', position: 'absolute', right: 0, zIndex: 2 }]}
                            accessibilityLabel="Vider le planning"
                        >
                            <Ionicons name="trash-outline" size={20} color={theme.onPrimary} />
                        </TouchableOpacity>
                    )}
                    <View style={{ alignItems: 'center', flex: 1 }}>
                        <Typography variant="display" color={theme.onPrimary} style={{ fontSize: 28 }}>
                            Planning
                        </Typography>
                    </View>
                </View>
            </GradientHeader>

            {/* Week Navigation - Floating over header bottom like RecipesScreen search */}
            <View style={[styles.weekNavFloater, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <TouchableOpacity
                    onPress={goToPreviousWeek}
                    style={styles.navArrow}
                    accessibilityLabel="Semaine précédente"
                >
                    <Ionicons name="chevron-back" size={20} color={theme.primary} />
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={goToCurrentWeek}
                    style={styles.weekInfoCenter}
                >
                    <Typography variant="subheading" color={theme.text} style={{ fontWeight: '700' }}>
                        {getWeekLabel()}
                    </Typography>
                    <Typography variant="caption" color={theme.textSecondary}>
                        {formatWeekRange()}
                    </Typography>
                    {activeHousehold && (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                            <Ionicons name="people" size={12} color={theme.textSecondary} />
                            <Typography variant="caption" color={theme.textSecondary} style={{ fontWeight: '600' }}>
                                {activeHousehold.name}
                            </Typography>
                        </View>
                    )}
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={goToNextWeek}
                    style={styles.navArrow}
                    accessibilityLabel="Semaine suivante"
                >
                    <Ionicons name="chevron-forward" size={20} color={theme.primary} />
                </TouchableOpacity>
            </View>

            {loading ? (
                <View style={styles.loadingContainer}>
                    {[1, 2, 3].map((_, index) => (
                        <PlanningDaySkeleton key={index} />
                    ))}
                </View>
            ) : (
                isMobile && weekData ? (
                    <FlatList
                        data={weekData.days}
                        keyExtractor={(item) => item.date}
                        horizontal
                        pagingEnabled
                        showsHorizontalScrollIndicator={false}
                        initialNumToRender={7}
                        initialScrollIndex={(() => {
                            const today = new Date().toISOString().split('T')[0];
                            const idx = weekData.days.findIndex(d => d.date === today);
                            return idx >= 0 ? idx : 0;
                        })()}
                        maxToRenderPerBatch={2}
                        windowSize={3}
                        getItemLayout={(data, index) => (
                            { length: screenWidth, offset: screenWidth * index, index }
                        )}
                        renderItem={({ item }) => (
                            <MobileDayView
                                day={item}
                                onMealPress={handleMealPress}
                                onDelete={handleDeleteMeal}
                                onConsume={handleConsumeMeal}
                                onUnconsume={handleUnconsumeMeal}
                                onLeftovers={handleLeftovers}
                                onLongPress={handleLongPressMeal}
                                getMealIcon={getMealIcon}
                                getMealLabel={getMealLabel}
                                theme={theme}
                                isToday={isToday(item.date)}
                                isHistoryMode={isHistoryMode}
                                isPastDay={isPastDay(item.date)}
                                isChild={isChild}
                                activeHousehold={activeHousehold}
                                width={screenWidth}
                            />
                        )}
                    />
                ) : (
                    <PlanningDesktopGrid
                        weekData={weekData}
                        onMealPress={handleMealPress}
                        onDelete={handleDeleteMeal}
                        onConsume={handleConsumeMeal}
                        onUnconsume={handleUnconsumeMeal}
                        onLeftovers={handleLeftovers}
                        onLongPress={handleLongPressMeal}
                        getMealIcon={getMealIcon}
                        getMealLabel={getMealLabel}
                        getDayNutrition={getDayNutrition}
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        theme={theme}
                        isToday={isToday}
                        isHistoryMode={isHistoryMode}
                        isPastDay={isPastDay}
                        isChild={isChild}
                        activeHousehold={activeHousehold}
                        insets={insets}
                    />
                )
            )}

            {/* Edit consumed meal modal */}
            <Modal
                visible={editMealModal.visible}
                transparent
                animationType="fade"
                onRequestClose={() => setEditMealModal({ meal: null, visible: false })}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
                        <Typography variant="heading" align="center" style={{ marginBottom: Spacing.sm }}>
                            Modifier le repas
                        </Typography>
                        <Typography variant="bodySmall" color={theme.textSecondary} align="center" style={{ marginBottom: Spacing.lg }}>
                            {editMealModal.meal?.recipe?.title}
                        </Typography>
                        <Typography variant="bodySmall" color={theme.textSecondary} style={{ marginBottom: Spacing.xs }}>
                            Note
                        </Typography>
                        <TextInput
                            style={[styles.editNoteInput, { backgroundColor: theme.background, color: theme.text, borderColor: theme.border }]}
                            value={editNote}
                            onChangeText={setEditNote}
                            placeholder="Ex: J'ai craqué pour une pizza..."
                            placeholderTextColor={theme.textLight}
                            multiline
                            numberOfLines={3}
                        />
                        <TouchableOpacity
                            style={[styles.editSaveBtn, { backgroundColor: theme.primary }]}
                            onPress={handleSaveEditMeal}
                        >
                            <Typography variant="body" color={theme.onPrimary}>Enregistrer</Typography>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.editCancelBtn}
                            onPress={() => setEditMealModal({ meal: null, visible: false })}
                        >
                            <Typography variant="body" color={theme.textSecondary}>Annuler</Typography>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Contextual Recipe Selector */}
            <RecipeSelectorModal
                visible={selectorVisible}
                onClose={() => {
                    logger.info('[PlanningScreen] Modal closing via onClose');
                    setSelectorVisible(false);
                    // Ne pas remettre selectedSlot à null ici pour éviter les problèmes de timing
                    // selectedSlot sera remis à null dans handleSelectRecipe après l'ajout réussi
                }}
                onSelect={handleSelectRecipe}
                placeholderDate={selectedSlot?.date}
                placeholderMealType={selectedSlot?.mealType}
            />

            {/* FAB double: AI + Manuel (hidden for children) */}
            {
                !isChild && (
                    <View style={[styles.fabContainer, { bottom: 120 + insets.bottom }]}>
                        {/* FAB IA — spinner si génération en cours */}
                        <TouchableOpacity
                            style={[styles.fabSecondary, { backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.primary, ...Shadows.md, opacity: aiGenerating ? 0.75 : 1 }]}
                            onPress={() => {
                                if (aiGenerating) return; // déjà en cours
                                if (Platform.OS !== 'web') {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                }
                                setAiConfirmVisible(true);
                            }}
                            accessibilityLabel={aiGenerating ? 'Génération IA en cours…' : 'Générer un planning avec l\'IA'}
                        >
                            {aiGenerating ? (
                                <ActivityIndicator color={theme.primary} size="small" />
                            ) : (
                                <Ionicons name="sparkles" size={24} color={theme.primary} />
                            )}
                        </TouchableOpacity>

                        {/* FAB Principal (+) */}
                        <TouchableOpacity
                            style={[styles.fab, { backgroundColor: theme.primary, ...Shadows.lg }]}
                            onPress={() => {
                                // Global add: no slot selected
                                selectedSlotRef.current = null;
                                setSelectedSlot(null);
                                setSelectorVisible(true);
                            }}
                        >
                            <Ionicons name="add" size={32} color={theme.onPrimary} />
                        </TouchableOpacity>
                    </View >
                )
            }

            {/* Global Slot Picker Modal */}
            <PlanningSlotPickerModal
                visible={slotPickerVisible}
                onClose={() => setSlotPickerVisible(false)}
                onSelect={(date, mealType) => {
                    setSlotPickerVisible(false);
                    if (pendingRecipe) {
                        // Manually set the slot then call handleSelectRecipe
                        const slot = { date, mealType };
                        selectedSlotRef.current = slot;
                        handleSelectRecipe(pendingRecipe);
                        setPendingRecipe(null);
                    }
                }}
                weekDays={weekData?.days.map(d => ({ date: d.date, dayName: d.dayName })) || []}
            />

            {/* AI Confirmation Modal */}
            <AIActionModal
                visible={aiConfirmVisible}
                onClose={() => setAiConfirmVisible(false)}
                onConfirm={handleAIGenerate}
                title="Génération IA"
                confirmLabel="Générer"
            />

            {/* AI Result Modal — géré globalement dans MainNavigator (visible depuis tous les écrans) */}
        </View >
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    headerContainer: {
        marginBottom: 0,
    },
    headerTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: Spacing.md,
        // marginBottom: 10, removed to match RecipesScreen
    },
    headerBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 20,
        gap: 6,
    },
    headerIconBtn: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitleRow: {
        marginBottom: 15,
    },
    // Week Navigation Glass Style (legacy, may be unused)
    weekNavGlass: {
        marginTop: 5,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderRadius: 16,
        padding: 4,
    },
    weekNavFloater: {
        marginTop: -25, // Overlap header
        marginHorizontal: SemanticSpacing.ScreenPadding,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderRadius: 16,
        paddingVertical: 8,
        paddingHorizontal: 8,
        borderWidth: 1,
        zIndex: 10,
        marginBottom: 8,
    },
    navArrow: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
    },
    weekInfoCenter: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 5,
    },
    // Main Content
    content: {
        flex: 1,
        marginTop: -10, // Slight overlap
    },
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
    gridCell: {
        flex: 1,
        minHeight: 100,
        marginRight: Spacing.sm,
        borderRadius: BorderRadius.xl,
        justifyContent: 'flex-end',
        alignItems: 'center',
        borderWidth: 1,
        overflow: 'hidden',
        position: 'relative',
    },
    gridMealImage: {
        ...StyleSheet.absoluteFillObject,
    },
    gridCellBanner: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        paddingTop: 18,
        paddingBottom: 6,
        paddingHorizontal: 6,
        zIndex: 2,
    },
    gridCellTitle: {
        textAlign: 'center',
        width: '100%',
        fontWeight: '600',
    },
    statusIconContainer: {
        position: 'absolute',
        top: 6,
        left: 6,
        zIndex: 3,
        backgroundColor: 'rgba(255,255,255,0.9)',
        borderRadius: 10,
        padding: 2,
    },
    editedBadge: {
        position: 'absolute',
        bottom: 6,
        right: 6,
        zIndex: 3,
        padding: 3,
        borderRadius: 4,
    },
    actionButtonsContainer: {
        position: 'absolute',
        top: 6,
        right: 6,
        zIndex: 4,
        flexDirection: 'row',
        gap: 4,
    },
    actionBtn: {
        width: 20,
        height: 20,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.1)',
    },
    // Nutrition Row
    dayNutritionRow: {
        flexDirection: 'row',
        marginTop: Spacing.sm,
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        paddingBottom: Spacing.xl,
    },
    dayNutritionCell: {
        width: 140,
        marginRight: Spacing.sm,
        alignItems: 'center',
        justifyContent: 'center',
    },
    // Loading
    loadingContainer: {
        flex: 1,
        padding: SemanticSpacing.ScreenPadding,
        gap: Spacing.md,
    },
    // Modal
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
        borderRadius: BorderRadius.lg,
        padding: Spacing.lg,
        ...Shadows.lg,
    },
    editNoteInput: {
        height: 80,
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        padding: Spacing.sm,
        marginBottom: Spacing.lg,
        textAlignVertical: 'top',
    },
    editSaveBtn: {
        paddingVertical: Spacing.md,
        borderRadius: BorderRadius.md,
        alignItems: 'center',
        marginBottom: Spacing.sm,
    },
    editCancelBtn: {
        paddingVertical: Spacing.md,
        alignItems: 'center',
    },
    // FAB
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
    },
    fabSecondary: {
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
    },

    // Mobile Day View Styles
    mobileDayHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: Spacing.md,
        marginBottom: Spacing.md,
        backgroundColor: 'rgba(255,255,255,0.5)',
        borderRadius: BorderRadius.lg,
    },
    mobileMealRow: {
        marginBottom: Spacing.lg,
    },
    mobileMealHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: Spacing.sm,
        paddingHorizontal: Spacing.sm,
    },
});

export default PlanningScreen;
