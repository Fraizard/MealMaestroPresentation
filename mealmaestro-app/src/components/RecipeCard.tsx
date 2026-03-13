import React from 'react';
import { View, Text, StyleSheet, Pressable, TouchableOpacity, ViewStyle, Alert, Platform } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, FontSize, BorderRadius, WebStyles } from '../constants';
import { useTheme } from '../contexts/ThemeContext';
import { Recipe } from '../types';
import { getAuthSource } from '../utils/images';

interface RecipeCardProps {
    recipe: Recipe;
    onPress: () => void;
    onFavoritePress?: () => void;
    onEditPress?: () => void;
    onDeletePress?: () => void;
    style?: ViewStyle;
    compact?: boolean;
}

const RecipeCard: React.FC<RecipeCardProps> = ({
    recipe,
    onPress,
    onFavoritePress,
    onEditPress,
    onDeletePress,
    style,
    compact = false
}) => {
    const { theme } = useTheme();
    const totalTime = recipe.prep_time_min + recipe.cook_time_min;

    // Helper URL
    const imageSource = getAuthSource(recipe.image_url);

    const getDifficultyLabel = (difficulty: string) => {
        switch (difficulty) {
            case 'easy': return { label: 'Facile', color: theme.success };
            case 'medium': return { label: 'Moyen', color: theme.warning };
            case 'hard': return { label: 'Difficile', color: theme.error };
            default: return { label: difficulty, color: theme.textSecondary };
        }
    };

    const difficulty = getDifficultyLabel(recipe.difficulty);

    const handleDeletePress = () => {
        if (!onDeletePress) return;

        const doDelete = () => onDeletePress();

        if (Platform.OS === 'web') {
            if (window.confirm(`Supprimer la recette "${recipe.title}" ?`)) {
                doDelete();
            }
        } else {
            Alert.alert(
                'Supprimer la recette',
                `Êtes-vous sûr de vouloir supprimer "${recipe.title}" ?`,
                [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Supprimer', style: 'destructive', onPress: doDelete }
                ]
            );
        }
    };

    return (
        <Pressable
            style={({ hovered }: any) => [
                styles.card,
                { backgroundColor: theme.surface, shadowColor: theme.text },
                compact && styles.cardCompact,
                WebStyles.cursorPointer,
                Platform.OS === 'web' && hovered && { transform: [{ scale: 1.02 }] },
                style
            ]}
            onPress={onPress}
            accessibilityLabel={`Recette ${recipe.title}, ${difficulty.label}, ${totalTime} minutes`}
        >
            {/* Image */}
            <View style={[styles.imageContainer, compact && styles.imageContainerCompact]}>
                {imageSource ? (
                    <Image
                        source={imageSource}
                        style={styles.image}
                        contentFit="cover"
                        placeholder={{ blurhash: 'LKO2?U%2Tw=w]~RBVZRi};RPxuwH' }}
                        transition={200}
                        accessible={true}
                        accessibilityLabel={`Photo de ${recipe.title}`}
                    />
                ) : (
                    <View
                        style={[styles.imagePlaceholder, { backgroundColor: theme.background }]}
                        aria-hidden={true}
                        accessibilityElementsHidden={true}
                    >
                        <Ionicons name="restaurant" size={compact ? 28 : 40} color={theme.textLight} />
                    </View>
                )}

                {/* Badge catégorie */}
                <View style={[styles.categoryBadge, { backgroundColor: theme.primary }, compact && styles.categoryBadgeCompact]}>
                    <Text style={[styles.categoryText, { color: theme.onPrimary }, compact && styles.categoryTextCompact]}>
                        {recipe.category}
                    </Text>
                </View>

                {/* Boutons d'action en haut à droite */}
                <View style={[styles.actionButtons, compact && styles.actionButtonsCompact]}>
                    {/* Bouton favori */}
                    {onFavoritePress && (
                        <Pressable
                            style={[
                                styles.actionButton,
                                { backgroundColor: theme.overlay },
                                compact && styles.actionButtonCompact,
                                WebStyles.cursorPointer,
                            ]}
                            onPress={(e) => { e.stopPropagation(); onFavoritePress(); }}
                            accessibilityLabel={recipe.is_favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                            accessibilityRole="button"
                        >
                            <Ionicons
                                name={recipe.is_favorite ? 'heart' : 'heart-outline'}
                                size={compact ? 16 : 20}
                                color={recipe.is_favorite ? '#FF4757' : theme.onPrimary}
                            />
                        </Pressable>
                    )}

                    {/* Bouton modifier */}
                    {onEditPress && (
                        <Pressable
                            style={[styles.actionButton, { backgroundColor: theme.overlay }, compact && styles.actionButtonCompact, WebStyles.cursorPointer]}
                            onPress={(e) => { e.stopPropagation(); onEditPress(); }}
                            accessibilityLabel="Modifier la recette"
                            accessibilityRole="button"
                        >
                            <Ionicons
                                name="create-outline"
                                size={compact ? 16 : 20}
                                color={theme.onPrimary}
                            />
                        </Pressable>
                    )}

                    {/* Bouton supprimer */}
                    {onDeletePress && (
                        <Pressable
                            style={[styles.actionButton, styles.deleteButton, compact && styles.actionButtonCompact, WebStyles.cursorPointer]}
                            onPress={(e) => { e.stopPropagation(); handleDeletePress(); }}
                            accessibilityLabel="Supprimer la recette"
                            accessibilityRole="button"
                        >
                            <Ionicons
                                name="trash-outline"
                                size={compact ? 16 : 20}
                                color={theme.onPrimary}
                            />
                        </Pressable>
                    )}
                </View>
            </View>

            {/* Contenu */}
            <View style={[styles.content, compact && styles.contentCompact]}>
                <Text style={[styles.title, { color: theme.text }, compact && styles.titleCompact]} numberOfLines={compact ? 1 : 2}>
                    {recipe.title}
                </Text>

                {/* Auteur */}
                {recipe.author && (
                    <View style={styles.authorRow}>
                        {!compact && recipe.author.avatar_url ? (
                            <Image
                                source={getAuthSource(recipe.author.avatar_url) || { uri: '' }}
                                style={styles.authorAvatar}
                                contentFit="cover"
                            />
                        ) : null}
                        <Text style={[styles.authorName, { color: theme.textSecondary }, compact && styles.authorNameCompact]} numberOfLines={1}>
                            {recipe.author.name}
                        </Text>
                    </View>
                )}

                {!compact && recipe.description && (
                    <Text style={[styles.description, { color: theme.textSecondary }]} numberOfLines={2}>
                        {recipe.description}
                    </Text>
                )}

                {/* Infos */}
                <View style={[styles.infoRow, compact && styles.infoRowCompact]}>
                    <View style={styles.infoItem} accessibilityLabel={`${totalTime} minutes`}>
                        <Ionicons name="time-outline" size={compact ? 12 : 16} color={theme.textSecondary} />
                        <Text style={[styles.infoText, { color: theme.textSecondary }, compact && styles.infoTextCompact]}>
                            {totalTime} min
                        </Text>
                    </View>

                    {!compact && (
                        <View style={styles.infoItem} accessibilityLabel={`${recipe.servings} personnes`}>
                            <Ionicons name="people-outline" size={16} color={theme.textSecondary} />
                            <Text style={[styles.infoText, { color: theme.textSecondary }]}>{recipe.servings} pers.</Text>
                        </View>
                    )}

                    <View style={styles.infoItem} accessibilityLabel={`${recipe.favorites_count || 0} favoris`}>
                        <Ionicons name="heart" size={compact ? 12 : 16} color="#FF4757" />
                        <Text style={[styles.infoText, { color: theme.textSecondary }, compact && styles.infoTextCompact]}>
                            {recipe.favorites_count || 0}
                        </Text>
                    </View>

                    <View style={[styles.difficultyBadge, { backgroundColor: difficulty.color + '20' }]}>
                        <Text style={[styles.difficultyText, compact && styles.difficultyTextCompact, { color: difficulty.color }]}>
                            {difficulty.label}
                        </Text>
                    </View>
                </View>
            </View>
        </Pressable>
    );
};

const styles = StyleSheet.create({
    card: {
        borderRadius: BorderRadius.lg,
        marginBottom: Spacing.md,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 4,
        overflow: 'hidden'
    },
    cardCompact: {
        marginBottom: Spacing.sm
    },
    imageContainer: {
        width: '100%',
        aspectRatio: 1,
        position: 'relative'
    },
    image: {
        width: '100%',
        height: '100%',
    },
    imagePlaceholder: {
        width: '100%',
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center'
    },
    categoryBadge: {
        position: 'absolute',
        top: Spacing.sm,
        left: Spacing.sm,
        paddingHorizontal: Spacing.sm,
        paddingVertical: Spacing.xs,
        borderRadius: BorderRadius.sm
    },
    categoryText: {
        fontSize: FontSize.xs,
        fontWeight: '600',
        textTransform: 'capitalize'
    },
    actionButtons: {
        position: 'absolute',
        top: Spacing.sm,
        right: Spacing.sm,
        flexDirection: 'row',
        gap: Spacing.xs
    },
    actionButtonsCompact: {
        gap: 4
    },
    actionButton: {
        padding: Spacing.sm,
        borderRadius: BorderRadius.full
    },
    actionButtonCompact: {
        padding: 6
    },
    deleteButton: {
        backgroundColor: 'rgba(255,71,87,0.7)'
    },
    content: {
        padding: Spacing.md
    },
    title: {
        fontSize: FontSize.lg,
        fontWeight: '600',
        marginBottom: Spacing.xs
    },
    description: {
        fontSize: FontSize.sm,
        marginBottom: Spacing.sm,
        lineHeight: 20
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.md
    },
    infoRowCompact: {
        gap: Spacing.sm
    },
    infoItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs
    },
    infoText: {
        fontSize: FontSize.sm,
    },
    infoTextCompact: {
        fontSize: FontSize.xs
    },
    difficultyBadge: {
        paddingHorizontal: Spacing.sm,
        paddingVertical: 2,
        borderRadius: BorderRadius.sm,
        marginLeft: 'auto'
    },
    difficultyText: {
        fontSize: FontSize.xs,
        fontWeight: '500'
    },
    difficultyTextCompact: {
        fontSize: 10
    },
    authorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs,
        marginBottom: Spacing.xs,
    },
    authorAvatar: {
        width: 20,
        height: 20,
        borderRadius: 10,
    },
    authorName: {
        fontSize: FontSize.xs,
        flex: 1,
    },
    authorNameCompact: {
        fontSize: 10,
    },
    // Compact styles for grid view
    imageContainerCompact: {
        aspectRatio: 1
    },
    categoryBadgeCompact: {
        paddingHorizontal: Spacing.xs,
        paddingVertical: 2
    },
    categoryTextCompact: {
        fontSize: 10
    },
    contentCompact: {
        padding: Spacing.sm
    },
    titleCompact: {
        fontSize: FontSize.sm,
        marginBottom: 4
    }
});

export default React.memo(RecipeCard, (prevProps, nextProps) => {
    // Custom comparison to prevent unnecessary re-renders
    return (
        prevProps.recipe.id === nextProps.recipe.id &&
        prevProps.recipe.title === nextProps.recipe.title &&
        prevProps.recipe.image_url === nextProps.recipe.image_url &&
        prevProps.recipe.is_favorite === nextProps.recipe.is_favorite &&
        prevProps.recipe.favorites_count === nextProps.recipe.favorites_count &&
        prevProps.recipe.author?.id === nextProps.recipe.author?.id &&
        prevProps.compact === nextProps.compact &&
        prevProps.onPress === nextProps.onPress
    );
});
