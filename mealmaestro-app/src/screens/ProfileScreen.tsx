/**
 * ProfileScreen - Profil utilisateur MealMaestro
 *
 * @updated 2026-01-30 - Refonte avec animations, avatar éditable, partage code invitation
 * @updated 2026-02-08 - Phase 4: Typography, SemanticSpacing, BorderRadius.xl
 */

import React, { useState, useCallback } from 'react';
import {
    View, StyleSheet, ScrollView, TouchableOpacity,
    Image, Alert, Switch, Platform, Linking
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as StoreReview from 'expo-store-review';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation, CompositeNavigationProp } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Spacing, BorderRadius, Gradients, Shadows, SemanticSpacing } from '../constants/theme';
import { useAuthStore, useUserStore, useHouseholdStore, useFriendStore } from '../stores';
import { useTheme, useToast } from '../contexts';
import { RootStackParamList, MainTabParamList } from '../navigation/MainNavigator';
import { ShareButton, GlassCard, AnimatedButton, AIReadyPlaceholder, Typography } from '../components';
import { logger } from '../utils/logger';

type ProfileScreenNavigationProp = CompositeNavigationProp<
    BottomTabNavigationProp<MainTabParamList, 'Profile'>,
    NativeStackNavigationProp<RootStackParamList>
>;

