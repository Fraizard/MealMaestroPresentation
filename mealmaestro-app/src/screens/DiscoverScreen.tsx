import React, { useState, useCallback, useMemo } from 'react';
import {
    View, Text, StyleSheet, FlatList,
    TextInput, TouchableOpacity, ActivityIndicator,
    RefreshControl, Platform, useWindowDimensions
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Spacing, FontSize } from '../constants';
import { recipeService } from '../services';
import { Recipe } from '../types';
import { RecipeCard, RecipeCardSkeleton } from '../components';
import { useTheme } from '../contexts/ThemeContext';
import { RootStackParamList } from '../navigation/MainNavigator';
import { logger } from '../utils/logger';

type DiscoverScreenNavigationProp = NativeStackNavigationProp<RootStackParamList>;

const DiscoverScreen = () => {
    const navigation = useNavigation<DiscoverScreenNavigationProp>();
    const { theme } = useTheme();
    const [recipes, setRecipes] = useState<Recipe[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [search, setSearch] = useState('');

    useFocusEffect(
        useCallback(() => {
            loadPublicRecipes();
        }, [])
    );

    const loadPublicRecipes = async () => {
        try {
            setLoading(true);
            const response = await recipeService.getPublic();
            setRecipes(response.data || []);
        } catch (error) {
            logger.info('Error loading public recipes:', error);
            setRecipes([]);
        } finally {
            setLoading(false);
        }
    };

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        await loadPublicRecipes();
        setRefreshing(false);
    }, []);

    const handleRecipePress = (recipe: Recipe) => {
        navigation.navigate('RecipeDetail', { recipeId: recipe.id });
    };

    const handleFavoriteToggle = async (recipe: Recipe) => {
        const newFavoriteState = !recipe.is_favorite;
        const countDelta = newFavoriteState ? 1 : -1;

        // Mise à jour optimiste de l'UI
        setRecipes(prev => prev.map(r =>
            r.id === recipe.id
                ? { ...r, is_favorite: newFavoriteState, favorites_count: Math.max(0, (r.favorites_count || 0) + countDelta) }
                : r
        ));

        try {
            if (recipe.is_favorite) {
                await recipeService.removeFromFavorites(recipe.id);
            } else {
                await recipeService.addToFavorites(recipe.id);
            }
        } catch (error) {
            logger.info('Error toggling favorite:', error);
            // Revenir en arrière en cas d'erreur
            await loadPublicRecipes();
        }
    };

    const searchResults = search.length > 0
        ? recipes.filter(r =>
            r.title.toLowerCase().includes(search.toLowerCase()) ||
            (r.description?.toLowerCase().includes(search.toLowerCase()))
        )
        : recipes;

    // Responsive grid layout
    const { width } = useWindowDimensions();
    const numColumns = useMemo(() => {
        if (width >= 1200) return 4;
        if (width >= 800) return 3;
        return 2;
    }, [width]);

    const cardWidth = useMemo(() => {
        const padding = Spacing.md * 2;
        const gap = Spacing.sm * (numColumns - 1);
        return (width - padding - gap) / numColumns - 4;
    }, [width, numColumns]);

    const renderRecipeCard = ({ item }: { item: Recipe }) => (
        <RecipeCard
            recipe={item}
            onPress={() => handleRecipePress(item)}
            onFavoritePress={() => handleFavoriteToggle(item)}
            style={{ width: cardWidth, marginBottom: Spacing.sm }}
            compact
        />
    );

    return (
        <View style={[styles.container, { backgroundColor: theme.background }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: theme.surface }]}>
                <Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">🌍 Découvrir</Text>
                <Text style={[styles.subtitle, { color: theme.textSecondary }]}>Explorez les recettes de la communauté</Text>
            </View>

            {/* Barre de recherche */}
            <View style={[styles.searchContainer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Ionicons name="search" size={20} color={theme.textLight} style={styles.searchIcon} />
                <TextInput
                    style={[styles.searchInput, { color: theme.text }]}
                    placeholder="Rechercher une recette..."
                    placeholderTextColor={theme.textLight}
                    accessibilityLabel="Rechercher une recette"
                    value={search}
                    onChangeText={setSearch}
                />
                {search.length > 0 && (
                    <TouchableOpacity onPress={() => setSearch('')}>
                        <Ionicons name="close-circle" size={20} color={theme.textLight} />
                    </TouchableOpacity>
                )}
            </View>

            {/* Liste des recettes */}
            {loading ? (
                <ActivityIndicator size="large" color={theme.primary} style={styles.loader} />
            ) : searchResults.length === 0 ? (
                <View style={styles.emptyState}>
                    <Ionicons name="globe-outline" size={64} color={theme.textLight} />
                    <Text style={[styles.emptyTitle, { color: theme.text }]}>Aucune recette publique</Text>
                    <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
                        Soyez le premier à partager !
                    </Text>
                </View>
            ) : (
                <FlatList
                    key={`grid-${numColumns}`}
                    data={searchResults}
                    renderItem={renderRecipeCard}
                    keyExtractor={(item) => item.id}
                    numColumns={numColumns}
                    columnWrapperStyle={styles.gridRow}
                    contentContainerStyle={styles.list}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                            colors={[theme.primary]}
                        />
                    }
                />
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        padding: Spacing.lg,
        paddingTop: Spacing.xl,
    },
    title: {
        fontSize: FontSize.title,
        fontWeight: 'bold',
    },
    subtitle: {
        fontSize: FontSize.md,
        marginTop: Spacing.xs
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        margin: Spacing.md,
        borderRadius: 12,
        paddingHorizontal: Spacing.md,
        borderWidth: 1,
    },
    searchIcon: {
        marginRight: Spacing.sm
    },
    searchInput: {
        flex: 1,
        paddingVertical: Spacing.md,
        fontSize: FontSize.md,
    },
    loader: {
        marginTop: Spacing.xxl
    },
    list: {
        paddingHorizontal: Spacing.md,
        paddingBottom: 100
    },
    gridRow: {
        justifyContent: 'flex-start',
        gap: Spacing.sm
    },
    emptyState: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.xl
    },
    emptyTitle: {
        fontSize: FontSize.xl,
        fontWeight: '600',
        marginTop: Spacing.lg
    },
    emptySubtitle: {
        fontSize: FontSize.md,
        marginTop: Spacing.sm,
        textAlign: 'center'
    }
});

export default DiscoverScreen;
