import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View, StyleSheet, Modal, TouchableOpacity, TextInput, FlatList,
  ActivityIndicator, Platform, Dimensions
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Spacing, BorderRadius, Shadows } from '../constants';
import { getAuthSource } from '../utils/images';
import Typography from './Typography';
import { useTheme } from '../contexts/ThemeContext';
import { Recipe } from '../types';
import { recipeService } from '../services';
import { logger } from '../utils/logger';

// Types
type FilterTab = 'all' | 'favorites' | 'discover';
type Category = 'all' | 'plat' | 'entree' | 'dessert' | 'breakfast' | 'snack';
type Difficulty = 'all' | 'easy' | 'medium' | 'hard';

interface RecipeSelectorModalProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (recipe: Recipe) => void;
  placeholderDate?: string;
  placeholderMealType?: string;
}

const CATEGORIES: { value: Category; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { value: 'all', label: 'Tout', icon: 'apps-outline' },
  { value: 'plat', label: 'Plats', icon: 'fast-food-outline' },
  { value: 'entree', label: 'Entrées', icon: 'restaurant-outline' },
  { value: 'dessert', label: 'Desserts', icon: 'ice-cream-outline' },
  { value: 'breakfast', label: 'Petit-déj', icon: 'cafe-outline' },
  { value: 'snack', label: 'Snacks', icon: 'nutrition-outline' },
];

const TAB_CONFIG = [
  { key: 'all' as FilterTab, label: 'Mes recettes', icon: 'book-outline' as const },
  { key: 'favorites' as FilterTab, label: 'Favoris', icon: 'heart-outline' as const },
  { key: 'discover' as FilterTab, label: 'Découvrir', icon: 'compass-outline' as const },
];

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const NUM_COLUMNS = Platform.OS === 'web' ? 6 : 2;
const CARD_GAP = 6;
const CARD_PADDING = 10;
const CARD_WIDTH = (SCREEN_WIDTH - CARD_PADDING * 2 - CARD_GAP * (NUM_COLUMNS - 1)) / NUM_COLUMNS;

