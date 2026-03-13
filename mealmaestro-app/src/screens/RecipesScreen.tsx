/**
 * RecipesScreen - Liste de recettes avec filtres et recherche
 *
 * @updated 2026-02-08 - Phase 4: Typography, SemanticSpacing, theme tokens, borderRadius 24
 * @updated 2026-02-12 - Added standardized orange header container
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
    View, StyleSheet, FlatList,
    TextInput, TouchableOpacity, ActivityIndicator,
    RefreshControl, ScrollView, Platform, LayoutAnimation,
    Modal, KeyboardAvoidingView,
} from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeIn, useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { useNavigation, useFocusEffect, useRoute, RouteProp, CompositeNavigationProp } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Spacing, FontSize, BorderRadius, Shadows, SemanticSpacing, LayoutConstraints, WebStyles } from '../constants/theme';
import { recipeService, planningService, friendsService } from '../services';
import type { RecipeInvitation } from '../services/friends.service';
import { getAuthSource } from '../utils/images';
import { Recipe } from '../types';
import { RecipeCard, RecipeCardSkeleton, Typography, EmptyStateCard, GradientHeader } from '../components';
import { useTheme } from '../contexts/ThemeContext';
import { useHouseholdStore, useAuthStore, useRecipeGenerationStore, useFriendStore } from '../stores';
import { useToast } from '../contexts';
import { RootStackParamList, MainTabParamList } from '../navigation/MainNavigator';
import { useBreakpoint } from '../hooks';
import { logger } from '../utils/logger';

type RecipesScreenNavigationProp = CompositeNavigationProp<
    BottomTabNavigationProp<MainTabParamList, 'Recipes'>,
    NativeStackNavigationProp<RootStackParamList>
>;

type RecipesScreenRouteProp = RouteProp<MainTabParamList, 'Recipes'>;

type FilterTab = 'all' | 'favorites' | 'discover' | 'received';
type Category = 'all' | 'plat' | 'entree' | 'dessert' | 'breakfast' | 'snack';
type Difficulty = 'all' | 'easy' | 'medium' | 'hard';

const CATEGORIES: { value: Category; label: string; icon: string }[] = [
    { value: 'all', label: 'Tout', icon: 'apps-outline' },
    { value: 'plat', label: 'Plats', icon: 'fast-food-outline' },
    { value: 'entree', label: 'Entrées', icon: 'restaurant-outline' },
    { value: 'dessert', label: 'Desserts', icon: 'ice-cream-outline' },
    { value: 'breakfast', label: 'Petit-déj', icon: 'cafe-outline' },
    { value: 'snack', label: 'Snacks', icon: 'nutrition-outline' },
];

const DIFFICULTIES: { value: Difficulty; label: string }[] = [
    { value: 'all', label: 'Toutes' },
    { value: 'easy', label: 'Facile' },
    { value: 'medium', label: 'Moyen' },
    { value: 'hard', label: 'Difficile' },
];

const RecipesScreen = () => {
    const route = useRoute<RecipesScreenRouteProp>();
    const params = route.params || {};
    const { returnTo, date, mealType, initialTab } = params;
    const isSelectionMode = !!returnTo;

    const navigation = useNavigation<RecipesScreenNavigationProp>();
    const insets = useSafeAreaInsets();
    const { theme, isDark } = useTheme();
    const { showSuccess, showError } = useToast();
    const authUser = useAuthStore(state => state.user);
    const { activeHousehold } = useHouseholdStore();
    const { isGenerating: isAIGenerating, startGeneration } = useRecipeGenerationStore();
    const { loadBadge } = useFriendStore();

    const [recipes, setRecipes] = useState<Recipe[]>([]);
    const [favorites, setFavorites] = useState<Recipe[]>([]);
    const [publicRecipes, setPublicRecipes] = useState<Recipe[]>([]);
    const [receivedInvitations, setReceivedInvitations] = useState<RecipeInvitation[]>([]);
    const [loadingReceived, setLoadingReceived] = useState(false);
    const [copyingId, setCopyingId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [search, setSearch] = useState('');

    // Active Tab with initial value from params
    const [activeTab, setActiveTab] = useState<FilterTab>(initialTab || 'all');

    const [selectedCategory, setSelectedCategory] = useState<Category>('all');
    const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('all');
    const [showFilters, setShowFilters] = useState(false);
    const [adding, setAdding] = useState(false);

    // Update tab if params change (e.g. re-navigation via deep link)
    useFocusEffect(
        useCallback(() => {
            if (initialTab) {
                setActiveTab(initialTab);
            }
        }, [initialTab])
    );

    const rotation = useSharedValue(0);

    React.useEffect(() => {
        if (isAIGenerating) {
            rotation.value = withRepeat(
                withTiming(360, { duration: 1000, easing: Easing.linear }),
                -1,
                false
            );
        } else {
            rotation.value = withTiming(0, { duration: 300 });
        }
    }, [isAIGenerating]);

    const animatedStyle = useAnimatedStyle(() => {
        return {
            transform: [{ rotate: `${rotation.value}deg` }]
        };
    });

    // Charger les recettes reçues quand on bascule sur cet onglet
    const loadReceivedInvitations = useCallback(async () => {
        try {
            setLoadingReceived(true);
            const data = await friendsService.getReceivedRecipes();
            setReceivedInvitations(data);
        } catch (error) {
            logger.info('Error loading received recipes:', error);
        } finally {
            setLoadingReceived(false);
        }
    }, []);

    React.useEffect(() => {
        if (activeTab === 'received') {
            loadReceivedInvitations();
        }
    }, [activeTab]);

    const toggleFilters = async () => {
        if (Platform.OS !== 'web') {
            await Haptics.selectionAsync();
        }
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setShowFilters(!showFilters);
    };

    useFocusEffect(
        useCallback(() => {
            loadRecipes();
        }, [])
    );

    const loadRecipes = async () => {
        try {
            setLoading(true);
            const [recipesRes, favoritesRes, publicRes] = await Promise.all([
                recipeService.getMyRecipes(),
                recipeService.getFavorites(),
                recipeService.getPublic()
            ]);
            setRecipes(recipesRes.data);
            setFavorites(favoritesRes.data);
            setPublicRecipes(publicRes.data || []);
        } catch (error) {
            logger.info('Error loading recipes:', error);
        } finally {
            setLoading(false);
        }
    };

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        await loadRecipes();
        setRefreshing(false);
    }, []);

    const handleRecipePress = async (recipe: Recipe) => {
        if (isSelectionMode) {
            handleSelectRecipe(recipe);
        } else {
            navigation.navigate('RecipeDetail', { recipeId: recipe.id });
        }
    };

    const handleSelectRecipe = async (recipe: Recipe) => {
        if (!date || !mealType) {
            alert("Veuillez sélectionner un créneau depuis le planning.");
            navigation.goBack();
            return;
        }

        const confirmMessage = `Ajouter "${recipe.title}" au planning du ${new Date(date).toLocaleDateString()} (${mealType}) ?`;
        const confirmed = typeof window !== 'undefined' ? window.confirm(confirmMessage) : true;

        if (confirmed) {
            try {
                setAdding(true);
                if (activeHousehold) {
                    await planningService.addPlanItem(activeHousehold.id, 'current', {
                        recipe_id: recipe.id,
                        date: date,
                        meal_type: mealType,
                        servings: recipe.servings || 1
                    });
                } else {
                    await planningService.addPersonalPlanItem({
                        recipe_id: recipe.id,
                        planned_date: date,
                        meal_type: mealType,
                        servings: recipe.servings || 1
                    });
                }

                if (typeof window !== 'undefined') window.alert("Repas ajouté !");

                // Nettoyer les paramètres de navigation et retourner au planning
                navigation.setParams({ returnTo: undefined, date: undefined, mealType: undefined });
                navigation.navigate('Planning');
            } catch (error) {
                logger.info('Error adding meal:', error);
                alert("Erreur lors de l'ajout.");
            } finally {
                setAdding(false);
            }
        }
    };

    const handleFavoriteToggle = async (recipe: Recipe) => {
        const newFavoriteState = !recipe.is_favorite;
        const countDelta = newFavoriteState ? 1 : -1;

        // Helper: met à jour is_favorite + favorites_count pour une recette donnée
        const patchRecipe = (r: Recipe) =>
            r.id === recipe.id
                ? { ...r, is_favorite: newFavoriteState, favorites_count: Math.max(0, (r.favorites_count || 0) + countDelta) }
                : r;

        // Synchroniser les 3 listes
        setRecipes(prev => prev.map(patchRecipe));
        setPublicRecipes(prev => prev.map(patchRecipe));
        setFavorites(prev => {
            if (newFavoriteState) {
                const patched = { ...recipe, is_favorite: true, favorites_count: Math.max(0, (recipe.favorites_count || 0) + countDelta) };
                return prev.find(r => r.id === recipe.id)
                    ? prev.map(patchRecipe)
                    : [...prev, patched];
            } else {
                return prev.filter(r => r.id !== recipe.id);
            }
        });

        try {
            if (recipe.is_favorite) {
                await recipeService.removeFromFavorites(recipe.id);
            } else {
                await recipeService.addToFavorites(recipe.id);
            }
        } catch (error) {
            logger.info('Error toggling favorite:', error);
            await loadRecipes();
        }
    };

    const handleCopyInvitation = async (inv: RecipeInvitation) => {
        try {
            setCopyingId(inv.id);
            // Le backend effectue la copie complète et retourne l'ID de la nouvelle recette
            const res = await friendsService.copyReceivedRecipe(inv.id);
            showSuccess('Recette copiée dans vos recettes !');
            setReceivedInvitations(prev => prev.filter(r => r.id !== inv.id));
            loadBadge();
            if (res?.recipe_id) {
                navigation.navigate('RecipeDetail', { recipeId: res.recipe_id });
            }
        } catch (error: any) {
            showError(error?.response?.data?.message || 'Erreur lors de la copie');
        } finally {
            setCopyingId(null);
        }
    };

    const handleEditRecipe = (recipe: Recipe) => {
        navigation.navigate('CreateRecipe', { recipeId: recipe.id });
    };

    const handleDeleteRecipe = async (recipe: Recipe) => {
        try {
            await recipeService.delete(recipe.id);
            await loadRecipes();
        } catch (error) {
            logger.info('Error deleting recipe:', error);
        }
    };

    const filteredRecipes = activeTab === 'discover' ? publicRecipes : activeTab === 'favorites' ? favorites : recipes;

    const searchResults = filteredRecipes.filter(r => {
        const matchesSearch = search.length === 0 ||
            r.title.toLowerCase().includes(search.toLowerCase()) ||
            (r.description?.toLowerCase().includes(search.toLowerCase()));
        const matchesCategory = selectedCategory === 'all' || r.category === selectedCategory;
        const matchesDifficulty = selectedDifficulty === 'all' || r.difficulty === selectedDifficulty;
        return matchesSearch && matchesCategory && matchesDifficulty;
    });

    const { width } = useBreakpoint();

    const numColumns = useMemo(() => {
        if (width >= 1200) return 4;
        if (width >= 800) return 3;
        return 2;
    }, [width]);

    const cardWidth = useMemo(() => {
        const padding = SemanticSpacing.ScreenPadding * 2;
        const gap = Spacing.sm * (numColumns - 1);
        return (width - padding - gap) / numColumns;
    }, [width, numColumns]);

    const renderRecipeCard = useCallback(({ item, index }: { item: Recipe; index: number }) => {
        const isOwner = item.author_id === authUser?.id;
        return (
            <RecipeCard
                recipe={item}
                onPress={() => handleRecipePress(item)}
                onFavoritePress={() => handleFavoriteToggle(item)}
                onEditPress={isOwner ? () => handleEditRecipe(item) : undefined}
                onDeletePress={isOwner ? () => handleDeleteRecipe(item) : undefined}
                style={{
                    width: cardWidth,
                    marginBottom: Spacing.sm,
                    ...(isSelectionMode ? { borderColor: theme.primary, borderWidth: 2 } : {})
                }}
                compact
            />
        );
    }, [cardWidth, isSelectionMode, theme.primary, authUser?.id]);


    return (
        <View style={[styles.container, { backgroundColor: theme.background }]}>
            {/* Standardized Header Gradient */}
            <GradientHeader style={styles.headerContainer}>
                <Animated.View entering={FadeIn.duration(300)} style={styles.headerContent}>
                    <View style={styles.headerTop}>
                        <View style={{ alignItems: 'center', flex: 1 }}>
                            <Typography variant="display" color={theme.onPrimary} style={{ fontSize: 28 }}>
                                Recettes
                            </Typography>
                        </View>
                    </View>
                </Animated.View>
            </GradientHeader>

            {/* Mode Sélection Banner - Adjusted position */}
            {isSelectionMode && (
                <View style={[styles.selectionBanner, { backgroundColor: theme.primary }]}>
                    <Typography variant="bodySmall" color={theme.onPrimary} style={{ fontWeight: '700' }}>
                        Sélectionnez une recette pour le {new Date(date || new Date()).toLocaleDateString()}
                    </Typography>
                    <TouchableOpacity onPress={() => navigation.goBack()}>
                        <Ionicons name="close" size={24} color={theme.onPrimary} />
                    </TouchableOpacity>
                </View>
            )}

            {/* Main Content Area with Overlap */}
            <View style={{ flex: 1, marginTop: -30 }}>
                {/* Search Bar - Overlapping Header */}
                <View style={[styles.searchContainer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    <Ionicons name="search" size={20} color={theme.textLight} style={styles.searchIcon} />
                    <TextInput
                        style={[styles.searchInput, { color: theme.text }]}
                        placeholder="Rechercher une recette..."
                        placeholderTextColor={theme.textMuted}
                        value={search}
                        onChangeText={setSearch}
                        accessibilityLabel="Rechercher une recette"
                    />
                    <TouchableOpacity
                        onPress={toggleFilters}
                        style={styles.filterButton}
                        accessibilityLabel={showFilters ? 'Fermer les filtres' : 'Ouvrir les filtres'}
                        accessibilityRole="button"
                    >
                        <Ionicons
                            name="options-outline"
                            size={20}
                            color={showFilters || selectedCategory !== 'all' || selectedDifficulty !== 'all' ? theme.primary : theme.textLight}
                        />
                    </TouchableOpacity>
                    {search.length > 0 && (
                        <TouchableOpacity onPress={() => setSearch('')}>
                            <Ionicons name="close-circle" size={20} color={theme.textLight} />
                        </TouchableOpacity>
                    )}
                </View>

                {/* Filters & Content should be scrollable together or separate?
                    Here we keep them outside the main list to stay fixed,
                    OR we can put them in ListHeaderComponent if we want them to scroll.
                    Given the design, let's keep tabs fixed below search.
                */}

                {/* Categories & Filter Panel */}
                <View style={{ marginBottom: Spacing.sm }}>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.categoriesContainer}
                        contentContainerStyle={styles.categoriesContent}
                    >
                        {CATEGORIES.map((cat) => {
                            const isActive = selectedCategory === cat.value;
                            return (
                                <TouchableOpacity
                                    key={cat.value}
                                    style={[
                                        styles.categoryChip,
                                        { backgroundColor: theme.surface, borderColor: theme.border },
                                        isActive && { backgroundColor: theme.primary, borderColor: theme.primary },
                                        WebStyles.cursorPointer
                                    ]}
                                    onPress={() => setSelectedCategory(cat.value)}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: isActive }}
                                >
                                    <Ionicons name={cat.icon as any} size={16} color={isActive ? theme.onPrimary : theme.primary} />
                                    <Typography
                                        variant="bodySmall"
                                        color={isActive ? theme.onPrimary : theme.text}
                                    >
                                        {cat.label}
                                    </Typography>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>

                    {/* Difficulty Filters */}
                    {showFilters && (
                        <Animated.View entering={FadeInDown.duration(200)} style={[styles.difficultyContainer, { backgroundColor: theme.surface }]}>
                            <Typography variant="bodySmall" color={theme.textSecondary}>
                                Difficulté :
                            </Typography>
                            <View style={styles.difficultyChips}>
                                {DIFFICULTIES.map((diff) => {
                                    const isActive = selectedDifficulty === diff.value;
                                    return (
                                        <TouchableOpacity
                                            key={diff.value}
                                            style={[
                                                styles.difficultyChip,
                                                { borderColor: theme.border },
                                                isActive && { backgroundColor: theme.primary, borderColor: theme.primary }
                                            ]}
                                            onPress={() => setSelectedDifficulty(diff.value)}
                                        >
                                            <Typography
                                                variant="bodySmall"
                                                color={isActive ? theme.onPrimary : theme.text}
                                            >
                                                {diff.label}
                                            </Typography>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </Animated.View>
                    )}
                </View>

                {/* Tabs */}
                <View style={[styles.tabsContainer, { marginBottom: Spacing.md }]}>
                    <TouchableOpacity
                        style={[styles.tab, { backgroundColor: theme.surface }, activeTab === 'all' && { backgroundColor: theme.primary + '20' }]}
                        onPress={() => setActiveTab('all')}
                    >
                        <Typography
                            variant="bodySmall"
                            color={activeTab === 'all' ? theme.primary : theme.textSecondary}
                            style={activeTab === 'all' ? { fontWeight: '600' } : undefined}
                        >
                            Recettes ({recipes.length})
                        </Typography>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tab, { backgroundColor: theme.surface }, activeTab === 'favorites' && { backgroundColor: theme.primary + '20' }]}
                        onPress={() => setActiveTab('favorites')}
                    >
                        <Ionicons
                            name="heart"
                            size={16}
                            color={activeTab === 'favorites' ? theme.primary : theme.textSecondary}
                        />
                        <Typography
                            variant="bodySmall"
                            color={activeTab === 'favorites' ? theme.primary : theme.textSecondary}
                            style={activeTab === 'favorites' ? { fontWeight: '600' } : undefined}
                        >
                            Favoris ({favorites.length})
                        </Typography>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tab, { backgroundColor: theme.surface }, activeTab === 'discover' && { backgroundColor: theme.primary + '20' }]}
                        onPress={() => setActiveTab('discover')}
                    >
                        <Ionicons
                            name="compass-outline"
                            size={16}
                            color={activeTab === 'discover' ? theme.primary : theme.textSecondary}
                        />
                        <Typography
                            variant="bodySmall"
                            color={activeTab === 'discover' ? theme.primary : theme.textSecondary}
                            style={activeTab === 'discover' ? { fontWeight: '600' } : undefined}
                        >
                            Découvrir
                        </Typography>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tab, { backgroundColor: theme.surface }, activeTab === 'received' && { backgroundColor: theme.primary + '20' }]}
                        onPress={() => setActiveTab('received')}
                    >
                        <View style={{ position: 'relative' }}>
                            <Ionicons
                                name="mail-outline"
                                size={16}
                                color={activeTab === 'received' ? theme.primary : theme.textSecondary}
                            />
                            {receivedInvitations.length > 0 && (
                                <View style={{ position: 'absolute', top: -3, right: -5, width: 8, height: 8, borderRadius: 4, backgroundColor: theme.error }} />
                            )}
                        </View>
                        <Typography
                            variant="bodySmall"
                            color={activeTab === 'received' ? theme.primary : theme.textSecondary}
                            style={activeTab === 'received' ? { fontWeight: '600' } : undefined}
                        >
                            Reçues{receivedInvitations.length > 0 ? ` (${receivedInvitations.length})` : ''}
                        </Typography>
                    </TouchableOpacity>
                </View>

                {/* List Content */}
                <View style={styles.contentArea}>
                    {activeTab === 'received' ? (
                        loadingReceived ? (
                            <View style={styles.skeletonContainer}>
                                <RecipeCardSkeleton />
                                <RecipeCardSkeleton />
                            </View>
                        ) : receivedInvitations.length === 0 ? (
                            <EmptyStateCard
                                icon="mail-outline"
                                title="Aucune recette reçue"
                                message="Vos amis peuvent vous envoyer des recettes !"
                                style={styles.emptyState}
                            />
                        ) : (
                            <FlatList
                                data={receivedInvitations}
                                keyExtractor={item => item.id}
                                contentContainerStyle={styles.list}
                                showsVerticalScrollIndicator={false}
                                renderItem={({ item }) => {
                                    const imgSource = getAuthSource(item.recipe.image_url);
                                    return (
                                        <View style={[styles.receivedCard, { backgroundColor: theme.surface, ...Shadows.sm }]}>
                                            {/* Image à gauche */}
                                            <TouchableOpacity
                                                onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.recipe_id })}
                                                activeOpacity={0.85}
                                            >
                                                {imgSource ? (
                                                    <Image
                                                        source={imgSource}
                                                        style={styles.receivedCardImage}
                                                        contentFit="cover"
                                                        transition={200}
                                                        accessibilityLabel={`Photo de ${item.recipe.title}`}
                                                    />
                                                ) : (
                                                    <View style={[styles.receivedCardImage, styles.receivedCardImagePlaceholder, { backgroundColor: theme.primary + '20' }]}>
                                                        <Ionicons name="restaurant" size={32} color={theme.primary} />
                                                    </View>
                                                )}
                                            </TouchableOpacity>

                                            {/* Info à droite */}
                                            <View style={styles.receivedCardBody}>
                                                <TouchableOpacity
                                                    onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.recipe_id })}
                                                    activeOpacity={0.8}
                                                >
                                                    <Typography variant="body" color={theme.text} style={{ fontWeight: '600' }} numberOfLines={2}>
                                                        {item.recipe.title}
                                                    </Typography>
                                                    <Typography variant="caption" color={theme.textSecondary} style={{ marginTop: 2 }}>
                                                        De {item.sender.name}
                                                    </Typography>
                                                    {item.message ? (
                                                        <Typography variant="caption" color={theme.textLight} numberOfLines={1} style={{ fontStyle: 'italic', marginTop: 2 }}>
                                                            "{item.message}"
                                                        </Typography>
                                                    ) : null}
                                                </TouchableOpacity>

                                                {/* Boutons */}
                                                <View style={styles.receivedCardActions}>
                                                    <TouchableOpacity
                                                        style={[styles.receivedCardBtn, { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1 }]}
                                                        onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.recipe_id })}
                                                    >
                                                        <Ionicons name="eye-outline" size={14} color={theme.text} />
                                                        <Typography variant="caption" color={theme.text} style={{ marginLeft: 4, fontWeight: '600' }}>
                                                            Voir
                                                        </Typography>
                                                    </TouchableOpacity>
                                                    <TouchableOpacity
                                                        style={[styles.receivedCardBtn, { backgroundColor: theme.primary }]}
                                                        onPress={() => handleCopyInvitation(item)}
                                                        disabled={copyingId === item.id}
                                                    >
                                                        {copyingId === item.id
                                                            ? <ActivityIndicator size="small" color={theme.onPrimary} />
                                                            : <>
                                                                <Ionicons name="copy-outline" size={14} color={theme.onPrimary} />
                                                                <Typography variant="caption" color={theme.onPrimary} style={{ marginLeft: 4, fontWeight: '600' }}>
                                                                    Copier
                                                                </Typography>
                                                            </>
                                                        }
                                                    </TouchableOpacity>
                                                </View>
                                            </View>
                                        </View>
                                    );
                                }}
                            />
                        )
                    ) : loading ? (
                        <View style={styles.skeletonContainer}>
                            <RecipeCardSkeleton />
                            <RecipeCardSkeleton />
                            <RecipeCardSkeleton />
                        </View>
                    ) : searchResults.length === 0 ? (
                        <EmptyStateCard
                            icon={activeTab === 'discover' ? 'globe-outline' : activeTab === 'favorites' ? 'heart-outline' : 'book-outline'}
                            title={activeTab === 'discover' ? 'Aucune recette publique' : activeTab === 'favorites' ? 'Aucun favori' : 'Aucune recette'}
                            message={activeTab === 'discover'
                                ? 'Soyez le premier à partager !'
                                : activeTab === 'favorites'
                                    ? 'Ajoutez des recettes en favoris !'
                                    : 'Créez votre première recette !'}
                            style={styles.emptyState}
                        />
                    ) : (
                        <FlatList
                            key={`grid-${numColumns}`}
                            data={searchResults}
                            renderItem={renderRecipeCard}
                            keyExtractor={(item) => item.id}
                            numColumns={numColumns}
                            columnWrapperStyle={styles.gridRow}
                            contentContainerStyle={[styles.list, { paddingBottom: 100 + insets.bottom }]}
                            showsVerticalScrollIndicator={false}
                            maxToRenderPerBatch={10}
                            windowSize={5}
                            removeClippedSubviews={true}
                            initialNumToRender={8}
                            refreshControl={
                                <RefreshControl
                                    refreshing={refreshing}
                                    onRefresh={onRefresh}
                                    colors={[theme.primary]}
                                    tintColor={theme.primary}
                                />
                            }
                        />
                    )}
                </View>
            </View>

            {/* FABs */}
            <View style={[styles.fabContainer, { bottom: 120 + insets.bottom }]}>
                <TouchableOpacity
                    style={[styles.fab, { backgroundColor: theme.primary, ...Shadows.lg }]}
                    onPress={async () => {
                        if (isAIGenerating) {
                            showSuccess("Génération via l'IA en cours...");
                            return;
                        }
                        if (Platform.OS !== 'web') {
                            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        }
                        navigation.navigate('CreateRecipe');
                    }}
                    disabled={false} // Disable handled in onPress so we can show a toast
                    accessibilityLabel={isAIGenerating ? 'Génération IA en cours…' : 'Créer une nouvelle recette'}
                    accessibilityRole="button"
                >
                    {isAIGenerating
                        ? <ActivityIndicator size="small" color={theme.onPrimary} />
                        : <Ionicons name="add" size={32} color={theme.onPrimary} />
                    }
                </TouchableOpacity>
            </View>

        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    // Header Styles
    headerContainer: {
        marginBottom: 0,
    },
    headerContent: {
        zIndex: 1,
    },
    headerTop: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: Spacing.md,
    },
    selectionBanner: {
        padding: Spacing.sm,
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        marginBottom: Spacing.sm,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: SemanticSpacing.ScreenPadding,
        marginBottom: Spacing.md,
        borderRadius: BorderRadius.xl,
        paddingHorizontal: Spacing.md,
        borderWidth: 1,
        height: 52,
        ...Shadows.md,
    },
    searchIcon: {
        marginRight: Spacing.sm,
    },
    searchInput: {
        flex: 1,
        paddingVertical: Spacing.md,
        fontSize: FontSize.md,
    },
    tabsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        gap: Spacing.sm,
        alignItems: 'center',
    },
    tab: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: Spacing.sm,
        paddingHorizontal: Spacing.md,
        borderRadius: BorderRadius.full,
        gap: Spacing.xs,
    },
    tabSeparator: {
        width: 1,
        height: '60%',
        backgroundColor: 'rgba(0,0,0,0.1)',
        alignSelf: 'center' as const,
    },
    contentArea: {
        flex: 1,
        minHeight: 0,
    },
    list: {
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        paddingBottom: 100,
    },
    emptyState: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.xl,
    },
    fabContainer: {
        position: 'absolute',
        right: SemanticSpacing.ScreenPadding,
        alignItems: 'center',
        gap: Spacing.md,
    },
    fab: {
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center',
    },
    aiModalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.45)',
        justifyContent: 'flex-end',
        paddingHorizontal: 16,
        paddingBottom: 140,
    },
    aiModalCard: {
        borderRadius: 24,
        padding: 24,
        alignItems: 'center',
    },
    aiModalIcon: {
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 12,
    },
    aiModalInput: {
        width: '100%',
        borderRadius: 14,
        borderWidth: 1,
        padding: 14,
        fontSize: 15,
        minHeight: 70,
        textAlignVertical: 'top',
        marginBottom: 16,
    },
    aiModalActions: {
        flexDirection: 'row',
        gap: 12,
        width: '100%',
    },
    aiModalBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 14,
        borderRadius: 14,
    },
    filterButton: {
        padding: Spacing.xs,
        marginRight: Spacing.xs,
    },
    categoriesContainer: {
        maxHeight: 50,
        marginBottom: Spacing.sm,
        flexShrink: 0,
    },
    categoriesContent: {
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        gap: Spacing.sm,
    },
    categoryChip: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.xs,
        paddingHorizontal: Spacing.md,
        borderRadius: BorderRadius.full,
        borderWidth: 1,
        gap: Spacing.xs,
    },
    difficultyContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        marginBottom: Spacing.sm,
        gap: Spacing.sm,
        marginTop: Spacing.xs,
    },
    difficultyChips: {
        flexDirection: 'row',
        gap: Spacing.xs,
    },
    difficultyChip: {
        paddingVertical: Spacing.xs,
        paddingHorizontal: Spacing.md,
        borderRadius: BorderRadius.full,
        borderWidth: 1,
    },
    skeletonContainer: {
        padding: SemanticSpacing.ScreenPadding,
    },
    gridRow: {
        justifyContent: 'flex-start',
        gap: Spacing.sm,
    },
    receivedCard: {
        flexDirection: 'row',
        borderRadius: BorderRadius.lg,
        marginBottom: Spacing.sm,
        overflow: 'hidden',
    },
    receivedCardImage: {
        width: 100,
        height: 110,
    },
    receivedCardImagePlaceholder: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    receivedCardBody: {
        flex: 1,
        padding: Spacing.sm,
        justifyContent: 'space-between',
    },
    receivedCardActions: {
        flexDirection: 'row',
        gap: Spacing.xs,
        marginTop: Spacing.sm,
    },
    receivedCardBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: Spacing.sm,
        paddingVertical: 6,
        borderRadius: BorderRadius.md,
        flex: 1,
        justifyContent: 'center',
    },
});

export default RecipesScreen;
