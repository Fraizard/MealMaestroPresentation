/**
 * RecipeDetailScreen - Détail d'une recette
 *
 * @updated 2026-02-08 - Phase 4: Typography, SemanticSpacing, theme tokens, borderRadius 24
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    View, StyleSheet, ScrollView,
    TouchableOpacity, ActivityIndicator, Switch, Platform, Linking, Alert,
    Modal, TextInput, FlatList
} from 'react-native';
import { Image } from 'expo-image';
import { WebView } from 'react-native-webview';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useRoute, useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/MainNavigator';
import { Spacing, BorderRadius, Shadows, SemanticSpacing, LayoutConstraints, WebStyles } from '../constants/theme';
import { useBreakpoint } from '../hooks';
import { getMacroColor } from '../constants';
import { getAuthSource } from '../utils/images';
import { recipeService, friendsService } from '../services';
import type { Friend } from '../services/friends.service';
import { Recipe } from '../types';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts';
import { Typography, NutritionChart } from '../components';
import { logger } from '../utils/logger';
import { useAuthStore } from '../stores';
import { smartScale, getDisplayUnit } from '../utils/units';
import { formatMacros } from '../utils/nutrition';

// --- Video embed helpers ---
type VideoSource = 'youtube' | 'tiktok' | 'instagram' | 'other';

const getVideoInfo = (url: string): { embedUrl: string; source: VideoSource } | null => {
    // YouTube → landscape 16:9
    const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\s]+)/);
    if (ytMatch) return { embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?playsinline=1`, source: 'youtube' };
    // TikTok → portrait
    const ttMatch = url.match(/tiktok\.com\/@[^/]+\/video\/(\d+)/);
    if (ttMatch) return { embedUrl: `https://www.tiktok.com/embed/v2/${ttMatch[1]}`, source: 'tiktok' };
    // Instagram Reel → portrait
    const igMatch = url.match(/instagram\.com\/reel\/([^/]+)/);
    if (igMatch) return { embedUrl: `https://www.instagram.com/reel/${igMatch[1]}/embed`, source: 'instagram' };
    // Rejet des domaines non autorisés
    return null;
};

const RecipeDetailScreen = () => {
    const route = useRoute();
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const { recipeId } = route.params as { recipeId: string };
    const { theme } = useTheme();
    const { showSuccess, showError } = useToast();
    const { isDesktop, isTablet } = useBreakpoint();
    const user = useAuthStore(state => state.user);

    const [recipe, setRecipe] = useState<Recipe | null>(null);
    const [loading, setLoading] = useState(true);
    const [deleting, setDeleting] = useState(false);
    const [selectedServings, setSelectedServings] = useState<number>(4);

    // Send to friend modal
    const [sendModalVisible, setSendModalVisible] = useState(false);
    const [friends, setFriends] = useState<Friend[]>([]);
    const [loadingFriends, setLoadingFriends] = useState(false);
    const [sendMessage, setSendMessage] = useState('');
    const [sendingToId, setSendingToId] = useState<string | null>(null);

    const ratio = recipe ? selectedServings / recipe.servings : 1;

    const scaledIngredients = useMemo(() => {
        if (!recipe?.ingredients) return [];
        return recipe.ingredients.map((ing: any) => {
            const result = smartScale(ing.quantity, ing.unit, ratio);
            const displayUnit = getDisplayUnit(ing.quantity * ratio, ing.unit);
            return {
                ...ing,
                scaledValue: result.value,
                wasRounded: result.wasRounded,
                displayUnit,
            };
        });
    }, [recipe?.ingredients, ratio]);

    useFocusEffect(
        React.useCallback(() => {
            loadRecipe();
        }, [recipeId])
    );

    const loadRecipe = async () => {
        try {
            setLoading(true);
            const response = await recipeService.getById(recipeId);
            setRecipe(response.data);
            setSelectedServings(response.data.servings);
        } catch (error) {
            logger.info('Error loading recipe:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleFavoriteToggle = async () => {
        if (!recipe) return;
        const newFav = !recipe.is_favorite;
        const countDelta = newFav ? 1 : -1;
        try {
            if (recipe.is_favorite) {
                await recipeService.removeFromFavorites(recipe.id);
            } else {
                await recipeService.addToFavorites(recipe.id);
            }
            setRecipe({
                ...recipe,
                is_favorite: newFav,
                favorites_count: Math.max(0, (recipe.favorites_count || 0) + countDelta)
            });
        } catch (error) {
            logger.info('Error toggling favorite:', error);
        }
    };

    const handlePublicToggle = async () => {
        if (!recipe) return;
        try {
            await recipeService.update(recipe.id, { is_public: !recipe.is_public });
            setRecipe({ ...recipe, is_public: !recipe.is_public });
        } catch (error) {
            logger.info('Error toggling public:', error);
        }
    };

    const handleDelete = async () => {
        if (!recipe) return;

        const doDelete = async () => {
            try {
                setDeleting(true);
                await recipeService.delete(recipe.id);
                if (Platform.OS === 'web') {
                    window.alert('Recette supprimée !');
                }
                navigation.goBack();
            } catch (error: any) {
                logger.error('Error deleting recipe:', error);
                if (Platform.OS === 'web') {
                    window.alert('Erreur: ' + (error.response?.data?.error?.message || 'Impossible de supprimer'));
                } else {
                    logger.error('Error deleting recipe (mobile):', error);
                }
            } finally {
                setDeleting(false);
            }
        };

        if (Platform.OS === 'web') {
            if (window.confirm(`Supprimer la recette "${recipe.title}" ?`)) {
                doDelete();
            }
        } else {
            Alert.alert(
                'Supprimer',
                `Supprimer la recette "${recipe.title}" ?`,
                [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Supprimer', style: 'destructive', onPress: doDelete }
                ]
            );
        }
    };

    const openSendModal = useCallback(async () => {
        setSendModalVisible(true);
        setSendMessage('');
        try {
            setLoadingFriends(true);
            const data = await friendsService.getFriends();
            setFriends(data);
        } catch (error) {
            logger.error('Error loading friends:', error);
        } finally {
            setLoadingFriends(false);
        }
    }, []);

    const handleSendToFriend = async (friend: Friend) => {
        if (!recipe) return;
        try {
            setSendingToId(friend.id);
            await friendsService.sendRecipe(recipe.id, friend.id, sendMessage || undefined);
            showSuccess(`Recette envoyée à ${friend.name} !`);
            setSendModalVisible(false);
        } catch (error: any) {
            showError(error?.response?.data?.message || 'Erreur lors de l\'envoi');
        } finally {
            setSendingToId(null);
        }
    };

    const safeParseNutrition = (data: any) => {
        if (!data) return null;
        if (typeof data === 'string') {
            try {
                return JSON.parse(data);
            } catch (e) {
                logger.error('Failed to parse nutrition JSON:', e);
                return null;
            }
        }
        return data;
    };

    const nutrition = recipe ? safeParseNutrition(recipe.nutrition_per_serving) : null;

    if (loading) {
        return (
            <View style={[styles.loadingContainer, { backgroundColor: theme.background }]}>
                <ActivityIndicator size="large" color={theme.primary} />
            </View>
        );
    }

    if (!recipe) {
        return (
            <View style={[styles.errorContainer, { backgroundColor: theme.background }]}>
                <Ionicons name="alert-circle-outline" size={64} color={theme.error} />
                <Typography variant="subheading" color={theme.error} style={{ marginTop: Spacing.md }}>
                    Recette introuvable
                </Typography>
            </View>
        );
    }

    const isOwner = recipe.author_id === user?.id;
    const totalTime = recipe.prep_time_min + recipe.cook_time_min;

    const videoInfo = recipe.video_url ? getVideoInfo(recipe.video_url) : null;
    const isPortraitVideo = videoInfo?.source === 'tiktok' || videoInfo?.source === 'instagram';

    return (
        <View style={[styles.container, { backgroundColor: theme.background }]}>
            <ScrollView
                style={{ flex: 1 }}
                showsVerticalScrollIndicator={false}
            >
                {/* Header Image */}
                <View style={[styles.imageContainer, (isTablet || isDesktop) && { height: 400 }]}>
                    {recipe.image_url ? (
                        <Image
                            source={getAuthSource(recipe.image_url)!}
                            style={styles.image}
                            contentFit="cover"
                            placeholder={{ blurhash: 'LKO2?U%2Tw=w]~RBVZRi};RPxuwH' }}
                            transition={200}
                            accessible={true}
                            accessibilityLabel={`Photo de ${recipe.title}`}
                        />
                    ) : (
                        <View style={[styles.imagePlaceholder, { backgroundColor: theme.surface }]} importantForAccessibility="no" accessible={false}>
                            <Ionicons name="restaurant" size={80} color={theme.textLight} />
                        </View>
                    )}

                    {/* Bouton retour glass */}
                    <TouchableOpacity
                        style={[styles.backButton, { backgroundColor: theme.glass, ...Shadows.sm }, WebStyles.cursorPointer]}
                        onPress={() => navigation.goBack()}
                        accessibilityLabel="Retour"
                        accessibilityRole="button"
                    >
                        <Ionicons name="arrow-back" size={24} color={theme.text} />
                    </TouchableOpacity>

                    {/* Boutons d'action */}
                    <View style={styles.actionButtons}>
                        {isOwner && (
                            <TouchableOpacity
                                style={[styles.actionButton, { backgroundColor: theme.glass, ...Shadows.sm }]}
                                onPress={() => navigation.navigate('CreateRecipe', { recipeId: recipe.id })}
                                accessibilityLabel="Modifier la recette"
                                accessibilityRole="button"
                            >
                                <Ionicons name="pencil-outline" size={24} color={theme.text} />
                            </TouchableOpacity>
                        )}
                        <TouchableOpacity
                            style={[styles.actionButton, { backgroundColor: theme.glass, ...Shadows.sm }]}
                            onPress={handleFavoriteToggle}
                            accessibilityLabel={recipe.is_favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                            accessibilityRole="button"
                        >
                            <Ionicons
                                name={recipe.is_favorite ? 'heart' : 'heart-outline'}
                                size={24}
                                color={recipe.is_favorite ? theme.error : theme.text}
                            />
                        </TouchableOpacity>
                        {isOwner && (
                            <TouchableOpacity
                                style={[styles.actionButton, { backgroundColor: theme.glass, ...Shadows.sm }]}
                                onPress={openSendModal}
                                accessibilityLabel="Envoyer la recette à un ami"
                                accessibilityRole="button"
                            >
                                <Ionicons name="paper-plane-outline" size={24} color={theme.text} />
                            </TouchableOpacity>
                        )}
                        {isOwner && (
                            <TouchableOpacity
                                style={[styles.actionButton, { backgroundColor: theme.glass, ...Shadows.sm }]}
                                onPress={handleDelete}
                                disabled={deleting}
                                accessibilityLabel="Supprimer la recette"
                                accessibilityRole="button"
                            >
                                {deleting ? (
                                    <ActivityIndicator size="small" color={theme.error} />
                                ) : (
                                    <Ionicons name="trash-outline" size={24} color={theme.error} />
                                )}
                            </TouchableOpacity>
                        )}
                    </View>
                </View>

                {/* Contenu */}
                <View style={[styles.content, { backgroundColor: theme.background }]}>
                    {/* Titre et catégorie */}
                    <View style={styles.header}>
                        <View style={[styles.categoryBadge, { backgroundColor: theme.primary + '20' }]}>
                            <Typography variant="bodySmall" color={theme.primary} style={{ fontWeight: '600', textTransform: 'capitalize' }}>
                                {recipe.category}
                            </Typography>
                        </View>
                        <Typography variant="title" style={{ marginBottom: Spacing.sm }}>
                            {recipe.title}
                        </Typography>
                        {/* Auteur */}
                        {recipe.author && (
                            <View style={styles.authorSection}>
                                {recipe.author.avatar_url ? (
                                    <Image
                                        source={getAuthSource(recipe.author.avatar_url)!}
                                        style={styles.authorAvatar}
                                        contentFit="cover"
                                    />
                                ) : (
                                    <View style={[styles.authorAvatarPlaceholder, { backgroundColor: theme.primary + '20' }]}>
                                        <Ionicons name="person" size={20} color={theme.primary} />
                                    </View>
                                )}
                                <View>
                                    <Typography variant="body" style={{ fontWeight: '500' }}>
                                        {recipe.author.name}
                                    </Typography>
                                </View>
                            </View>
                        )}
                        {/* Source : nom de l'auteur original figé au moment de la copie */}
                        {recipe.source_name && (
                            <View style={[styles.sourceBadge, { backgroundColor: theme.primary + '12' }]}>
                                <Ionicons name="git-branch-outline" size={13} color={theme.primary} />
                                <Typography variant="caption" color={theme.primary} style={{ marginLeft: 4 }}>
                                    Copié de {recipe.source_name}
                                </Typography>
                            </View>
                        )}
                        {recipe.description && (
                            <Typography variant="body" color={theme.textSecondary} style={{ lineHeight: 24 }}>
                                {recipe.description}
                            </Typography>
                        )}
                    </View>

                    {/* Pills info */}
                    <View style={styles.infoCards}>
                        {[
                            { icon: 'time-outline' as const, value: `${totalTime} min`, label: 'Temps total' },
                            {
                                icon: 'fitness-outline' as const,
                                value: recipe.difficulty === 'easy' ? 'Facile' : recipe.difficulty === 'medium' ? 'Moyen' : 'Difficile',
                                label: 'Difficulté'
                            },
                            { icon: 'heart' as const, value: `${recipe.favorites_count || 0}`, label: 'Favoris' },
                        ].map((info) => (
                            <View key={info.label} style={[styles.infoCard, { backgroundColor: theme.surface, ...Shadows.xs }]}>
                                <Ionicons name={info.icon} size={24} color={theme.primary} />
                                <Typography variant="body" style={{ fontWeight: '600', marginTop: Spacing.xs }}>
                                    {info.value}
                                </Typography>
                                <Typography variant="caption" color={theme.textSecondary} style={{ marginTop: 2 }}>
                                    {info.label}
                                </Typography>
                            </View>
                        ))}
                    </View>

                    {/* Portions stepper */}
                    <View style={[styles.servingsStepper, { backgroundColor: theme.surface, ...Shadows.xs }]}>
                        <Ionicons name="people-outline" size={24} color={theme.primary} />
                        <TouchableOpacity
                            onPress={() => setSelectedServings(Math.max(1, selectedServings - 1))}
                            style={[styles.stepperButton, { backgroundColor: theme.background }]}
                            accessibilityLabel="Réduire les portions"
                            disabled={selectedServings <= 1}
                        >
                            <Ionicons name="remove-circle-outline" size={28} color={selectedServings <= 1 ? theme.textLight : theme.primary} />
                        </TouchableOpacity>
                        <Typography variant="subheading" style={{ minWidth: 30, textAlign: 'center' }}>
                            {selectedServings}
                        </Typography>
                        <TouchableOpacity
                            onPress={() => setSelectedServings(selectedServings + 1)}
                            style={[styles.stepperButton, { backgroundColor: theme.background }]}
                            accessibilityLabel="Augmenter les portions"
                        >
                            <Ionicons name="add-circle-outline" size={28} color={theme.primary} />
                        </TouchableOpacity>
                        <Typography variant="body" color={theme.textSecondary}>
                            Portions
                        </Typography>
                    </View>

                    {/* Indicateur quantités ajustées */}
                    {ratio !== 1 && (
                        <Animated.View entering={FadeIn.duration(300)} style={styles.adjustedBanner}>
                            <Ionicons name="resize-outline" size={16} color={theme.info} />
                            <Typography variant="caption" color={theme.info}>
                                Quantités ajustées pour {selectedServings} portion{selectedServings > 1 ? 's' : ''} (×{Math.round(ratio * 100) / 100})
                            </Typography>
                        </Animated.View>
                    )}

                    {/* Toggle public/privé — seulement pour le propriétaire */}
                    {isOwner && (
                        <View style={[styles.publicToggle, { backgroundColor: theme.surface, ...Shadows.xs }]}>
                            <View style={styles.publicToggleInfo}>
                                <Ionicons name="globe-outline" size={22} color={theme.primary} />
                                <View style={styles.publicToggleText}>
                                    <Typography variant="body" style={{ fontWeight: '500' }}>
                                        Recette publique
                                    </Typography>
                                    <Typography variant="caption" color={theme.textSecondary} style={{ marginTop: 2 }}>
                                        {recipe.is_public ? 'Visible par tous' : 'Visible que par vous'}
                                    </Typography>
                                </View>
                            </View>
                            <Switch
                                value={recipe.is_public || false}
                                onValueChange={handlePublicToggle}
                                trackColor={{ false: theme.border, true: theme.primary + '50' }}
                                thumbColor={recipe.is_public ? theme.primary : theme.textLight}
                            />
                        </View>
                    )}

                    {/* Ingrédients + Vidéo (side by side on tablet/desktop) */}
                    <View style={[
                        styles.section,
                        videoInfo && (isTablet || isDesktop) && styles.ingredientsVideoRow,
                    ]}>
                        {/* Ingrédients */}
                        <View style={videoInfo && (isTablet || isDesktop) ? styles.ingredientsColumn : undefined}>
                            <Typography variant="heading" style={{ marginBottom: Spacing.md }}>
                                🥕 Ingrédients
                            </Typography>
                            {scaledIngredients.length > 0 ? (
                                scaledIngredients.map((ing: any, index: number) => (
                                    <View key={index} style={[styles.ingredientItem, { borderBottomColor: theme.border }]}>
                                        <View style={[styles.ingredientBullet, { backgroundColor: theme.primary }]} />
                                        <View style={{ flex: 1 }}>
                                            <Typography variant="body">
                                                {ing.scaledValue} {ing.displayUnit} {ing.ingredient?.name || ing.name}
                                                {ing.is_optional && ' (optionnel)'}
                                            </Typography>
                                            {formatMacros(ing.ingredient?.nutrition_per_100g) && (
                                                <Typography variant="caption" color={theme.textSecondary}>
                                                    {formatMacros(ing.ingredient?.nutrition_per_100g)}
                                                </Typography>
                                            )}
                                        </View>
                                        {ing.wasRounded && (
                                            <Typography variant="caption" color={theme.warning} style={{ marginLeft: Spacing.xs }}>
                                                (arrondi ↑)
                                            </Typography>
                                        )}
                                    </View>
                                ))
                            ) : (
                                <Typography variant="body" color={theme.textSecondary} style={{ fontStyle: 'italic' }}>
                                    Aucun ingrédient
                                </Typography>
                            )}
                        </View>

                        {/* Video — right column on wide screens, below on mobile */}
                        {videoInfo && (
                            <Animated.View
                                entering={FadeIn.duration(400)}
                                style={(isTablet || isDesktop) ? styles.videoColumn : { marginTop: SemanticSpacing.SectionGap }}
                            >
                                <View style={styles.videoSectionHeader}>
                                    <View style={[styles.videoIconBadge, { backgroundColor: theme.primary + '15' }]}>
                                        <Ionicons name="videocam" size={20} color={theme.primary} />
                                    </View>
                                    <Typography variant="heading" style={{ flex: 1 }}>
                                        Vidéo
                                    </Typography>
                                    <TouchableOpacity
                                        onPress={() => Linking.openURL(recipe.video_url!)}
                                        style={[styles.videoExternalBtn, { backgroundColor: theme.surface }, WebStyles.cursorPointer]}
                                        accessibilityLabel="Ouvrir dans le navigateur"
                                    >
                                        <Ionicons name="open-outline" size={16} color={theme.textSecondary} />
                                        <Typography variant="caption" color={theme.textSecondary}>
                                            Ouvrir
                                        </Typography>
                                    </TouchableOpacity>
                                </View>
                                <View style={[
                                    styles.videoContainer,
                                    { backgroundColor: theme.surface, ...Shadows.sm },
                                    isPortraitVideo && !(isTablet || isDesktop) && styles.videoContainerPortrait,
                                    isPortraitVideo && (isTablet || isDesktop) && { aspectRatio: 9 / 16 },
                                ]}>
                                    {Platform.OS === 'web' ? (
                                        <iframe
                                            src={videoInfo.embedUrl}
                                            style={{ width: '100%', height: '100%', border: 'none', borderRadius: 16 } as any}
                                            allowFullScreen
                                            sandbox="allow-scripts allow-same-origin allow-presentation"
                                        />
                                    ) : (
                                        <WebView
                                            source={{ uri: videoInfo.embedUrl }}
                                            style={{ flex: 1, borderRadius: 16 }}
                                            allowsInlineMediaPlayback
                                            mediaPlaybackRequiresUserAction={false}
                                            allowsFullscreenVideo
                                        />
                                    )}
                                </View>
                            </Animated.View>
                        )}
                    </View>

                    {/* Étapes */}
                    <View style={styles.section}>
                        <Typography variant="heading" style={{ marginBottom: Spacing.md }}>
                            👨‍🍳 Préparation
                        </Typography>
                        {recipe.steps && recipe.steps.length > 0 ? (
                            recipe.steps
                                .sort((a, b) => a.step_number - b.step_number)
                                .map((step, index) => (
                                    <View key={index} style={styles.stepItem}>
                                        <View style={[styles.stepNumber, { backgroundColor: theme.primary }]}>
                                            <Typography variant="body" color={theme.onPrimary} style={{ fontWeight: '700' }}>
                                                {step.step_number}
                                            </Typography>
                                        </View>
                                        <View style={styles.stepContent}>
                                            <Typography variant="body" style={{ lineHeight: 24 }}>
                                                {step.instruction}
                                            </Typography>
                                            {step.duration_min && (
                                                <Typography variant="bodySmall" color={theme.textSecondary} style={{ marginTop: Spacing.xs }}>
                                                    ⏱️ {step.duration_min} min
                                                </Typography>
                                            )}
                                        </View>
                                    </View>
                                ))
                        ) : (
                            <Typography variant="body" color={theme.textSecondary} style={{ fontStyle: 'italic' }}>
                                Aucune étape
                            </Typography>
                        )}
                    </View>

                    {/* Nutrition */}
                    {nutrition && (
                        <View style={styles.section}>
                            <Typography variant="heading" style={{ marginBottom: Spacing.md }}>
                                📊 Nutrition (pour {selectedServings} portion{selectedServings > 1 ? 's' : ''})
                            </Typography>

                            <NutritionChart
                                calories={nutrition.calories || 0}
                                protein={nutrition.protein_g || 0}
                                carbs={nutrition.carbs_g || 0}
                                fat={nutrition.fat_g || 0}
                                fiber={nutrition.fiber_g || 0}
                                servings={selectedServings}
                            />

                            <View style={styles.nutritionGrid}>
                                {[
                                    { value: (nutrition.calories || 0) * selectedServings, label: 'kcal', suffix: '', color: theme.primary },
                                    { value: (nutrition.protein_g || 0) * selectedServings, label: 'Protéines', suffix: 'g', color: getMacroColor(theme, 'protein_g') },
                                    { value: (nutrition.carbs_g || 0) * selectedServings, label: 'Glucides', suffix: 'g', color: getMacroColor(theme, 'carbs_g') },
                                    { value: (nutrition.fat_g || 0) * selectedServings, label: 'Lipides', suffix: 'g', color: getMacroColor(theme, 'fat_g') },
                                    { value: (nutrition.fiber_g || 0) * selectedServings, label: 'Fibres', suffix: 'g', color: getMacroColor(theme, 'fiber_g') },
                                ].map((item) => (
                                    <View key={item.label} style={[styles.nutritionItem, { backgroundColor: theme.surface, ...Shadows.xs }]}>
                                        <Typography variant="subheading" color={item.color}>
                                            {Math.round(item.value)}{item.suffix}
                                        </Typography>
                                        <Typography variant="caption" color={item.color} style={{ marginTop: 2 }}>
                                            {item.label}
                                        </Typography>
                                    </View>
                                ))}
                            </View>
                            <Typography variant="caption" color={theme.textSecondary} style={{ marginTop: Spacing.sm, textAlign: 'center' }}>
                                Total pour {selectedServings} portion{selectedServings > 1 ? 's' : ''} : {Math.round((nutrition.calories || 0) * selectedServings)} kcal
                            </Typography>
                        </View>
                    )}

                    <View style={{ height: 80 }} />
                </View>
            </ScrollView>

            {/* Modal envoi recette à un ami */}
            <Modal
                visible={sendModalVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setSendModalVisible(false)}
            >
                <View style={sendModalStyles.overlay}>
                    <View style={[sendModalStyles.sheet, { backgroundColor: theme.surface }]}>
                        <View style={sendModalStyles.handle} />
                        <Typography variant="heading" style={{ marginBottom: Spacing.md }}>
                            Envoyer à un ami
                        </Typography>

                        <TextInput
                            style={[sendModalStyles.messageInput, { borderColor: theme.border, color: theme.text, backgroundColor: theme.background }]}
                            placeholder="Message optionnel..."
                            placeholderTextColor={theme.textMuted}
                            value={sendMessage}
                            onChangeText={setSendMessage}
                            maxLength={500}
                        />

                        {loadingFriends ? (
                            <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: Spacing.xl }} />
                        ) : friends.length === 0 ? (
                            <View style={{ alignItems: 'center', paddingVertical: Spacing.xl }}>
                                <Ionicons name="people-outline" size={48} color={theme.textLight} />
                                <Typography variant="body" color={theme.textSecondary} align="center" style={{ marginTop: Spacing.md }}>
                                    Aucun ami pour l'instant.{'\n'}Ajoutez des amis depuis votre profil !
                                </Typography>
                            </View>
                        ) : (
                            <FlatList
                                data={friends}
                                keyExtractor={item => item.id}
                                style={{ maxHeight: 300 }}
                                renderItem={({ item }) => (
                                    <TouchableOpacity
                                        style={[sendModalStyles.friendItem, { borderBottomColor: theme.border }]}
                                        onPress={() => handleSendToFriend(item)}
                                        disabled={sendingToId === item.id}
                                    >
                                        {item.avatar_url
                                            ? <Image
                                                source={getAuthSource(item.avatar_url)}
                                                style={sendModalStyles.friendAvatar}
                                                contentFit="cover"
                                                transition={200}
                                            />
                                            : <View style={[sendModalStyles.friendAvatar, { backgroundColor: theme.primary + '30' }]}>
                                                <Typography variant="subheading" color={theme.primary}>
                                                    {item.name.charAt(0).toUpperCase()}
                                                </Typography>
                                            </View>
                                        }
                                        <View style={{ flex: 1 }}>
                                            <Typography variant="body" color={theme.text} style={{ fontWeight: '600' }}>{item.name}</Typography>
                                            <Typography variant="caption" color={theme.textSecondary}>{item.email}</Typography>
                                        </View>
                                        {sendingToId === item.id
                                            ? <ActivityIndicator size="small" color={theme.primary} />
                                            : <Ionicons name="paper-plane-outline" size={20} color={theme.primary} />
                                        }
                                    </TouchableOpacity>
                                )}
                            />
                        )}

                        <TouchableOpacity
                            style={[sendModalStyles.cancelBtn, { borderColor: theme.border }]}
                            onPress={() => setSendModalVisible(false)}
                        >
                            <Typography variant="body" color={theme.textSecondary}>Annuler</Typography>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    errorContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    imageContainer: {
        height: 300,
        position: 'relative',
    },
    image: {
        width: '100%',
        height: '100%',
    },
    imagePlaceholder: {
        width: '100%',
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
    },
    backButton: {
        position: 'absolute',
        top: 50,
        left: SemanticSpacing.ScreenPadding,
        padding: Spacing.sm,
        borderRadius: BorderRadius.full,
    },
    actionButtons: {
        position: 'absolute',
        top: 50,
        right: SemanticSpacing.ScreenPadding,
        flexDirection: 'row',
        gap: Spacing.sm,
    },
    actionButton: {
        padding: Spacing.sm,
        borderRadius: BorderRadius.full,
    },
    content: {
        padding: SemanticSpacing.ScreenPadding,
        marginTop: -BorderRadius.xl,
        borderTopLeftRadius: BorderRadius.xl,
        borderTopRightRadius: BorderRadius.xl,
    },
    header: {
        marginBottom: Spacing.lg,
    },
    authorSection: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        marginBottom: Spacing.sm,
    },
    authorAvatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
    },
    authorAvatarPlaceholder: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    sourceBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        paddingHorizontal: Spacing.sm,
        paddingVertical: 4,
        borderRadius: BorderRadius.sm,
        marginBottom: Spacing.sm,
    },
    categoryBadge: {
        alignSelf: 'flex-start',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.xs,
        borderRadius: BorderRadius.full,
        marginBottom: Spacing.sm,
    },
    infoCards: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: Spacing.xl,
        gap: Spacing.sm,
    },
    infoCard: {
        flex: 1,
        borderRadius: BorderRadius.xl,
        padding: Spacing.md,
        alignItems: 'center',
    },
    publicToggle: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: Spacing.md,
        borderRadius: BorderRadius.xl,
        marginBottom: SemanticSpacing.SectionGap,
    },
    publicToggleInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        gap: Spacing.md,
    },
    publicToggleText: {
        flex: 1,
    },
    section: {
        marginBottom: SemanticSpacing.SectionGap,
    },
    ingredientItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.sm,
        borderBottomWidth: 1,
    },
    ingredientBullet: {
        width: 8,
        height: 8,
        borderRadius: 4,
        marginRight: Spacing.md,
    },
    stepItem: {
        flexDirection: 'row',
        marginBottom: Spacing.md,
    },
    stepNumber: {
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: Spacing.md,
    },
    stepContent: {
        flex: 1,
    },
    nutritionGrid: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: Spacing.sm,
    },
    nutritionItem: {
        flex: 1,
        borderRadius: BorderRadius.xl,
        padding: Spacing.md,
        alignItems: 'center',
    },
    servingsStepper: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.sm,
        padding: Spacing.md,
        borderRadius: BorderRadius.xl,
        marginBottom: Spacing.xl,
    },
    stepperButton: {
        borderRadius: BorderRadius.full,
        padding: 2,
    },
    adjustedBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs,
        marginBottom: Spacing.md,
        paddingHorizontal: Spacing.md,
    },
    ingredientsVideoRow: {
        flexDirection: 'row',
        gap: SemanticSpacing.SectionGap,
        alignItems: 'flex-start',
    },
    ingredientsColumn: {
        flex: 1,
    },
    videoColumn: {
        width: 340,
        flexShrink: 0,
    },
    videoSectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        marginBottom: Spacing.md,
    },
    videoIconBadge: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
    },
    videoExternalBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: Spacing.sm,
        paddingVertical: Spacing.xs,
        borderRadius: BorderRadius.full,
    },
    videoContainer: {
        aspectRatio: 16 / 9,
        borderRadius: BorderRadius.xl,
        overflow: 'hidden',
    },
    videoContainerPortrait: {
        aspectRatio: 9 / 16,
        maxWidth: 340,
        width: '100%' as any,
    },
});

const sendModalStyles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    sheet: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: Spacing.xl,
        paddingBottom: Spacing.xxl,
        maxHeight: '80%',
    },
    handle: {
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: '#DDD',
        alignSelf: 'center',
        marginBottom: Spacing.lg,
    },
    messageInput: {
        borderWidth: 1,
        borderRadius: BorderRadius.lg,
        padding: Spacing.md,
        marginBottom: Spacing.lg,
        fontSize: 15,
    },
    friendItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.md,
        borderBottomWidth: 1,
        gap: Spacing.md,
    },
    friendAvatar: {
        width: 42,
        height: 42,
        borderRadius: 21,
        justifyContent: 'center',
        alignItems: 'center',
    },
    cancelBtn: {
        marginTop: Spacing.lg,
        paddingVertical: Spacing.md,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        alignItems: 'center',
    },
});

export default RecipeDetailScreen;
