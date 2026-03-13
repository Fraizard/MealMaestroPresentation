/**
 * FriendsScreen — Hub social : amis, demandes et recettes reçues
 *
 * 3 onglets internes : Amis / Demandes (N) / Recettes reçues
 * Barre de recherche en mode "searchMode" pour trouver et ajouter des amis
 */

import React, { useState, useCallback } from 'react';
import {
    View, StyleSheet, FlatList, TextInput, TouchableOpacity,
    ActivityIndicator, ScrollView, Image, Platform
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';

import { Spacing, BorderRadius, Shadows, SemanticSpacing, WebStyles } from '../constants/theme';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts';
import { useFriendStore } from '../stores/friendStore';
import { friendsService } from '../services';
import type { Friend, FriendRequest, RecipeInvitation, UserSearchResult } from '../services/friends.service';
import { RootStackParamList } from '../navigation/MainNavigator';
import Typography from '../components/Typography';
import EmptyStateCard from '../components/EmptyStateCard';
import GradientHeader from '../components/GradientHeader';
import { getAuthSource } from '../utils/images';
import { logger } from '../utils/logger';

type FriendsScreenNav = NativeStackNavigationProp<RootStackParamList>;
type InternalTab = 'friends' | 'requests' | 'received';

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
const Avatar: React.FC<{ uri: string | null; name: string; size?: number; theme: any }> = ({ uri, name, size = 42, theme }) => {
    if (uri) {
        return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
    }
    return (
        <View style={{
            width: size, height: size, borderRadius: size / 2,
            backgroundColor: theme.primary + '30',
            justifyContent: 'center', alignItems: 'center'
        }}>
            <Typography variant="subheading" color={theme.primary}>
                {name.charAt(0).toUpperCase()}
            </Typography>
        </View>
    );
};

// ─────────────────────────────────────────────
// Composant principal
// ─────────────────────────────────────────────
const FriendsScreen = () => {
    const navigation = useNavigation<FriendsScreenNav>();
    const { theme } = useTheme();
    const { showSuccess, showError } = useToast();
    const { loadBadge } = useFriendStore();

    const [activeTab, setActiveTab] = useState<InternalTab>('friends');
    const [searchMode, setSearchMode] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searching, setSearching] = useState(false);
    const [searchResults, setSearchResults] = useState<UserSearchResult[]>([]);

    const [friends, setFriends] = useState<Friend[]>([]);
    const [requests, setRequests] = useState<FriendRequest[]>([]);
    const [receivedRecipes, setReceivedRecipes] = useState<RecipeInvitation[]>([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState<string | null>(null);

    // ── Chargement données ───────────────────
    const loadAll = useCallback(async () => {
        try {
            setLoading(true);
            const [friendsData, requestsData, recipesData] = await Promise.all([
                friendsService.getFriends(),
                friendsService.getRequests(),
                friendsService.getReceivedRecipes()
            ]);
            setFriends(friendsData);
            setRequests(requestsData);
            setReceivedRecipes(recipesData);
        } catch (error) {
            logger.error('[FriendsScreen] Error loading data:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            loadAll();
            loadBadge();
        }, [])
    );

    // ── Recherche ────────────────────────────
    const handleSearch = useCallback(async (q: string) => {
        setSearchQuery(q);
        if (q.trim().length < 2) {
            setSearchResults([]);
            return;
        }
        try {
            setSearching(true);
            const results = await friendsService.search(q.trim());
            setSearchResults(results);
        } catch (error) {
            logger.error('[FriendsScreen] Search error:', error);
        } finally {
            setSearching(false);
        }
    }, []);

    const toggleSearch = async () => {
        if (Platform.OS !== 'web') await Haptics.selectionAsync();
        setSearchMode(!searchMode);
        setSearchQuery('');
        setSearchResults([]);
    };

    // ── Actions amis ─────────────────────────
    const handleSendRequest = async (userId: string) => {
        try {
            setActionLoading(userId);
            await friendsService.sendRequest(userId);
            showSuccess('Demande envoyée !');
            // Mettre à jour le résultat localement
            setSearchResults(prev => prev.map(u =>
                u.id === userId
                    ? { ...u, friendship: { id: '', status: 'pending', isRequester: true } }
                    : u
            ));
        } catch (error: any) {
            showError(error?.response?.data?.message || 'Erreur lors de l\'envoi');
        } finally {
            setActionLoading(null);
        }
    };

    const handleAcceptRequest = async (friendshipId: string) => {
        try {
            setActionLoading(friendshipId);
            await friendsService.acceptRequest(friendshipId);
            showSuccess('Demande acceptée !');
            await loadAll();
            loadBadge();
        } catch (error) {
            showError('Erreur lors de l\'acceptation');
        } finally {
            setActionLoading(null);
        }
    };

    const handleRemoveFriend = async (friendshipId: string) => {
        try {
            setActionLoading(friendshipId);
            await friendsService.removeFriend(friendshipId);
            showSuccess('Supprimé');
            await loadAll();
            loadBadge();
        } catch (error) {
            showError('Erreur lors de la suppression');
        } finally {
            setActionLoading(null);
        }
    };

    // ── Actions recettes reçues ──────────────
    const handleCopyRecipe = async (invitation: RecipeInvitation) => {
        try {
            setActionLoading(invitation.id);
            // Le backend effectue la copie complète et retourne l'ID de la nouvelle recette
            const res = await friendsService.copyReceivedRecipe(invitation.id);
            showSuccess('Recette copiée dans vos recettes !');
            // Retirer de la liste
            setReceivedRecipes(prev => prev.filter(r => r.id !== invitation.id));
            loadBadge();
            // Naviguer vers la nouvelle copie
            if (res?.recipe_id) {
                navigation.navigate('RecipeDetail', { recipeId: res.recipe_id });
            }
        } catch (error: any) {
            showError(error?.response?.data?.message || 'Erreur lors de la copie');
        } finally {
            setActionLoading(null);
        }
    };

    const handleDeclineRecipe = async (invitationId: string) => {
        try {
            setActionLoading(invitationId);
            await friendsService.declineReceivedRecipe(invitationId);
            setReceivedRecipes(prev => prev.filter(r => r.id !== invitationId));
            loadBadge();
        } catch (error) {
            showError('Erreur');
        } finally {
            setActionLoading(null);
        }
    };

    // ── Render helpers ───────────────────────
    const renderFriendItem = ({ item, index }: { item: Friend; index: number }) => (
        <Animated.View entering={FadeInDown.delay(index * 50).duration(250)}>
            <View style={[styles.listItem, { backgroundColor: theme.surface, ...Shadows.sm }]}>
                <Avatar uri={item.avatar_url} name={item.name} theme={theme} />
                <View style={styles.itemInfo}>
                    <Typography variant="body" color={theme.text} style={{ fontWeight: '600' }}>
                        {item.name}
                    </Typography>
                    <Typography variant="caption" color={theme.textSecondary}>{item.email}</Typography>
                </View>
                <TouchableOpacity
                    style={[styles.iconButton, { backgroundColor: theme.error + '15' }]}
                    onPress={() => handleRemoveFriend(item.friendship_id)}
                    disabled={actionLoading === item.friendship_id}
                    accessibilityLabel="Supprimer l'ami"
                >
                    {actionLoading === item.friendship_id
                        ? <ActivityIndicator size="small" color={theme.error} />
                        : <Ionicons name="person-remove-outline" size={20} color={theme.error} />
                    }
                </TouchableOpacity>
            </View>
        </Animated.View>
    );

    const renderRequestItem = ({ item, index }: { item: FriendRequest; index: number }) => (
        <Animated.View entering={FadeInDown.delay(index * 50).duration(250)}>
            <View style={[styles.listItem, { backgroundColor: theme.surface, ...Shadows.sm }]}>
                <Avatar uri={item.requester.avatar_url} name={item.requester.name} theme={theme} />
                <View style={styles.itemInfo}>
                    <Typography variant="body" color={theme.text} style={{ fontWeight: '600' }}>
                        {item.requester.name}
                    </Typography>
                    <Typography variant="caption" color={theme.textSecondary}>{item.requester.email}</Typography>
                </View>
                <View style={styles.actionButtons}>
                    <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: theme.primary }]}
                        onPress={() => handleAcceptRequest(item.id)}
                        disabled={actionLoading === item.id}
                        accessibilityLabel="Accepter la demande"
                    >
                        {actionLoading === item.id
                            ? <ActivityIndicator size="small" color={theme.onPrimary} />
                            : <Ionicons name="checkmark" size={18} color={theme.onPrimary} />
                        }
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: theme.border }]}
                        onPress={() => handleRemoveFriend(item.id)}
                        disabled={actionLoading === item.id}
                        accessibilityLabel="Refuser la demande"
                    >
                        <Ionicons name="close" size={18} color={theme.textSecondary} />
                    </TouchableOpacity>
                </View>
            </View>
        </Animated.View>
    );

    const renderReceivedItem = ({ item, index }: { item: RecipeInvitation; index: number }) => {
        const imgSource = getAuthSource(item.recipe.image_url);
        return (
        <Animated.View entering={FadeInDown.delay(index * 50).duration(250)}>
            <View style={[styles.recipeInviteCard, { backgroundColor: theme.surface, ...Shadows.sm }]}>
                {/* Image cliquable */}
                <TouchableOpacity onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.recipe_id })} activeOpacity={0.85}>
                    {imgSource ? (
                        <ExpoImage
                            source={imgSource}
                            style={styles.recipeThumb}
                            contentFit="cover"
                            transition={200}
                            accessibilityLabel={`Photo de ${item.recipe.title}`}
                        />
                    ) : (
                        <View style={[styles.recipeThumb, { backgroundColor: theme.primary + '20', justifyContent: 'center', alignItems: 'center' }]}>
                            <Ionicons name="book-outline" size={28} color={theme.primary} />
                        </View>
                    )}
                </TouchableOpacity>
                <View style={styles.recipeInviteInfo}>
                    <TouchableOpacity onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.recipe_id })} activeOpacity={0.8}>
                        <Typography variant="body" color={theme.text} style={{ fontWeight: '600' }} numberOfLines={1}>
                            {item.recipe.title}
                        </Typography>
                        <Typography variant="caption" color={theme.textSecondary}>
                            De {item.sender.name}
                        </Typography>
                        {item.message ? (
                            <Typography variant="caption" color={theme.textLight} numberOfLines={1} style={{ fontStyle: 'italic' }}>
                                "{item.message}"
                            </Typography>
                        ) : null}
                    </TouchableOpacity>
                    <View style={styles.recipeInviteActions}>
                        <TouchableOpacity
                            style={[styles.actionInviteBtn, { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1 }]}
                            onPress={() => navigation.navigate('RecipeDetail', { recipeId: item.recipe_id })}
                        >
                            <Ionicons name="eye-outline" size={13} color={theme.text} />
                            <Typography variant="caption" color={theme.text} style={{ marginLeft: 3, fontWeight: '600' }}>
                                Voir
                            </Typography>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.actionInviteBtn, { backgroundColor: theme.primary }]}
                            onPress={() => handleCopyRecipe(item)}
                            disabled={actionLoading === item.id}
                        >
                            {actionLoading === item.id
                                ? <ActivityIndicator size="small" color={theme.onPrimary} />
                                : <>
                                    <Ionicons name="copy-outline" size={13} color={theme.onPrimary} />
                                    <Typography variant="caption" color={theme.onPrimary} style={{ marginLeft: 3, fontWeight: '600' }}>
                                        Copier
                                    </Typography>
                                </>
                            }
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.declineBtn, { borderColor: theme.border }]}
                            onPress={() => handleDeclineRecipe(item.id)}
                            disabled={actionLoading === item.id}
                        >
                            <Ionicons name="close" size={14} color={theme.textSecondary} />
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Animated.View>
        );
    };

    const renderSearchResult = ({ item, index }: { item: UserSearchResult; index: number }) => {
        const fs = item.friendship;
        const isRequester = fs?.isRequester;
        const status = fs?.status;

        let actionLabel = 'Ajouter';
        let actionDisabled = false;
        let actionColor = theme.primary;

        if (status === 'accepted') { actionLabel = 'Amis'; actionDisabled = true; }
        else if (status === 'pending' && isRequester) { actionLabel = 'En attente'; actionDisabled = true; }
        else if (status === 'pending' && !isRequester) { actionLabel = 'Accepter'; actionColor = theme.success || theme.primary; }

        return (
            <Animated.View entering={FadeInDown.delay(index * 40).duration(200)}>
                <View style={[styles.listItem, { backgroundColor: theme.surface, ...Shadows.sm }]}>
                    <Avatar uri={item.avatar_url} name={item.name} theme={theme} />
                    <View style={styles.itemInfo}>
                        <Typography variant="body" color={theme.text} style={{ fontWeight: '600' }}>
                            {item.name}
                        </Typography>
                        <Typography variant="caption" color={theme.textSecondary}>{item.email}</Typography>
                    </View>
                    <TouchableOpacity
                        style={[styles.addBtn, { backgroundColor: actionColor + (actionDisabled ? '30' : ''), borderColor: actionColor }]}
                        onPress={() => {
                            if (status === 'pending' && !isRequester && fs?.id) {
                                handleAcceptRequest(fs.id);
                            } else if (!status) {
                                handleSendRequest(item.id);
                            }
                        }}
                        disabled={actionDisabled || actionLoading === item.id}
                    >
                        {actionLoading === item.id
                            ? <ActivityIndicator size="small" color={actionColor} />
                            : <Typography variant="caption" color={actionDisabled ? theme.textSecondary : theme.onPrimary} style={{ fontWeight: '600' }}>
                                {actionLabel}
                            </Typography>
                        }
                    </TouchableOpacity>
                </View>
            </Animated.View>
        );
    };

    // ── Rendu contenu selon onglet ───────────
    const renderTabContent = () => {
        if (searchMode) {
            if (searching) {
                return <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: Spacing.xxl }} />;
            }
            if (searchQuery.length >= 2 && searchResults.length === 0) {
                return <EmptyStateCard icon="search-outline" title="Aucun résultat" message={`Aucun utilisateur trouvé pour "${searchQuery}"`} />;
            }
            return (
                <FlatList
                    data={searchResults}
                    renderItem={renderSearchResult}
                    keyExtractor={item => item.id}
                    contentContainerStyle={styles.list}
                    showsVerticalScrollIndicator={false}
                />
            );
        }

        if (loading) {
            return <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: Spacing.xxl }} />;
        }

        switch (activeTab) {
            case 'friends':
                return friends.length === 0
                    ? <EmptyStateCard icon="people-outline" title="Aucun ami" message="Recherchez des utilisateurs pour vous connecter !" />
                    : <FlatList
                        data={friends}
                        renderItem={renderFriendItem}
                        keyExtractor={item => item.friendship_id}
                        contentContainerStyle={styles.list}
                        showsVerticalScrollIndicator={false}
                    />;

            case 'requests':
                return requests.length === 0
                    ? <EmptyStateCard icon="person-add-outline" title="Aucune demande" message="Vous n'avez pas de demandes en attente" />
                    : <FlatList
                        data={requests}
                        renderItem={renderRequestItem}
                        keyExtractor={item => item.id}
                        contentContainerStyle={styles.list}
                        showsVerticalScrollIndicator={false}
                    />;

            case 'received':
                return receivedRecipes.length === 0
                    ? <EmptyStateCard icon="mail-outline" title="Aucune recette reçue" message="Vos amis peuvent vous envoyer des recettes !" />
                    : <FlatList
                        data={receivedRecipes}
                        renderItem={renderReceivedItem}
                        keyExtractor={item => item.id}
                        contentContainerStyle={styles.list}
                        showsVerticalScrollIndicator={false}
                    />;
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: theme.background }]}>
            {/* Header */}
            <GradientHeader>
                <Animated.View entering={FadeIn.duration(300)} style={styles.headerContent}>
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() => navigation.goBack()}
                        accessibilityLabel="Retour"
                    >
                        <Ionicons name="arrow-back" size={24} color="#FFF" />
                    </TouchableOpacity>
                    <Typography variant="display" color="#FFF" style={{ fontSize: 28, flex: 1, textAlign: 'center' }}>
                        Mes amis
                    </Typography>
                    <TouchableOpacity
                        style={styles.searchToggle}
                        onPress={toggleSearch}
                        accessibilityLabel={searchMode ? 'Fermer la recherche' : 'Rechercher des utilisateurs'}
                    >
                        <Ionicons name={searchMode ? 'close' : 'search'} size={24} color="#FFF" />
                    </TouchableOpacity>
                </Animated.View>
            </GradientHeader>

            {/* Zone principale avec overlap */}
            <View style={{ flex: 1, marginTop: -20 }}>
                {/* Barre de recherche (mode recherche) */}
                {searchMode && (
                    <Animated.View entering={FadeInDown.duration(200)} style={styles.searchBarWrapper}>
                        <View style={[styles.searchBar, { backgroundColor: theme.surface, borderColor: theme.border, ...Shadows.md }]}>
                            <Ionicons name="search" size={18} color={theme.textLight} />
                            <TextInput
                                style={[styles.searchInput, { color: theme.text }]}
                                placeholder="Rechercher par nom ou email..."
                                placeholderTextColor={theme.textMuted}
                                value={searchQuery}
                                onChangeText={handleSearch}
                                autoFocus
                                accessibilityLabel="Rechercher un utilisateur"
                            />
                            {searchQuery.length > 0 && (
                                <TouchableOpacity onPress={() => { setSearchQuery(''); setSearchResults([]); }}>
                                    <Ionicons name="close-circle" size={18} color={theme.textLight} />
                                </TouchableOpacity>
                            )}
                        </View>
                    </Animated.View>
                )}

                {/* Tabs internes (masqués en mode recherche) */}
                {!searchMode && (
                    <View style={[styles.tabsRow, { borderBottomColor: theme.border }]}>
                        {[
                            { key: 'friends', label: 'Amis', count: friends.length },
                            { key: 'requests', label: 'Demandes', count: requests.length },
                            { key: 'received', label: 'Reçues', count: receivedRecipes.length }
                        ].map(tab => (
                            <TouchableOpacity
                                key={tab.key}
                                style={[styles.tab, activeTab === tab.key && { borderBottomColor: theme.primary, borderBottomWidth: 2 }]}
                                onPress={() => setActiveTab(tab.key as InternalTab)}
                                accessibilityRole="tab"
                                accessibilityState={{ selected: activeTab === tab.key }}
                            >
                                <Typography
                                    variant="bodySmall"
                                    color={activeTab === tab.key ? theme.primary : theme.textSecondary}
                                    style={activeTab === tab.key ? { fontWeight: '700' } : undefined}
                                >
                                    {tab.label}{tab.count > 0 ? ` (${tab.count})` : ''}
                                </Typography>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}

                {/* Contenu */}
                <View style={{ flex: 1 }}>
                    {renderTabContent()}
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    headerContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    backButton: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
    },
    searchToggle: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
    },
    searchBarWrapper: {
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        paddingTop: Spacing.md,
        paddingBottom: Spacing.sm,
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: BorderRadius.xl,
        borderWidth: 1,
        paddingHorizontal: Spacing.md,
        paddingVertical: Platform.OS === 'ios' ? 12 : 8,
        gap: Spacing.sm,
    },
    searchInput: {
        flex: 1,
        fontSize: 15,
    },
    tabsRow: {
        flexDirection: 'row',
        borderBottomWidth: 1,
        marginHorizontal: SemanticSpacing.ScreenPadding,
        marginTop: Spacing.md,
    },
    tab: {
        flex: 1,
        paddingVertical: Spacing.sm,
        alignItems: 'center',
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
    },
    list: {
        padding: SemanticSpacing.ScreenPadding,
        paddingBottom: 120,
    },
    listItem: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: BorderRadius.lg,
        padding: Spacing.md,
        marginBottom: Spacing.sm,
        gap: Spacing.md,
    },
    itemInfo: {
        flex: 1,
    },
    iconButton: {
        width: 38,
        height: 38,
        borderRadius: 19,
        justifyContent: 'center',
        alignItems: 'center',
    },
    actionButtons: {
        flexDirection: 'row',
        gap: Spacing.xs,
    },
    actionBtn: {
        width: 34,
        height: 34,
        borderRadius: 17,
        justifyContent: 'center',
        alignItems: 'center',
    },
    addBtn: {
        paddingHorizontal: Spacing.sm,
        paddingVertical: 6,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        minWidth: 80,
        alignItems: 'center',
    },
    recipeInviteCard: {
        flexDirection: 'row',
        borderRadius: BorderRadius.lg,
        marginBottom: Spacing.sm,
        overflow: 'hidden',
    },
    recipeThumb: {
        width: 100,
        height: 110,
    },
    recipeInviteInfo: {
        flex: 1,
        padding: Spacing.sm,
        justifyContent: 'space-between',
    },
    recipeInviteActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs,
        marginTop: 4,
    },
    actionInviteBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: Spacing.sm,
        paddingVertical: 5,
        borderRadius: BorderRadius.md,
        flex: 1,
        justifyContent: 'center',
    },
    declineBtn: {
        width: 28,
        height: 28,
        borderRadius: 14,
        borderWidth: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default FriendsScreen;
