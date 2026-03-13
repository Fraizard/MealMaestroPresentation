/**
 * AccessibleTouchable - Wrapper TouchableOpacity avec accessibilité automatique
 *
 * Ajoute automatiquement les props d'accessibilité nécessaires
 * et gère les animations de press.
 *
 * @updated 2026-02-07 - Migration vers react-native-reanimated
 */

import React, { ReactNode } from 'react';
import {
    TouchableOpacity,
    ViewStyle,
    AccessibilityRole,
    GestureResponderEvent,
    Platform,
} from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

interface AccessibleTouchableProps {
    children: ReactNode;
    onPress: (event: GestureResponderEvent) => void;
    label: string;
    hint?: string;
    role?: AccessibilityRole;
    disabled?: boolean;
    style?: ViewStyle;
    animated?: boolean;
    scaleValue?: number;
    haptic?: boolean;
    hapticType?: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error';
    activeOpacity?: number;
    testID?: string;
}

const AccessibleTouchable: React.FC<AccessibleTouchableProps> = ({
    children,
    onPress,
    label,
    hint,
    role = 'button',
    disabled = false,
    style,
    animated = true,
    scaleValue = 0.97,
    haptic = true,
    hapticType = 'light',
    activeOpacity = 0.7,
    testID,
}) => {
    const scale = useSharedValue(1);

    const handlePressIn = () => {
        if (animated && !disabled) {
            scale.value = withSpring(scaleValue, { damping: 28, stiffness: 350 });
        }
    };

    const handlePressOut = () => {
        if (animated && !disabled) {
            scale.value = withSpring(1, { damping: 28, stiffness: 350 });
        }
    };

    const handlePress = async (event: GestureResponderEvent) => {
        if (haptic && !disabled && Platform.OS !== 'web') {
            switch (hapticType) {
                case 'light':
                    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    break;
                case 'medium':
                    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    break;
                case 'heavy':
                    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                    break;
                case 'success':
                    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    break;
                case 'warning':
                    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                    break;
                case 'error':
                    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                    break;
            }
        }

        onPress(event);
    };

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));

    return (
        <TouchableOpacity
            onPress={handlePress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            disabled={disabled}
            activeOpacity={activeOpacity}
            accessibilityLabel={label}
            accessibilityHint={hint}
            accessibilityRole={role}
            accessibilityState={{ disabled }}
            testID={testID}
            style={style}
        >
            <Animated.View style={animatedStyle}>
                {children}
            </Animated.View>
        </TouchableOpacity>
    );
};

export default AccessibleTouchable;
