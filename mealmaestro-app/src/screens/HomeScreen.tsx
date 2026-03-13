/**
 * HomeScreen — Dashboard minimaliste MealMaestro
 *
 * Design clean-cut : header slim, grille 8px, cartes Surface,
 * typographie stricte, densité d'information maximale.
 *
 * @updated 2026-02-12 — Minimalist redesign
 */

import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
    View, StyleSheet, ScrollView, TouchableOpacity,
    Image, RefreshControl, Platform, Alert
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeInRight, FadeIn } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect, CompositeNavigationProp } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Shadows, Gradients, SemanticSpacing, Spacing } from '../constants/theme';
import { useAuthStore, useHouseholdStore } from '../stores';
import { recipeService, dashboardService, planningService, stockService, TodayMeal, DashboardStats, NutritionData } from '../services';
import { Recipe } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { RootStackParamList, MainTabParamList } from '../navigation/MainNavigator';
import { SkeletonCard, Typography } from '../components';
import { getMacroColor } from '../constants';
import { logger } from '../utils/logger';
import { isValidImageUrl, getAuthSource } from '../utils/images';
import { getMealLabel as mealLabel } from '../constants/meals';
import { useBreakpoint, useIsChild } from '../hooks';
import ChildModeBadge from '../components/ChildModeBadge';

// ── Constants ──────────────────────────────────────────────
const S = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;   // 8px grid
const RADIUS = { sm: 8, md: 12, lg: 16 } as const;


type HomeScreenNavigationProp = CompositeNavigationProp<
    BottomTabNavigationProp<MainTabParamList, 'Home'>,
    NativeStackNavigationProp<RootStackParamList>
>;

// ── Typed props for sub-components ─────────────────────────
interface StatItemProps {
    value: number;
    label: string;
    icon: string;
    isLast?: boolean;
    theme: any;
    onPress?: () => void;
}

interface MacroBarProps {
    value: number;
    target: number;
    label: string;
    unit: string;
    color: string;
    icon: string;
    theme: any;
}

interface MealCardProps {
    meal: TodayMeal;
    theme: any;
    onPress: () => void;
}

interface RecipeCardCompactProps {
    recipe: Recipe;
    theme: any;
    onPress: () => void;
}

// ── Sub-components ─────────────────────────────────────────

const StatItem: React.FC<StatItemProps> = ({ value, label, icon, isLast, theme, onPress }) => {
    const Container = onPress ? TouchableOpacity : View;
    return (
        <Container
            style={[s.statItem, !isLast && { borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: theme.border }]}
            onPress={onPress}
            activeOpacity={0.7}
        >
            <View style={[s.statIconBadge, { backgroundColor: theme.background }]}>
                <Ionicons name={icon as any} size={16} color={theme.textSecondary} />
            </View>
            <Typography variant="subheading" color={theme.text} style={{ fontWeight: '700', marginTop: 6 }}>
                {value}
            </Typography>
            <Typography variant="caption" color={theme.textSecondary} style={{ marginTop: 2, fontSize: 10 }}>
                {label}
            </Typography>
        </Container>
    );
};