const RecipeSelectorModal: React.FC<RecipeSelectorModalProps> = ({
  visible, onClose, onSelect, placeholderDate, placeholderMealType
}) => {
  const { theme, isDark } = useTheme();

  // Data State
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [favorites, setFavorites] = useState<Recipe[]>([]);
  const [publicRecipes, setPublicRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(false);

  // Filter State
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [selectedCategory, setSelectedCategory] = useState<Category>('all');

  // Load Data when visible
  useEffect(() => {
    if (visible) {
      loadRecipes();
    }
  }, [visible]);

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
      logger.info('Error loading recipes for selector:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (recipe: Recipe) => {
    logger.info('[RecipeSelectorModal] handleSelect called with recipe:', recipe.title);
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync();
    }
    logger.info('[RecipeSelectorModal] Calling onSelect callback');
    onSelect(recipe);
  };

  // Filter Logic
  const filteredRecipes = useMemo(() => {
    const source = activeTab === 'discover' ? publicRecipes : activeTab === 'favorites' ? favorites : recipes;
    return source.filter(r => {
      const matchesSearch = search.length === 0 ||
        r.title.toLowerCase().includes(search.toLowerCase()) ||
        (r.description?.toLowerCase().includes(search.toLowerCase()));
      const matchesCategory = selectedCategory === 'all' || r.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [activeTab, recipes, favorites, publicRecipes, search, selectedCategory]);

  const getDifficultyBadge = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return { label: 'Facile', color: '#34C759' };
      case 'medium': return { label: 'Moyen', color: '#FF9500' };
      case 'hard': return { label: 'Difficile', color: '#FF3B30' };
      default: return null;
    }
  };

  // Render Item — Image-dominant card with gradient overlay
  const renderItem = useCallback(({ item }: { item: Recipe }) => {
    const imageSource = getAuthSource(item.image_url);
    const badge = getDifficultyBadge(item.difficulty);

    return (
      <TouchableOpacity
        style={[styles.card, { backgroundColor: theme.surface, width: CARD_WIDTH }]}
        onPress={() => handleSelect(item)}
        activeOpacity={0.85}
      >
        {/* Image */}
        <View style={styles.cardImageWrap}>
          {imageSource ? (
            <Image
              source={imageSource}
              style={styles.cardImage}
              contentFit="cover"
              transition={300}
            />
          ) : (
            <View style={[styles.cardImagePlaceholder, { backgroundColor: theme.primary + '18' }]}>
              <Ionicons name="restaurant-outline" size={36} color={theme.primary} />
            </View>
          )}

          {/* Gradient overlay on image bottom */}
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.65)']}
            style={styles.cardGradient}
          />

          {/* Title over image */}
          <View style={styles.cardTitleWrap}>
            <Typography
              variant="body"
              color="#FFFFFF"
              style={{ fontWeight: '700', fontSize: 12, lineHeight: 15, textShadowColor: 'rgba(0,0,0,0.4)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }}
              numberOfLines={2}
            >
              {item.title}
            </Typography>
          </View>

          {/* Difficulty badge */}
          {badge && (
            <View style={[styles.difficultyBadge, { backgroundColor: badge.color }]}>
              <Typography variant="caption" color="#FFF" style={{ fontSize: 9, fontWeight: '700' }}>
                {badge.label}
              </Typography>
            </View>
          )}
        </View>

        {/* Bottom row — time + add button */}
        <View style={[styles.cardBottom, { borderTopColor: theme.border + '40' }]}>
          <View style={styles.cardMeta}>
            <Ionicons name="time-outline" size={12} color={theme.textSecondary} />
            <Typography variant="caption" color={theme.textSecondary} style={{ fontSize: 10, marginLeft: 3 }}>
              {item.prep_time_min} min
            </Typography>
          </View>
          <View style={[styles.addBtn, { backgroundColor: theme.primary }]}>
            <Ionicons name="add" size={16} color="#FFF" />
          </View>
        </View>
      </TouchableOpacity>
    );
  }, [theme]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        {/* ── Header ── */}
        <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border + '50' }]}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.6}>
            <Ionicons name="close" size={24} color={theme.text} />
          </TouchableOpacity>
          <Typography variant="heading" style={{ fontSize: 18, fontWeight: '800' }}>
            Choisir une recette
          </Typography>
          <View style={{ width: 40 }} />
        </View>

        {/* ── Search ── */}
        <View style={[styles.searchWrap, { backgroundColor: theme.surface }]}>
          <View style={[styles.searchBar, { backgroundColor: isDark ? theme.background : '#F2F2F7', borderColor: 'transparent' }]}>
            <Ionicons name="search" size={18} color={theme.textLight} />
            <TextInput
              style={[styles.searchInput, { color: theme.text }]}
              placeholder="Rechercher une recette…"
              placeholderTextColor={theme.textLight}
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={18} color={theme.textLight} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ── Tabs ── */}
        <View style={[styles.tabsWrap, { backgroundColor: theme.surface }]}>
          <View style={styles.tabsRow}>
            {TAB_CONFIG.map((tab, index) => {
              const isActive = activeTab === tab.key;
              const isLast = index === TAB_CONFIG.length - 1;
              const nextIsActive = !isLast && activeTab === TAB_CONFIG[index + 1].key;
              const showSeparator = !isLast && !isActive && !nextIsActive;

              return (
                <React.Fragment key={tab.key}>
                  <TouchableOpacity
                    style={[
                      styles.tab,
                      isActive && styles.tabActive
                    ]}
                    onPress={() => setActiveTab(tab.key)}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name={tab.icon}
                      size={14}
                      color={isActive ? theme.primary : theme.textSecondary}
                      style={{ marginRight: 4 }}
                    />
                    <Typography
                      variant="caption"
                      color={isActive ? theme.primary : theme.textSecondary}
                      style={{ fontWeight: isActive ? '700' : '500', fontSize: 12 }}
                    >
                      {tab.label}
                    </Typography>
                  </TouchableOpacity>
                  {showSeparator && <View style={styles.tabSeparator} />}
                </React.Fragment>
              );
            })}
          </View>
        </View>

        {/* ── Categories ── */}
        <View style={{ backgroundColor: theme.surface, paddingBottom: Spacing.sm }}>
          <FlatList
            horizontal
            data={CATEGORIES}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesList}
            keyExtractor={item => item.value}
            renderItem={({ item }) => {
              const isActive = selectedCategory === item.value;
              return (
                <TouchableOpacity
                  style={[
                    styles.categoryChip,
                    { borderColor: isActive ? theme.primary : (isDark ? theme.border : '#E5E5EA') },
                    isActive && { backgroundColor: theme.primary }
                  ]}
                  onPress={() => setSelectedCategory(item.value)}
                  activeOpacity={0.7}
                >
                  <Ionicons name={item.icon} size={14} color={isActive ? '#FFF' : theme.textSecondary} />
                  <Typography
                    variant="caption"
                    color={isActive ? '#FFF' : theme.textSecondary}
                    style={{ fontWeight: isActive ? '700' : '500', fontSize: 11 }}
                  >
                    {item.label}
                  </Typography>
                </TouchableOpacity>
              );
            }}
          />
        </View>

        {/* ── Results count ── */}
        <View style={styles.resultsBar}>
          <Typography variant="caption" color={theme.textSecondary} style={{ fontSize: 12 }}>
            {filteredRecipes.length} recette{filteredRecipes.length !== 1 ? 's' : ''}
          </Typography>
        </View>

        {/* ── Grid ── */}
        {loading && recipes.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Typography variant="caption" color={theme.textSecondary} style={{ marginTop: Spacing.md }}>
              Chargement des recettes…
            </Typography>
          </View>
        ) : (
          <FlatList
            data={filteredRecipes}
            renderItem={renderItem}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.grid}
            numColumns={NUM_COLUMNS}
            columnWrapperStyle={styles.gridRow}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Ionicons name="search-outline" size={48} color={theme.textLight} />
                <Typography variant="body" color={theme.textSecondary} align="center" style={{ marginTop: Spacing.md }}>
                  Aucune recette trouvée
                </Typography>
                <Typography variant="caption" color={theme.textLight} align="center" style={{ marginTop: 4 }}>
                  Essayez un autre filtre ou terme de recherche
                </Typography>
              </View>
            }
          />
        )}
      </View>
    </Modal>
  );
};