const ProfileScreen = () => {
    const navigation = useNavigation<ProfileScreenNavigationProp>();
    const insets = useSafeAreaInsets();
    const { user, logout } = useAuthStore();
    const { stats, loadStats } = useUserStore();
    const { activeHousehold, members } = useHouseholdStore();
    const { theme, isDark, toggleTheme } = useTheme();
    const { showSuccess } = useToast();
    const { badgeCount, loadBadge } = useFriendStore();
    const [notificationsEnabled, setNotificationsEnabled] = useState(true);

    useFocusEffect(
        useCallback(() => {
            loadStats();
            loadBadge();
        }, [])
    );

    const handleLogout = async () => {
        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }

        const doLogout = async () => {
            await logout();
            if (typeof window !== 'undefined' && window.location) {
                window.location.reload();
            }
        };

        if (typeof window !== 'undefined' && window.confirm) {
            if (window.confirm('Êtes-vous sûr de vouloir vous déconnecter ?')) {
                await doLogout();
            }
        } else {
            Alert.alert(
                'Déconnexion',
                'Êtes-vous sûr de vouloir vous déconnecter ?',
                [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Déconnecter', style: 'destructive', onPress: doLogout }
                ]
            );
        }
    };

    const handleThemeToggle = async () => {
        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        toggleTheme();
    };

    const handleMenuItemPress = async (item: MenuItem) => {
        if (Platform.OS !== 'web') {
            await Haptics.selectionAsync();
        }

        // Navigation basée sur l'item
        switch (item.action) {
            case 'friends':
                navigation.navigate('Friends');
                break;
            case 'household':
                navigation.navigate('Household');
                break;
            case 'editProfile':
                navigation.navigate('EditProfile');
                break;
            case 'help':
                navigation.navigate('HelpCenter');
                break;
            case 'contact':
                navigation.navigate('Contact');
                break;
            case 'rate':
                try {
                    if (await StoreReview.isAvailableAsync()) {
                        await StoreReview.requestReview();
                    } else {
                        // Fallback : ouvrir la page du store
                        const storeUrl = Platform.OS === 'ios'
                            ? 'https://apps.apple.com/app/mealmaestro/id000000000'
                            : 'https://play.google.com/store/apps/details?id=com.mealmaestro.app';
                        await Linking.openURL(storeUrl);
                    }
                } catch (err) {
                    logger.error('Error requesting review:', err);
                    showSuccess('Merci pour votre soutien !');
                }
                break;
            case 'terms':
                navigation.navigate('Terms');
                break;
        }
    };

    interface MenuItem {
        icon: string;
        label: string;
        badge?: string | null;
        toggle?: boolean;
        value?: boolean;
        onToggle?: (value: boolean) => void;
        action?: string;
        shareData?: { title: string; message: string };
    }

    const menuSections = [
        {
            title: 'Mon compte',
            items: [
                { icon: 'nutrition-outline', label: 'Mon profil alimentaire', action: 'editProfile' }
            ] as MenuItem[]
        },
        {
            title: 'Social',
            items: [
                {
                    icon: 'people-outline',
                    label: 'Mes amis',
                    badge: badgeCount > 0 ? String(badgeCount) : null,
                    action: 'friends'
                }
            ] as MenuItem[]
        },
        {
            title: 'Mon foyer',
            items: [
                {
                    icon: 'home-outline',
                    label: activeHousehold?.name || 'Gérer mes foyers',
                    action: 'household'
                },
                {
                    icon: 'people-outline',
                    label: 'Membres',
                    badge: members.length > 0 ? String(members.length) : null,
                    action: 'household'
                },
                {
                    icon: 'share-social-outline',
                    label: 'Partager le code invitation',
                    badge: activeHousehold?.invite_code || 'N/A',
                    shareData: activeHousehold ? {
                        title: `Rejoins ${activeHousehold.name} sur MealMaestro !`,
                        message: `Utilise le code ${activeHousehold.invite_code} pour rejoindre mon foyer "${activeHousehold.name}" sur MealMaestro !`
                    } : undefined
                }
            ] as MenuItem[]
        },
        {
            title: 'Préférences',
            items: [
                {
                    icon: 'notifications-outline',
                    label: 'Notifications',
                    toggle: true,
                    value: notificationsEnabled,
                    onToggle: setNotificationsEnabled
                },
                {
                    icon: 'moon-outline',
                    label: 'Mode sombre',
                    toggle: true,
                    value: isDark,
                    onToggle: handleThemeToggle
                },
                { icon: 'language-outline', label: 'Langue', badge: 'Français' }
            ] as MenuItem[]
        },
        {
            title: 'Aide & Support',
            items: [
                { icon: 'help-circle-outline', label: 'Centre d\'aide', action: 'help' },
                { icon: 'chatbubble-outline', label: 'Nous contacter', action: 'contact' },
                { icon: 'star-outline', label: 'Noter l\'application', action: 'rate' },
                { icon: 'document-text-outline', label: 'Conditions d\'utilisation', action: 'terms' }
            ] as MenuItem[]
        }
    ];

    const displayStats = [
        { icon: '📖', value: String(stats.recipesCount), label: 'Recettes' },
        { icon: '❤️', value: String(stats.favoritesCount), label: 'Favoris' },
        { icon: '🏠', value: String(stats.householdsCount), label: 'Foyers' }
    ];

    return (
        <>
            <ScrollView
                style={[styles.container, { backgroundColor: theme.background }]}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}
            >
                {/* Header avec gradient */}
                <View style={styles.headerContainer}>
                    <LinearGradient
                        colors={[...Gradients.primary] as [string, string, ...string[]]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.headerGradient}
                    >
                        {/* Background Blobs */}
                        <View style={styles.blob1} />
                        <View style={styles.blob2} />

                        <Animated.View entering={FadeIn.duration(800)} style={styles.profileHeader}>
                            <View style={styles.avatarContainer}>
                                <View style={styles.avatarGlow} />
                                {user?.avatar_url ? (
                                    <Image source={{ uri: user.avatar_url }} style={styles.avatar} accessible={true} accessibilityLabel="Photo de profil" />
                                ) : (
                                    <View style={[styles.avatarPlaceholder, { backgroundColor: 'rgba(255,255,255,0.2)' }]} importantForAccessibility="no" accessible={false}>
                                        <Typography variant="heading" color="#FFF" style={{ fontSize: 40 }}>
                                            {user?.name?.charAt(0) || '?'}
                                        </Typography>
                                    </View>
                                )}
                            </View>
                            <Typography variant="display" color="#FFF" style={styles.userName}>
                                {user?.name || 'Utilisateur'}
                            </Typography>
                            <Typography variant="body" color="rgba(255,255,255,0.9)" style={styles.userEmail}>
                                {user?.email || ''}
                            </Typography>
                        </Animated.View>
                    </LinearGradient>
                </View>

                {/* Container for overlapping content */}
                <View style={[styles.content, { marginTop: -60, paddingHorizontal: SemanticSpacing.ScreenPadding }]}>
                    {/* Stats */}
                    <View style={styles.statsContainer}>
                        <TouchableOpacity
                            style={styles.statItem}
                            onPress={() => navigation.navigate('Recipes')}
                            activeOpacity={0.7}
                        >
                            <Animated.View entering={FadeInDown.delay(0).duration(280)}>
                                <View style={[styles.statIconContainer, { backgroundColor: 'white', ...Shadows.sm }]}>
                                    <Ionicons name="book-outline" size={24} color={theme.primary} />
                                </View>
                                <Typography variant="heading" color={theme.primary} align="center">{String(stats.recipesCount)}</Typography>
                                <Typography variant="caption" color={theme.textSecondary} align="center">Recettes</Typography>
                            </Animated.View>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.statItem}
                            onPress={() => navigation.navigate('Recipes', { initialTab: 'favorites' })}
                            activeOpacity={0.7}
                        >
                            <Animated.View entering={FadeInDown.delay(50).duration(280)}>
                                <View style={[styles.statIconContainer, { backgroundColor: 'white', ...Shadows.sm }]}>
                                    <Ionicons name="heart-outline" size={24} color={theme.error} />
                                </View>
                                <Typography variant="heading" color={theme.primary} align="center">{String(stats.favoritesCount)}</Typography>
                                <Typography variant="caption" color={theme.textSecondary} align="center">Favoris</Typography>
                            </Animated.View>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.statItem}
                            onPress={() => navigation.navigate('Household')}
                            activeOpacity={0.7}
                        >
                            <Animated.View entering={FadeInDown.delay(100).duration(280)}>
                                <View style={[styles.statIconContainer, { backgroundColor: 'white', ...Shadows.sm }]}>
                                    <Ionicons name="people-outline" size={24} color={theme.info} />
                                </View>
                                <Typography variant="heading" color={theme.primary} align="center">{String(stats.householdsCount)}</Typography>
                                <Typography variant="caption" color={theme.textSecondary} align="center">Foyers</Typography>
                            </Animated.View>
                        </TouchableOpacity>
                    </View>

                    {/* Menu sections */}
                    {/* Menu sections */}
                    {menuSections.map((section, sectionIndex) => (
                        <Animated.View
                            key={sectionIndex}
                            entering={FadeInDown.delay(400 + sectionIndex * 100).duration(280)}
                            style={styles.menuSection}
                        >
                            <Typography variant="subheading" color={theme.textSecondary} style={styles.menuSectionTitle}>
                                {section.title}
                            </Typography>
                            <View style={[styles.menuCard, { backgroundColor: theme.surface, ...Shadows.sm }]}>
                                {section.items.map((item, itemIndex) => (
                                    <React.Fragment key={itemIndex}>
                                        {item.shareData ? (
                                            <View style={[styles.menuItem, itemIndex < section.items.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border }]}>
                                                <View style={styles.menuItemLeft}>
                                                    <View style={[styles.menuItemIcon, { backgroundColor: theme.primary + '15' }]}>
                                                        <Ionicons name={item.icon as any} size={22} color={theme.primary} />
                                                    </View>
                                                    <View>
                                                        <Typography variant="body" color={theme.text} style={styles.menuItemLabel}>{item.label}</Typography>
                                                        {item.badge && (
                                                            <Typography variant="caption" color={theme.textSecondary}>
                                                                Code: {item.badge}
                                                            </Typography>
                                                        )}
                                                    </View>
                                                </View>
                                                <ShareButton
                                                    title={item.shareData.title}
                                                    message={item.shareData.message}
                                                    size="small"
                                                    variant="secondary"
                                                    onShareComplete={() => showSuccess('Code invitation partagé !')}
                                                />
                                            </View>
                                        ) : (
                                            <TouchableOpacity
                                                style={[styles.menuItem, itemIndex < section.items.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.border }]}
                                                disabled={item.toggle}
                                                onPress={() => handleMenuItemPress(item)}
                                                activeOpacity={0.7}
                                            >
                                                <View style={styles.menuItemLeft}>
                                                    <View style={[styles.menuItemIcon, { backgroundColor: theme.primary + '15' }]}>
                                                        <Ionicons name={item.icon as any} size={22} color={theme.primary} />
                                                    </View>
                                                    <Typography variant="body" color={theme.text} style={styles.menuItemLabel}>{item.label}</Typography>
                                                </View>
                                                <View style={styles.menuItemRight}>
                                                    {item.toggle ? (
                                                        <Switch
                                                            value={item.value}
                                                            onValueChange={item.onToggle}
                                                            trackColor={{ false: theme.border, true: theme.primary + '50' }}
                                                            thumbColor={item.value ? theme.primary : '#f4f3f4'}
                                                        />
                                                    ) : item.badge ? (
                                                        <View style={[styles.menuItemBadge, { backgroundColor: theme.background }]}>
                                                            <Typography variant="caption" color={theme.textSecondary} style={{ fontWeight: '600' }}>
                                                                {item.badge}
                                                            </Typography>
                                                        </View>
                                                    ) : (
                                                        <Ionicons name="chevron-forward" size={18} color={theme.textLight} />
                                                    )}
                                                </View>
                                            </TouchableOpacity>
                                        )}
                                    </React.Fragment>
                                ))}
                            </View>
                        </Animated.View>
                    ))}

                    {/* Bouton déconnexion */}
                    <Animated.View entering={FadeInDown.delay(800).duration(280)} style={[styles.section, { marginTop: Spacing.xl }]}>
                        <TouchableOpacity
                            style={[styles.logoutButton, { backgroundColor: theme.error + '15' }]}
                            onPress={handleLogout}
                        >
                            <Ionicons name="log-out-outline" size={20} color={theme.error} />
                            <Typography variant="subheading" color={theme.error}>Se déconnecter</Typography>
                        </TouchableOpacity>
                    </Animated.View>

                    <Typography variant="caption" color={theme.textLight} align="center" style={styles.version}>
                        MealMaestro v1.0.0
                    </Typography>
                </View>
            </ScrollView>

        </>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    headerContainer: {
        marginBottom: 0,
    },
    headerGradient: {
        paddingTop: 60,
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
    profileHeader: {
        alignItems: 'center',
        zIndex: 1,
    },
    headerTop: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: Spacing.md,
    },
    avatarContainer: {
        position: 'relative',
        marginBottom: Spacing.md,
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarGlow: {
        position: 'absolute',
        width: 110,
        height: 110,
        borderRadius: 55,
        backgroundColor: 'rgba(255,255,255,0.2)',
        zIndex: -1,
    },
    avatar: {
        width: 100,
        height: 100,
        borderRadius: 50,
        borderWidth: 3,
        borderColor: '#FFF',
    },
    avatarPlaceholder: {
        width: 100,
        height: 100,
        borderRadius: 50,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 3,
        borderColor: '#FFF',
    },
    userName: {
        marginBottom: 4,
        textShadowColor: 'rgba(0,0,0,0.1)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 2,
    },
    userEmail: {
        opacity: 0.9,
    },
    statsContainer: {
        flexDirection: 'row',
        marginTop: Spacing.lg,
        marginBottom: Spacing.lg,
        justifyContent: 'space-around',
        width: '100%',
        paddingVertical: Spacing.lg,
        paddingHorizontal: Spacing.md,
        backgroundColor: 'white',
        borderRadius: BorderRadius.xl,
        ...Shadows.md,
    },
    statsCard: {
        position: 'absolute',
        bottom: -40,
        left: SemanticSpacing.ScreenPadding,
        right: SemanticSpacing.ScreenPadding,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingVertical: Spacing.lg,
        paddingHorizontal: Spacing.md,
        borderRadius: BorderRadius.xl,
        zIndex: 10,
    },
    statItem: {
        alignItems: 'center',
    },
    statIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: Spacing.xs,
    },
    statValue: {
        marginBottom: 2,
    },
    content: {
        paddingTop: Spacing.xl,
    },
    menuSection: {
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        marginBottom: Spacing.lg,
    },
    menuSectionTitle: {
        marginBottom: Spacing.sm,
        marginLeft: Spacing.xs,
        fontWeight: '600',
        fontSize: 14,
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    menuCard: {
        borderRadius: BorderRadius.xl,
        overflow: 'hidden',
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: Spacing.md,
        minHeight: 60,
    },
    menuItemLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    menuItemIcon: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: Spacing.md,
    },
    menuItemLabel: {
        fontWeight: '500',
        fontSize: 16,
    },
    menuItemRight: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    menuItemBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 10,
    },
    section: {
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        marginBottom: Spacing.md,
    },
    logoutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: Spacing.md,
        borderRadius: BorderRadius.xl,
        gap: Spacing.sm,
    },
    version: {
        marginTop: Spacing.xl,
        opacity: 0.5,
    },
});

export default ProfileScreen;