const MacroBar: React.FC<MacroBarProps> = ({ value, target, label, unit, color, icon, theme }) => {
    const pct = Math.min(target > 0 ? value / target : 0, 1);
    const over = target > 0 && value > target * 1.05;
    const fillColor = over ? theme.error : color;
    return (
        <View style={[s.macroBar, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={s.macroBarTop}>
                <View style={s.macroBarLeft}>
                    <Ionicons name={icon as any} size={11} color={theme.textSecondary} />
                    <Typography variant="caption" color={theme.textSecondary} style={{ fontSize: 10, fontWeight: '500', marginLeft: 3 }}>
                        {label}
                    </Typography>
                </View>
                <Typography variant="caption" color={over ? theme.error : theme.text} style={{ fontSize: 10, fontWeight: '600' }}>
                    {Math.round(value)}<Typography variant="caption" color={theme.textLight} style={{ fontWeight: '400', fontSize: 9 }}>/{target}{unit}</Typography>
                </Typography>
            </View>
            <View style={[s.macroBarTrack, { backgroundColor: theme.border }]}>
                <View style={[s.macroBarFill, { width: `${pct * 100}%` as any, backgroundColor: fillColor }]} />
            </View>
        </View>
    );
};

const MealRowCard: React.FC<MealCardProps> = ({ meal, theme, onPress }) => (
    <TouchableOpacity
        style={[s.mealCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
        onPress={onPress}
        activeOpacity={0.7}
        accessibilityLabel={`${meal.recipe.title}, ${mealLabel(meal.meal_type)}`}
    >
        <View style={[s.mealThumb, { backgroundColor: theme.background }]}>
            {isValidImageUrl(meal.recipe.image_url) ? (
                <Image source={getAuthSource(meal.recipe.image_url)!} style={s.imgFill} />
            ) : (
                <View style={s.imgPlaceholder}>
                    <Ionicons name="restaurant-outline" size={18} color={theme.textMuted} />
                </View>
            )}
        </View>
        <View style={s.mealBody}>
            <Typography variant="caption" color={theme.textSecondary} style={{ fontWeight: '500', fontSize: 10 }}>
                {mealLabel(meal.meal_type)}
            </Typography>
            <Typography variant="bodySmall" numberOfLines={1} style={{ fontWeight: '500', marginTop: 1 }}>
                {meal.recipe.title}
            </Typography>
            <Typography variant="caption" color={theme.textLight} style={{ marginTop: 2, opacity: 0.6, fontSize: 10 }}>
                {(meal.recipe.prep_time_min || 0) + (meal.recipe.cook_time_min || 0)} min
            </Typography>
        </View>
    </TouchableOpacity>
);

const RecipeCompactCard: React.FC<RecipeCardCompactProps> = ({ recipe, theme, onPress }) => (
    <TouchableOpacity
        style={[s.recipeCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
        onPress={onPress}
        activeOpacity={0.7}
        accessibilityLabel={`Recette ${recipe.title}`}
    >
        <View style={[s.recipeImg, { backgroundColor: theme.background }]}>
            {isValidImageUrl(recipe.image_url) ? (
                <Image source={getAuthSource(recipe.image_url)!} style={s.imgFill} />
            ) : (
                <View style={s.imgPlaceholder}>
                    <Ionicons name="restaurant-outline" size={24} color={theme.textMuted} />
                </View>
            )}
        </View>
        <View style={s.recipeBody}>
            <Typography variant="body" numberOfLines={2} style={{ fontWeight: '500' }}>
                {recipe.title}
            </Typography>
            <Typography variant="caption" color={theme.textLight} style={{ marginTop: S.xs, opacity: 0.5 }}>
                {recipe.prep_time_min + recipe.cook_time_min} min
            </Typography>
        </View>
    </TouchableOpacity>
);

// ── Main Component ─────────────────────────────────────────
const HomeScreen = () => {
    const navigation = useNavigation<HomeScreenNavigationProp>();
    const { user } = useAuthStore();
    const { activeHousehold } = useHouseholdStore();
    const { theme, isDark, gradients } = useTheme();
    const { isDesktop } = useBreakpoint();
    const { isChild } = useIsChild();
    const insets = useSafeAreaInsets();

    const [refreshing, setRefreshing] = useState(false);
    const [loadingRecipes, setLoadingRecipes] = useState(true);
    const [loadingDashboard, setLoadingDashboard] = useState(true);
    const [recentRecipes, setRecentRecipes] = useState<Recipe[]>([]);
    const [favoriteRecipes, setFavoriteRecipes] = useState<Recipe[]>([]);
    const [recipeTab, setRecipeTab] = useState<'favorites' | 'recent'>('favorites');

    const [todayMeals, setTodayMeals] = useState<TodayMeal[]>([]);
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [nutrition, setNutrition] = useState<NutritionData | null>(null);

    // Deduplicate meals by recipe id
    const uniqueMeals = useMemo(() => {
        const seen = new Set<string>();
        return todayMeals.filter(m => {
            if (seen.has(m.recipe.id)) return false;
            seen.add(m.recipe.id);
            return true;
        });
    }, [todayMeals]);

    // Ref pour toujours appeler la dernière version de loadData (évite stale closure)
    const loadDataRef = useRef<() => Promise<void>>(null as any);

    useFocusEffect(
        useCallback(() => {
            logger.info('[HomeScreen] Focus event — reloading data');
            loadDataRef.current?.();
        }, [])
    );

    const loadData = async () => {
        if (!recentRecipes.length) setLoadingRecipes(true);
        if (activeHousehold && !todayMeals.length) setLoadingDashboard(true);

        try {
            const recipesPromise = Promise.all([
                recipeService.getMyRecipes(),
                recipeService.getFavorites()
            ]).then(([r, f]) => {
                setRecentRecipes(r.data?.slice(0, 6) || []);
                setFavoriteRecipes(f.data?.slice(0, 6) || []);
            }).catch(e => logger.info('Recipes error:', e))
                .finally(() => setLoadingRecipes(false));

            const promises: Promise<void>[] = [recipesPromise];

            if (activeHousehold) {
                const dashPromise = (async () => {
                    const dateStr = new Date().toISOString().split('T')[0];

                    // Warm-up planning data so first launch has same SQL initialization as Planning screen
                    try {
                        await planningService.getWeekMeals(activeHousehold.id, dateStr);
                    } catch (e) {
                        logger.info('Planning warm-up error:', e);
                    }

                    const [dashResult, nutritionResult] = await Promise.allSettled([
                        dashboardService.getDashboard(activeHousehold.id),
                        dashboardService.getNutrition(activeHousehold.id)
                    ]);

                    if (dashResult.status === 'fulfilled') {
                        setTodayMeals(dashResult.value.data.today_meals || []);
                        setStats(dashResult.value.data.stats || null);
                    } else {
                        logger.info('Dashboard error:', dashResult.reason);
                    }

                    if (nutritionResult.status === 'fulfilled') {
                        setNutrition(nutritionResult.value.data);
                    } else {
                        logger.info('Nutrition error:', nutritionResult.reason);
                        // Afficher le panneau avec des valeurs à 0 si l'API échoue
                        setNutrition({
                            today: { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, meals_count: 0 },
                            week_average: { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 },
                            week_total: { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 },
                            daily_breakdown: {},
                            targets: null
                        });
                    }
                })().finally(() => setLoadingDashboard(false));
                promises.push(dashPromise);
            } else {
                setStats(null);
                setTodayMeals([]);
                setNutrition(null);
                setLoadingDashboard(false);
            }

            await Promise.all(promises);
        } catch {
            setLoadingRecipes(false);
            setLoadingDashboard(false);
        }
    };

    // Garder le ref toujours à jour avec la dernière version de loadData
    loadDataRef.current = loadData;

    useEffect(() => {
        if (!activeHousehold?.id) {
            setStats(null);
            setTodayMeals([]);
            setNutrition(null);
            return;
        }
        logger.info('[HomeScreen] Active household changed — reloading dashboard data');
        loadDataRef.current?.();
    }, [activeHousehold?.id]);

    const onRefresh = async () => {
        setRefreshing(true);
        if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        await loadData();
        setRefreshing(false);
    };

    const greeting = (() => {
        const h = new Date().getHours();
        if (h < 12) return 'Bonjour';
        if (h < 18) return 'Bon après-midi';
        return 'Bonsoir';
    })();

    const handleScanPress = () => {
        // Rediriger vers l'écran de stock avec la modal d'ajout ouverte
        navigation.navigate('Stock', { openAddModal: true });
    };

    const processListScan = async (useCamera: boolean) => {
        if (!activeHousehold) {
            // Should not happen if button is visible/active but safety check
            return;
        }

        try {
            const ImagePicker = require('expo-image-picker');

            if (useCamera) {
                const { status } = await ImagePicker.requestCameraPermissionsAsync();
                if (status !== 'granted') {
                    // Alert or toast
                    return;
                }
            } else {
                const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
                if (status !== 'granted') {
                    return;
                }
            }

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
                // Determine loading state if needed, or just navigate
                // Ideally we show a loading indicator but navigation is fast enough usually
                // simpler to just navigate to result screen if we pass logic there?
                // Creating a specific scanner loading state in HomeScreen might be overkill
                // Let's reuse the Toast from context if available, but I need to extract it first.
                // I don't have useToast in HomeScreen yet.
                // Re-checking imports...

                try {
                    const response = await stockService.scanShoppingList(activeHousehold.id, result.assets[0].uri);
                    if (response.success && response.data.items) {
                        navigation.navigate('ScanListResult', { items: response.data.items });
                    }
                } catch (e) {
                    logger.info('Scan error', e);
                }
            }
        } catch (error) {
            logger.info('ImagePicker error:', error);
        }
    };

    const displayedRecipes = recipeTab === 'favorites' ? favoriteRecipes : recentRecipes;

    // ── Render ──────────────────────────────────────────────
    return (
        <ScrollView
            style={[s.root, { backgroundColor: theme.background }]}
            showsVerticalScrollIndicator={false}
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh}
                    colors={[theme.primary]} tintColor={theme.primary} />
            }
        >
            {/* ═══ HEADER SLIM ═══ */}
            <LinearGradient
                colors={[...Gradients.primary] as [string, string, ...string[]]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={[s.header, { paddingTop: insets.top + 20 }]}
            >
                <View style={s.blob1} />
                <View style={s.blob2} />
                <View style={[s.headerInner, { zIndex: 1 }]}>
                    {/* Left: greeting + name */}
                    <View style={{ flex: 1 }}>
                        <Typography variant="caption" color="rgba(255,255,255,0.65)">
                            {greeting}
                        </Typography>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
                            <Typography variant="subheading" color="#FFFFFF" style={{ fontWeight: '600' }}>
                                {user?.name || 'Chef'}
                            </Typography>
                            <ChildModeBadge />
                        </View>
                        {activeHousehold && (
                            <Typography variant="caption" color="rgba(255,255,255,0.5)" style={{ marginTop: 2 }}>
                                {activeHousehold.name}
                            </Typography>
                        )}
                    </View>

                    {/* Right: inline actions + avatar */}
                    <View style={s.headerActions}>
                        <TouchableOpacity onPress={handleScanPress} style={s.headerIcon}
                            accessibilityLabel="Scanner" accessibilityRole="button">
                            <Ionicons name="scan-outline" size={20} color="rgba(255,255,255,0.85)" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => navigation.navigate('CreateRecipe')} style={s.headerIcon}
                            accessibilityLabel="Ajouter une recette" accessibilityRole="button">
                            <Ionicons name="add" size={22} color="rgba(255,255,255,0.85)" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => navigation.navigate('Profile')} style={s.avatarWrap}
                            accessibilityLabel="Profil" accessibilityRole="button">
                            {user?.avatar_url ? (
                                <Image source={{ uri: user.avatar_url }} style={s.avatar} />
                            ) : (
                                <View style={[s.avatar, { backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' }]}>
                                    <Ionicons name="person" size={18} color="#FFF" />
                                </View>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            </LinearGradient>

            {/* ═══ BODY ═══ */}
            <View style={s.body}>

                {/* ─── STAT STRIP ─── */}
                <Animated.View entering={FadeIn.duration(400)} style={[s.statStripWrap, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    <View style={s.statRow}>
                        <StatItem
                            value={stats?.recipes_count ?? recentRecipes.length}
                            label="Recettes"
                            icon="book-outline"
                            theme={theme}
                            onPress={() => navigation.navigate('Recipes')}
                        />
                        <StatItem
                            value={stats?.favorites_count ?? favoriteRecipes.length}
                            label="Favoris"
                            icon="heart-outline"
                            theme={theme}
                            onPress={() => navigation.navigate('Recipes', { initialTab: 'favorites' })}
                        />
                        <StatItem
                            value={stats?.planned_meals_week ?? todayMeals.length}
                            label="Planifiés"
                            icon="restaurant-outline"
                            theme={theme}
                            onPress={() => navigation.navigate('Planning')}
                        />
                        <StatItem
                            value={stats?.stock_items_count ?? 0}
                            label="Aliments"
                            icon="file-tray-full-outline"
                            theme={theme}
                            isLast
                            onPress={() => navigation.navigate('Stock')}
                        />
                    </View>
                </Animated.View>

                {/* ─── DAILY PLANNER ─── */}
                {
                    loadingDashboard ? (
                        <View style={s.section}>
                            <SkeletonCard style={{ height: 120, borderRadius: RADIUS.md }} />
                        </View>
                    ) : uniqueMeals.length > 0 ? (
                        <Animated.View entering={FadeInDown.delay(50).duration(280)} style={s.section}>
                            <View style={s.sectionRow}>
                                <Typography variant="label" color={theme.textSecondary}>
                                    REPAS DU JOUR
                                </Typography>
                                <TouchableOpacity onPress={() => navigation.navigate('Planning')}>
                                    <Typography variant="caption" color={theme.primary} style={{ fontWeight: '500' }}>
                                        Voir le planning
                                    </Typography>
                                </TouchableOpacity>
                            </View>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false}
                                contentContainerStyle={{ gap: S.sm }}>
                                {uniqueMeals.map((m, i) => (
                                    <Animated.View key={m.id} entering={FadeInRight.delay(i * 40).duration(280)}>
                                        <MealRowCard
                                            meal={m}
                                            theme={theme}
                                            onPress={() => navigation.navigate('RecipeDetail', { recipeId: m.recipe.id })}
                                        />
                                    </Animated.View>
                                ))}
                            </ScrollView>
                        </Animated.View>
                    ) : (
                        <Animated.View entering={FadeInDown.delay(50).duration(280)} style={s.section}>
                            <TouchableOpacity
                                style={[s.emptyPlanner, { backgroundColor: theme.surface, borderColor: theme.border }]}
                                onPress={() => navigation.navigate('Planning')}
                                activeOpacity={0.7}
                            >
                                <Ionicons name="calendar-outline" size={20} color={theme.textLight} />
                                <View style={{ flex: 1, marginLeft: S.md }}>
                                    <Typography variant="body" style={{ fontWeight: '500' }}>
                                        Aucun repas planifié
                                    </Typography>
                                    <Typography variant="caption" color={theme.textLight}>
                                        Ajoutez des repas à votre planning
                                    </Typography>
                                </View>
                                <Ionicons name="chevron-forward" size={16} color={theme.textLight} />
                            </TouchableOpacity>
                        </Animated.View>
                    )
                }

                {/* ─── NUTRITION COMPACT ─── */}
                {nutrition ? (
                    <Animated.View entering={FadeInDown.delay(80).duration(280)} style={s.section}>
                        <View style={s.sectionRow}>
                            <Typography variant="label" color={theme.textSecondary}>
                                OBJECTIFS DU JOUR
                            </Typography>
                        </View>
                        {/* Énergie — pleine largeur */}
                        <MacroBar
                            value={nutrition.today.calories}
                            target={nutrition.targets?.calories || 2000}
                            label="Énergie"
                            unit=" kcal"
                            color={theme.primary}
                            icon="flame-outline"
                            theme={theme}
                        />
                        {/* Macros — grille 2×2 */}
                        <View style={s.macroRow}>
                            <MacroBar
                                value={nutrition.today.protein_g}
                                target={nutrition.targets?.protein_g || 50}
                                label="Protéines"
                                unit="g"
                                color={getMacroColor(theme, 'protein_g')}
                                icon="fish-outline"
                                theme={theme}
                            />
                            <MacroBar
                                value={nutrition.today.carbs_g}
                                target={nutrition.targets?.carbs_g || 260}
                                label="Glucides"
                                unit="g"
                                color={getMacroColor(theme, 'carbs_g')}
                                icon="pizza-outline"
                                theme={theme}
                            />
                        </View>
                        <View style={s.macroRow}>
                            <MacroBar
                                value={nutrition.today.fat_g}
                                target={nutrition.targets?.fat_g || 70}
                                label="Lipides"
                                unit="g"
                                color={getMacroColor(theme, 'fat_g')}
                                icon="water-outline"
                                theme={theme}
                            />
                            <MacroBar
                                value={nutrition.today.fiber_g}
                                target={nutrition.targets?.fiber_g || 30}
                                label="Fibres"
                                unit="g"
                                color={getMacroColor(theme, 'fiber_g')}
                                icon="leaf-outline"
                                theme={theme}
                            />
                        </View>
                    </Animated.View>
                ) : loadingDashboard ? (
                    <View style={s.section}>
                        <SkeletonCard style={{ height: 100, borderRadius: RADIUS.md }} />
                    </View>
                ) : null}


                {/* ─── RECIPES ─── */}
                {
                    loadingRecipes ? (
                        <View style={s.section}>
                            <SkeletonCard style={{ height: 160, borderRadius: RADIUS.md }} />
                        </View>
                    ) : (
                        <Animated.View entering={FadeInDown.delay(120).duration(280)} style={s.section}>
                            <View style={s.sectionRow}>
                                <Typography variant="label" color={theme.textSecondary}>
                                    MES RECETTES
                                </Typography>
                                <TouchableOpacity onPress={() => navigation.navigate('Recipes')}>
                                    <Typography variant="caption" color={theme.primary} style={{ fontWeight: '500' }}>
                                        Voir tout
                                    </Typography>
                                </TouchableOpacity>
                            </View>

                            {/* Underline tabs */}
                            <View style={[s.tabs, { borderBottomColor: theme.borderLight }]}>
                                {(['favorites', 'recent'] as const).map(tab => (
                                    <TouchableOpacity
                                        key={tab}
                                        style={[s.tab, recipeTab === tab && { borderBottomColor: theme.primary, borderBottomWidth: 2 }]}
                                        onPress={() => setRecipeTab(tab)}
                                    >
                                        <Typography
                                            variant="bodySmall"
                                            color={recipeTab === tab ? theme.primary : theme.textLight}
                                            style={recipeTab === tab ? { fontWeight: '600' } : undefined}
                                        >
                                            {tab === 'favorites' ? `Favoris (${favoriteRecipes.length})` : `Récentes (${recentRecipes.length})`}
                                        </Typography>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            {displayedRecipes.length > 0 ? (
                                <ScrollView horizontal showsHorizontalScrollIndicator={false}
                                    contentContainerStyle={{ gap: S.md, paddingTop: S.md }}>
                                    {displayedRecipes.map((r, i) => (
                                        <Animated.View key={r.id} entering={FadeInRight.delay(i * 40).duration(280)}>
                                            <RecipeCompactCard
                                                recipe={r}
                                                theme={theme}
                                                onPress={() => navigation.navigate('RecipeDetail', { recipeId: r.id })}
                                            />
                                        </Animated.View>
                                    ))}
                                </ScrollView>
                            ) : (
                                <View style={[s.emptyRecipe, { borderColor: theme.border }]}>
                                    <Ionicons name={recipeTab === 'favorites' ? 'heart-outline' : 'book-outline'}
                                        size={24} color={theme.textLight} />
                                    <Typography variant="bodySmall" color={theme.textSecondary} style={{ marginTop: S.sm }}>
                                        {recipeTab === 'favorites' ? 'Aucun favori' : 'Aucune recette'}
                                    </Typography>
                                </View>
                            )}
                        </Animated.View>
                    )
                }

                {/* Bottom spacer */}
                <View style={{ height: 96 }} />
            </View >
        </ScrollView >
    );
};

// ── Styles ──────────────────────────────────────────────────
const s = StyleSheet.create({
    root: { flex: 1 },

    // Header — max ~120px (15vh on mobile)
    // Header
    header: {
        paddingBottom: 24,
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
        position: 'relative',
        overflow: 'hidden',
    },
    blob1: {
        position: 'absolute',
        top: -50,
        right: -30,
        width: 150,
        height: 150,
        borderRadius: 75,
        backgroundColor: 'rgba(255,255,255,0.15)',
    },
    blob2: {
        position: 'absolute',
        bottom: -20,
        left: -40,
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: 'rgba(255,255,255,0.1)',
    },
    headerInner: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 44, // Enforce minimum height to match standard header rows
        marginTop: S.md, // Match RecipesScreen headerTop margin
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: S.xs,
    },
    headerIcon: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.12)',
    },
    avatarWrap: {
        marginLeft: S.sm,
    },
    avatar: {
        width: 36,
        height: 36,
        borderRadius: 18,
        borderWidth: 1.5,
        borderColor: 'rgba(255,255,255,0.3)',
    },

    // Body
    body: {
        paddingTop: S.md,
    },
    section: {
        paddingHorizontal: S.md,
        marginBottom: S.lg,
    },
    sectionRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: S.sm,
    },

    // Stat strip
    statStripWrap: {
        marginHorizontal: S.md,
        marginBottom: S.lg,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        overflow: 'hidden',
        ...Shadows.xs,
    },
    statRow: {
        flexDirection: 'row',
        gap: S.sm,
    },
    statItem: {
        flex: 1,
        alignItems: 'center',
        paddingTop: S.sm,
        paddingBottom: S.md,
    },
    statIconBadge: {
        width: 34,
        height: 34,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },

    // Meal cards (compact horizontal)
    mealCard: {
        flexDirection: 'row',
        alignItems: 'center',
        width: 200,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        overflow: 'hidden',
    },
    mealThumb: {
        width: 56,
        height: 56,
    },
    mealBody: {
        flex: 1,
        paddingHorizontal: S.sm,
        paddingVertical: S.xs,
    },
    imgFill: {
        width: '100%',
        height: '100%',
    },
    imgPlaceholder: {
        width: '100%',
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
    },

    // Empty planner
    emptyPlanner: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: S.md,
        borderRadius: RADIUS.md,
        borderWidth: 1,
    },

    // Macro bars — objectifs du jour
    macroRow: {
        flexDirection: 'row',
        gap: S.sm,
        marginTop: S.sm,
    },
    macroBar: {
        flex: 1,
        borderRadius: RADIUS.sm,
        borderWidth: StyleSheet.hairlineWidth,
        padding: S.sm,
        marginTop: S.sm,
    },
    macroBarTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: S.xs,
    },
    macroBarLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    macroBarTrack: {
        height: 3,
        borderRadius: 2,
        overflow: 'hidden',
    },
    macroBarFill: {
        height: '100%',
        borderRadius: 2,
    },


    // Tabs
    tabs: {
        flexDirection: 'row',
        borderBottomWidth: 1,
    },
    tab: {
        paddingVertical: S.sm,
        paddingHorizontal: S.md,
        marginBottom: -1,       // overlap border
    },

    // Recipe cards
    recipeCard: {
        width: 160,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        overflow: 'hidden',
    },
    recipeImg: {
        width: '100%',
        aspectRatio: 16 / 9,
    },
    recipeBody: {
        padding: S.sm,
    },

    // Empty recipe state
    emptyRecipe: {
        alignItems: 'center',
        paddingVertical: S.xl,
        borderRadius: RADIUS.md,
        borderWidth: 1,
        borderStyle: 'dashed',
        marginTop: S.md,
    },
});

export default HomeScreen;
