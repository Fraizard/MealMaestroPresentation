/**
 * AnimatedButton - Bouton avec micro-animations premium
 *
 * Features:
 * - Effet de scale au press (react-native-reanimated)
 * - Variantes: primary, secondary, outline, ghost, gradient, glass, danger
 * - Retour haptique
 * - État loading intégré
 * - Support complet accessibilité
 *
 * @updated 2026-02-07 - Migration vers react-native-reanimated
 */

import React from 'react';
import {
    TouchableWithoutFeedback,
    StyleSheet,
    ViewStyle,
    TextStyle,
    Text,
    ActivityIndicator,
    Platform,
} from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { BorderRadius, FontSize, Spacing, Gradients, Shadows } from '../constants/theme';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'gradient' | 'glass' | 'danger';
type ButtonSize = 'small' | 'medium' | 'large';

interface AnimatedButtonProps {
    onPress: () => void;
    title?: string;
    icon?: keyof typeof Ionicons.glyphMap;
    iconPosition?: 'left' | 'right';
    variant?: ButtonVariant;
    size?: ButtonSize;
    disabled?: boolean;
    loading?: boolean;
    style?: ViewStyle;
    textStyle?: TextStyle;
    fullWidth?: boolean;
    haptic?: boolean;
    accessibilityLabel?: string;
    accessibilityHint?: string;
}

const AnimatedButton: React.FC<AnimatedButtonProps> = ({
    onPress,
    title,
    icon,
    iconPosition = 'left',
    variant = 'primary',
    size = 'medium',
    disabled = false,
    loading = false,
    style,
    textStyle,
    fullWidth = false,
    haptic = true,
    accessibilityLabel,
    accessibilityHint,
}) => {
    const { theme } = useTheme();
    const scale = useSharedValue(1);

    const isDisabled = disabled || loading;

    const handlePressIn = () => {
        if (!isDisabled) {
            scale.value = withSpring(0.95, { damping: 28, stiffness: 350 });
        }
    };

    const handlePressOut = () => {
        if (!isDisabled) {
            scale.value = withSpring(1, { damping: 28, stiffness: 350 });
        }
    };

    const handlePress = async () => {
        if (isDisabled) return;

        if (haptic && Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }

        onPress();
    };

    const animatedScale = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));

    // ===========================================
    // STYLES SELON VARIANTE
    // ===========================================

    const getButtonStyle = (): ViewStyle => {
        const baseStyle: ViewStyle = {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: BorderRadius.md,
            gap: Spacing.xs,
        };

        switch (size) {
            case 'small':
                baseStyle.paddingVertical = Spacing.xs + 2;
                baseStyle.paddingHorizontal = Spacing.md;
                break;
            case 'large':
                baseStyle.paddingVertical = Spacing.md + 2;
                baseStyle.paddingHorizontal = Spacing.xl;
                break;
            default:
                baseStyle.paddingVertical = Spacing.sm + 4;
                baseStyle.paddingHorizontal = Spacing.lg;
        }

        switch (variant) {
            case 'secondary':
                baseStyle.backgroundColor = theme.secondary;
                break;
            case 'outline':
                baseStyle.backgroundColor = 'transparent';
                baseStyle.borderWidth = 1.5;
                baseStyle.borderColor = theme.primary;
                break;
            case 'ghost':
                baseStyle.backgroundColor = theme.primary + '15';
                break;
            case 'glass':
                baseStyle.backgroundColor = theme.glass;
                baseStyle.borderWidth = 1;
                baseStyle.borderColor = theme.glassBorder;
                break;
            case 'danger':
                baseStyle.backgroundColor = theme.error;
                break;
            case 'gradient':
                break;
            default:
                baseStyle.backgroundColor = theme.primary;
        }

        if (isDisabled) {
            baseStyle.opacity = 0.5;
        }

        if (fullWidth) {
            baseStyle.width = '100%';
        }

        if (['primary', 'secondary', 'danger'].includes(variant) && !isDisabled) {
            Object.assign(baseStyle, Shadows.sm);
        }

        return baseStyle;
    };

    const getTextColor = (): string => {
        switch (variant) {
            case 'outline':
            case 'ghost':
                return theme.primary;
            case 'glass':
                return theme.text;
            default:
                return theme.onPrimary;
        }
    };

    const getIconSize = (): number => {
        switch (size) {
            case 'small': return 16;
            case 'large': return 24;
            default: return 20;
        }
    };

    const getFontSize = (): number => {
        switch (size) {
            case 'small': return FontSize.sm;
            case 'large': return FontSize.lg;
            default: return FontSize.md;
        }
    };

    // ===========================================
    // RENDER CONTENT
    // ===========================================

    const renderContent = () => {
        const textColor = getTextColor();
        const iconSize = getIconSize();
        const fontSize = getFontSize();

        if (loading) {
            return <ActivityIndicator size="small" color={textColor} />;
        }

        return (
            <>
                {icon && iconPosition === 'left' && (
                    <Ionicons name={icon} size={iconSize} color={textColor} />
                )}
                {title && (
                    <Text
                        style={[
                            styles.text,
                            { color: textColor, fontSize },
                            textStyle,
                        ]}
                    >
                        {title}
                    </Text>
                )}
                {icon && iconPosition === 'right' && (
                    <Ionicons name={icon} size={iconSize} color={textColor} />
                )}
            </>
        );
    };

    // ===========================================
    // RENDER
    // ===========================================

    const buttonStyle = getButtonStyle();

    if (variant === 'gradient' && !isDisabled) {
        return (
            <TouchableWithoutFeedback
                onPress={handlePress}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                accessibilityLabel={accessibilityLabel ?? title}
                accessibilityHint={accessibilityHint}
                accessibilityRole="button"
                accessibilityState={{ disabled: isDisabled }}
            >
                <Animated.View style={[animatedScale, fullWidth && { width: '100%' }]}>
                    <LinearGradient
                        colors={[...Gradients.primary]}
                        start={{ x: 0, y: 0.5 }}
                        end={{ x: 1, y: 0.5 }}
                        style={[
                            buttonStyle,
                            { backgroundColor: undefined },
                            Shadows.md,
                            style,
                        ]}
                    >
                        {renderContent()}
                    </LinearGradient>
                </Animated.View>
            </TouchableWithoutFeedback>
        );
    }

    return (
        <TouchableWithoutFeedback
            onPress={handlePress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            accessibilityLabel={accessibilityLabel ?? title}
            accessibilityHint={accessibilityHint}
            accessibilityRole="button"
            accessibilityState={{ disabled: isDisabled }}
        >
            <Animated.View
                style={[
                    buttonStyle,
                    animatedScale,
                    style,
                ]}
            >
                {renderContent()}
            </Animated.View>
        </TouchableWithoutFeedback>
    );
};

const styles = StyleSheet.create({
    text: {
        fontWeight: '600',
    },
});

export default React.memo(AnimatedButton);