// ─────────────────────────────────────────────
//  STYLES
// ─────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingTop: Platform.OS === 'ios' ? 20 : 14,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Search
  searchWrap: {
    paddingHorizontal: CARD_PADDING,
    paddingTop: Spacing.sm,
    paddingBottom: 6,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 10,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    height: '100%',
    fontSize: 14,
  },

  // Tabs (segmented control style)
  tabsWrap: {
    paddingHorizontal: CARD_PADDING,
    paddingBottom: Spacing.sm,
  },
  tabsRow: {
    flexDirection: 'row',
    padding: 3,
    backgroundColor: 'rgba(120, 120, 128, 0.12)', // Subtle track
    borderRadius: 10,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 8,
  },
  tabActive: {
    backgroundColor: 'white', // Card-like active state
    ...Shadows.sm,
  },
  tabSeparator: {
    width: 1,
    height: '60%',
    backgroundColor: 'rgba(0,0,0,0.1)',
    alignSelf: 'center',
  },

  // Categories
  categoriesList: {
    paddingHorizontal: CARD_PADDING,
    gap: 8,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    gap: 5,
  },

  // Results bar
  resultsBar: {
    paddingHorizontal: CARD_PADDING,
    paddingVertical: 8,
  },

  // Grid
  grid: {
    paddingHorizontal: CARD_PADDING,
    paddingBottom: 60,
  },
  gridRow: {
    gap: CARD_GAP,
    marginBottom: CARD_GAP,
  },

  // Card
  card: {
    borderRadius: 14,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  cardImageWrap: {
    width: '100%',
    aspectRatio: 0.85, // Slightly taller than square
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  cardImagePlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '55%',
  },
  cardTitleWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 8,
    paddingTop: 14,
  },
  difficultyBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },

  // Card bottom row
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // States
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    paddingVertical: 60,
    alignItems: 'center',
  },
});

export default RecipeSelectorModal;
