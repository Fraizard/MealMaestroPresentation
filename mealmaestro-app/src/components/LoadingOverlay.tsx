/**
 * LoadingOverlay - Overlay de chargement moderne
 * 
 * Affiche un overlay semi-transparent avec animation de chargement.
 * Peut aussi afficher des skeleton loaders.
 * 
 * @example
 * <LoadingOverlay visible={isLoading} message="Chargement..." />
 */

import React from 'react';
import { View, Text, StyleSheet, Modal, ActivityIndicator, ViewStyle } from 'react-native';
import Animated, {
    useAnimatedStyle,
    withRepeat,
    withTiming,
    useSharedValue,
    FadeIn,
    FadeOut,
    interpolate,
} from 'react-native-reanimated';
import { useTheme } from '../contexts/ThemeContext';
import { BorderRadius, FontSize, Spacing } from '../constants/theme';

interface LoadingOverlayProps {
    /** Afficher l'overlay */
    visible: boolean;
    /** Message à afficher */
    message?: string;
    /** Type d'animation */
    variant?: 'spinner' | 'dots' | 'pulse';
    /** Overlay plein écran ou inline */
    fullscreen?: boolean;
    /** Style du container */
    style?: ViewStyle;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
    visible,
    message,
    variant = 'spinner',
    fullscreen = true,
    style,
}) => {
    const { theme, isDark } = useTheme();

    const content = (
        <Animated.View
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(200)}
            style={[
                styles.container,
                fullscreen && styles.fullscreen,
                { backgroundColor: theme.overlay },
                style,
            ]}
        >
            <View style={[styles.card, { backgroundColor: theme.surface }]}>
                {variant === 'spinner' && (
                    <ActivityIndicator size="large" color={theme.primary} />
                )}
                {variant === 'dots' && <DotsLoader color={theme.primary} />}
                {variant === 'pulse' && <PulseLoader color={theme.primary} />}

                {message && (
                    <Text style={[styles.message, { color: theme.textSecondary }]}>
                        {message}
                    </Text>
                )}
            </View>
        </Animated.View>
    );

    if (!visible) return null;

    if (fullscreen) {
        return (
            <Modal transparent visible={visible} animationType="none">
                {content}
            </Modal>
        );
    }

    return content;
};

// ===========================================
// DOTS LOADER
// ===========================================

interface DotsLoaderProps {
    color: string;
}

const DotsLoader: React.FC<DotsLoaderProps> = ({ color }) => {
    const dot1 = useSharedValue(0);
    const dot2 = useSharedValue(0);
    const dot3 = useSharedValue(0);

    React.useEffect(() => {
        dot1.value = withRepeat(withTiming(1, { duration: 600 }), -1, true);
        setTimeout(() => {
            dot2.value = withRepeat(withTiming(1, { duration: 600 }), -1, true);
        }, 200);
        setTimeout(() => {
            dot3.value = withRepeat(withTiming(1, { duration: 600 }), -1, true);
        }, 400);
    }, []);

    const dot1Style = useAnimatedStyle(() => ({
        opacity: interpolate(dot1.value, [0, 1], [0.3, 1]),
        transform: [{ scale: interpolate(dot1.value, [0, 1], [0.8, 1.2]) }],
    }));
    const dot2Style = useAnimatedStyle(() => ({
        opacity: interpolate(dot2.value, [0, 1], [0.3, 1]),
        transform: [{ scale: interpolate(dot2.value, [0, 1], [0.8, 1.2]) }],
    }));
    const dot3Style = useAnimatedStyle(() => ({
        opacity: interpolate(dot3.value, [0, 1], [0.3, 1]),
        transform: [{ scale: interpolate(dot3.value, [0, 1], [0.8, 1.2]) }],
    }));

    return (
        <View style={styles.dotsContainer}>
            <Animated.View style={[styles.dot, { backgroundColor: color }, dot1Style]} />
            <Animated.View style={[styles.dot, { backgroundColor: color }, dot2Style]} />
            <Animated.View style={[styles.dot, { backgroundColor: color }, dot3Style]} />
        </View>
    );
};

// ===========================================
// PULSE LOADER
// ===========================================

interface PulseLoaderProps {
    color: string;
}

const PulseLoader: React.FC<PulseLoaderProps> = ({ color }) => {
    const scale = useSharedValue(1);

    React.useEffect(() => {
        scale.value = withRepeat(
            withTiming(1.3, { duration: 800 }),
            -1,
            true
        );
    }, []);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
        opacity: interpolate(scale.value, [1, 1.3], [1, 0.5]),
    }));

    return (
        <Animated.View
            style={[
                styles.pulse,
                { backgroundColor: color },
                animatedStyle,
            ]}
        />
    );
};

// ===========================================
// SKELETON LOADER
// ===========================================

interface SkeletonProps {
    width?: number | string;
    height?: number;
    borderRadius?: number;
    style?: ViewStyle;
}

export const Skeleton: React.FC<SkeletonProps> = ({
    width = '100%',
    height = 20,
    borderRadius = BorderRadius.sm,
    style,
}) => {
    const { theme } = useTheme();
    const opacity = useSharedValue(0.5);

    React.useEffect(() => {
        opacity.value = withRepeat(
            withTiming(1, { duration: 1000 }),
            -1,
            true
        );
    }, []);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
    }));

    return (
        <Animated.View
            style={[
                {
                    width: width as any,
                    height,
                    borderRadius,
                    backgroundColor: theme.border,
                },
                animatedStyle,
                style,
            ]}
        />
    );
};

// ===========================================
// SKELETON CARD
// ===========================================

export const SkeletonCard: React.FC<{ style?: ViewStyle }> = ({ style }) => {
    const { theme } = useTheme();

    return (
        <View style={[styles.skeletonCard, { backgroundColor: theme.surface }, style]}>
            <Skeleton height={120} borderRadius={BorderRadius.md} />
            <View style={styles.skeletonContent}>
                <Skeleton width="70%" height={16} style={{ marginBottom: Spacing.sm }} />
                <Skeleton width="100%" height={12} style={{ marginBottom: Spacing.xs }} />
                <Skeleton width="50%" height={12} />
            </View>
        </View>
    );
};

// ===========================================
// STYLES
// ===========================================

const styles = StyleSheet.create({
    container: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    fullscreen: {
        ...StyleSheet.absoluteFillObject,
    },
    card: {
        paddingHorizontal: Spacing.xl,
        paddingVertical: Spacing.lg,
        borderRadius: BorderRadius.lg,
        alignItems: 'center',
        minWidth: 120,
    },
    message: {
        marginTop: Spacing.md,
        fontSize: FontSize.md,
    },
    dotsContainer: {
        flexDirection: 'row',
        gap: Spacing.sm,
    },
    dot: {
        width: 12,
        height: 12,
        borderRadius: 6,
    },
    pulse: {
        width: 48,
        height: 48,
        borderRadius: 24,
    },
    skeletonCard: {
        borderRadius: BorderRadius.lg,
        overflow: 'hidden',
        marginBottom: Spacing.md,
    },
    skeletonContent: {
        padding: Spacing.md,
    },
});

export default LoadingOverlay;
