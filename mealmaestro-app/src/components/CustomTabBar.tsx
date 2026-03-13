/**
 * CustomTabBar - Tab bar flottante moderne
 *
 * Pill shape, glassmorphism, ombre douce, indicateur actif,
 * animation spring, safe area aware.
 */

import React, { useEffect } from 'react';
import { View, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withRepeat,
    withTiming,
    Easing,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../contexts/ThemeContext';
import { Shadows, BorderRadius, Spacing, WebStyles } from '../constants/theme';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useFriendStore } from '../stores/friendStore';
import { useRecipeGenerationStore } from '../stores/recipeGenerationStore';
import Typography from './Typography';

const TAB_ICONS: Record<string, { active: string; inactive: string }> = {
    Home: { active: 'home', inactive: 'home-outline' },
    Recipes: { active: 'book', inactive: 'book-outline' },
    Planning: { active: 'calendar', inactive: 'calendar-outline' },
    Shopping: { active: 'cart', inactive: 'cart-outline' },
    Stock: { active: 'file-tray-full', inactive: 'file-tray-full-outline' },
    Profile: { active: 'person', inactive: 'person-outline' },
};

const TAB_LABELS: Record<string, string> = {
    Home: 'Accueil',
    Recipes: 'Recettes',
    Planning: 'Planning',
    Shopping: 'Courses',
    Stock: 'Aliments',
    Profile: 'Profil',
};

interface TabItemProps {
    routeName: string;
    isFocused: boolean;
    onPress: () => void;
    onLongPress: () => void;
    theme: any;
    badgeCount?: number;
    isAIGenerating?: boolean;
}

const TabItem: React.FC<TabItemProps> = ({ routeName, isFocused, onPress, onLongPress, theme, badgeCount, isAIGenerating }) => {
    const scale = useSharedValue(1);
    const pulseOpacity = useSharedValue(1);

    const handlePressIn = () => {
        scale.value = withSpring(0.85, { damping: 28, stiffness: 400 });
    };

    const handlePressOut = () => {
        scale.value = withSpring(1, { damping: 28, stiffness: 400 });
    };

    useEffect(() => {
        if (isAIGenerating) {
            pulseOpacity.value = withRepeat(
                withTiming(0.2, { duration: 700, easing: Easing.inOut(Easing.ease) }),
                -1,
                true
            );
        } else {
            pulseOpacity.value = withTiming(1, { duration: 300 });
        }
    }, [isAIGenerating]);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));

    const pulseStyle = useAnimatedStyle(() => ({
        opacity: pulseOpacity.value,
    }));

    const icons = TAB_ICONS[routeName] || { active: 'ellipse', inactive: 'ellipse-outline' };
    const iconName = isFocused ? icons.active : icons.inactive;
    const iconColor = isFocused ? theme.primary : theme.textLight;

    return (
        <TouchableOpacity
            onPress={onPress}
            onLongPress={onLongPress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            style={[styles.tabItem, WebStyles.cursorPointer]}
            accessibilityLabel={TAB_LABELS[routeName] || routeName}
            accessibilityRole="tab"
            accessibilityState={{ selected: isFocused }}
            accessibilityHint={`Aller à l'onglet ${TAB_LABELS[routeName] || routeName}`}
        >
            <Animated.View style={[styles.tabItemInner, animatedStyle]}>
                <View style={{ position: 'relative' }}>
                    {isAIGenerating ? (
                        <Animated.View style={pulseStyle}>
                            <Ionicons name={iconName as any} size={24} color={theme.primary} />
                        </Animated.View>
                    ) : (
                        <Ionicons name={iconName as any} size={24} color={iconColor} />
                    )}
                    {isAIGenerating && (
                        <Animated.View style={[styles.aiDot, { backgroundColor: theme.primary }, pulseStyle]} />
                    )}
                    {badgeCount != null && badgeCount > 0 && (
                        <View style={[styles.badge, { backgroundColor: theme.error }]}>
                            <Typography variant="caption" color="#FFF" style={styles.badgeText}>
                                {badgeCount > 9 ? '9+' : String(badgeCount)}
                            </Typography>
                        </View>
                    )}
                </View>
                {isFocused && <View style={[styles.activeIndicator, { backgroundColor: theme.primary }]} />}
            </Animated.View>
        </TouchableOpacity>
    );
};

const CustomTabBar: React.FC<BottomTabBarProps> = ({ state, descriptors, navigation }) => {
    const { theme, isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const { badgeCount, loadBadge } = useFriendStore();
    const { isGenerating: isAIGenerating } = useRecipeGenerationStore();

    useEffect(() => {
        loadBadge();
    }, []);

    return (
        <View
            pointerEvents="box-none"
            style={[
                styles.container,
                {
                    paddingBottom: Math.max(insets.bottom, 8),
                },
            ]}>
            <View
                style={[
                    styles.tabBar,
                    {
                        backgroundColor: isDark ? theme.surfaceElevated + 'F0' : theme.surface + 'F5',
                        borderColor: theme.glassBorder,
                        ...Shadows.md,
                    },
                ]}
                accessibilityRole="tablist"
            >
                {state.routes.map((route, index) => {
                    const isFocused = state.index === index;

                    const onPress = () => {
                        const event = navigation.emit({
                            type: 'tabPress',
                            target: route.key,
                            canPreventDefault: true,
                        });

                        if (!isFocused && !event.defaultPrevented) {
                            navigation.navigate(route.name, route.params);
                        }
                    };

                    const onLongPress = () => {
                        navigation.emit({
                            type: 'tabLongPress',
                            target: route.key,
                        });
                    };

                    return (
                        <TabItem
                            key={route.key}
                            routeName={route.name}
                            isFocused={isFocused}
                            onPress={onPress}
                            onLongPress={onLongPress}
                            theme={theme}
                            badgeCount={route.name === 'Profile' ? badgeCount : undefined}
                            isAIGenerating={route.name === 'Recipes' && isAIGenerating}
                        />
                    );
                })}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        alignItems: 'center',
        paddingHorizontal: 20,
    },
    tabBar: {
        flexDirection: 'row',
        borderRadius: 24,
        paddingVertical: 8,
        paddingHorizontal: 8,
        borderWidth: 1,
        width: '100%',
        maxWidth: 400,
        ...Platform.select({
            web: {
                backdropFilter: 'blur(20px)',
            },
        }),
    },
    tabItem: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    tabItemInner: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 6,
    },
    activeIndicator: {
        width: 5,
        height: 5,
        borderRadius: 2.5,
        marginTop: 4,
    },
    aiDot: {
        position: 'absolute',
        top: -3,
        right: -3,
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    badge: {
        position: 'absolute',
        top: -4,
        right: -4,
        minWidth: 16,
        height: 16,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 3,
    },
    badgeText: {
        fontSize: 9,
        fontWeight: '700',
        lineHeight: 12,
    },
});

export default CustomTabBar;
