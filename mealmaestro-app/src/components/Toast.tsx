/**
 * Toast - Composant de notification
 * Affiche des messages temporaires pour le feedback utilisateur
 *
 * @updated 2026-02-07 - Migration vers react-native-reanimated
 */

import React, { useEffect, useCallback } from 'react';
import { Text, StyleSheet, TouchableOpacity } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withTiming,
    runOnJS,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, FontSize, BorderRadius } from '../constants';
import { useTheme } from '../contexts/ThemeContext';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastProps {
    visible: boolean;
    message: string;
    type?: ToastType;
    duration?: number;
    onHide: () => void;
}

const ICONS: Record<ToastType, string> = {
    success: 'checkmark-circle',
    error: 'close-circle',
    warning: 'warning',
    info: 'information-circle'
};

const Toast: React.FC<ToastProps> = ({
    visible,
    message,
    type = 'info',
    duration = 3000,
    onHide
}) => {
    const { theme } = useTheme();
    const opacity = useSharedValue(0);
    const translateY = useSharedValue(-50);

    const hideToast = useCallback(() => {
        opacity.value = withTiming(0, { duration: 200 });
        translateY.value = withTiming(-50, { duration: 200 }, (finished) => {
            if (finished) {
                runOnJS(onHide)();
            }
        });
    }, [onHide]);

    useEffect(() => {
        if (visible) {
            opacity.value = withTiming(1, { duration: 300 });
            translateY.value = withTiming(0, { duration: 250 });

            const timer = setTimeout(() => {
                hideToast();
            }, duration);

            return () => clearTimeout(timer);
        }
    }, [visible]);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: opacity.value,
        transform: [{ translateY: translateY.value }],
    }));

    if (!visible) return null;

    const getColors = () => {
        switch (type) {
            case 'success':
                return { bg: theme.primary, text: theme.onPrimary || '#FFFFFF', icon: theme.onPrimary || '#FFFFFF' };
            case 'error':
                return { bg: theme.error, text: '#FFFFFF', icon: '#FFFFFF' };
            case 'warning':
                return { bg: theme.warning, text: '#FFFFFF', icon: '#FFFFFF' };
            case 'info':
            default:
                return { bg: theme.surface, text: theme.text, icon: theme.primary };
        }
    };

    const colors = getColors();

    return (
        <Animated.View
            style={[
                styles.container,
                {
                    backgroundColor: colors.bg,
                    borderColor: type === 'info' ? theme.border : colors.bg,
                    shadowColor: type === 'success' ? theme.primary : '#000',
                },
                animatedStyle,
            ]}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
        >
            <Ionicons name={ICONS[type] as any} size={24} color={colors.icon} importantForAccessibility="no" />
            <Text style={[styles.message, { color: colors.text }]} numberOfLines={2}>
                {message}
            </Text>
            <TouchableOpacity
                onPress={hideToast}
                style={styles.closeButton}
                accessibilityLabel="Fermer la notification"
                accessibilityRole="button"
            >
                <Ionicons name="close" size={18} color={colors.text} />
            </TouchableOpacity>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        top: 50,
        left: Spacing.lg,
        right: Spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 5,
        zIndex: 9999,
        gap: Spacing.sm
    },
    message: {
        flex: 1,
        fontSize: FontSize.sm,
        fontWeight: '500'
    },
    closeButton: {
        padding: Spacing.xs
    }
});

export default React.memo(Toast);
