/**
 * GradientBackground - Fond dégradé pour headers et sections
 * 
 * Utilise expo-linear-gradient pour créer des dégradés fluides.
 * Peut être animé ou statique.
 * 
 * @example
 * <GradientBackground preset="primary">
 *   <Text style={{ color: '#FFF' }}>Header content</Text>
 * </GradientBackground>
 */

import React, { ReactNode } from 'react';
import { StyleSheet, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, withRepeat, withTiming, useSharedValue, withSequence } from 'react-native-reanimated';
import { Gradients } from '../constants/theme';

// Créer un LinearGradient animé
const AnimatedLinearGradient = Animated.createAnimatedComponent(LinearGradient);

type GradientPreset = keyof typeof Gradients;

interface GradientBackgroundProps {
    children?: ReactNode;
    /** Preset de couleurs prédéfini */
    preset?: GradientPreset;
    /** Couleurs personnalisées (override preset) */
    colors?: readonly string[];
    /** Style du container */
    style?: ViewStyle;
    /** Direction du dégradé */
    direction?: 'vertical' | 'horizontal' | 'diagonal' | 'diagonalReverse';
    /** Animation subtile du dégradé */
    animated?: boolean;
    /** Durée du cycle d'animation en ms */
    animationDuration?: number;
}

const GradientBackground: React.FC<GradientBackgroundProps> = ({
    children,
    preset = 'primary',
    colors,
    style,
    direction = 'horizontal',
    animated = false,
    animationDuration = 3000,
}) => {
    const gradientColors = (colors ?? Gradients[preset]) as [string, string, ...string[]];

    // Calcul des points de départ/fin selon la direction
    const getDirectionPoints = () => {
        switch (direction) {
            case 'vertical':
                return { start: { x: 0.5, y: 0 }, end: { x: 0.5, y: 1 } };
            case 'horizontal':
                return { start: { x: 0, y: 0.5 }, end: { x: 1, y: 0.5 } };
            case 'diagonal':
                return { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } };
            case 'diagonalReverse':
                return { start: { x: 1, y: 0 }, end: { x: 0, y: 1 } };
            default:
                return { start: { x: 0, y: 0.5 }, end: { x: 1, y: 0.5 } };
        }
    };

    const { start, end } = getDirectionPoints();

    // Animation subtile (shift des couleurs)
    const progress = useSharedValue(0);

    React.useEffect(() => {
        if (animated) {
            progress.value = withRepeat(
                withSequence(
                    withTiming(1, { duration: animationDuration }),
                    withTiming(0, { duration: animationDuration })
                ),
                -1, // Répéter indéfiniment
                false
            );
        }
    }, [animated, animationDuration]);

    const animatedStyle = useAnimatedStyle(() => {
        if (!animated) return {};
        return {
            opacity: 0.9 + (progress.value * 0.1), // Subtle pulse
        };
    });

    if (animated) {
        return (
            <AnimatedLinearGradient
                colors={gradientColors}
                start={start}
                end={end}
                style={[styles.container, style, animatedStyle]}
            >
                {children}
            </AnimatedLinearGradient>
        );
    }

    return (
        <LinearGradient
            colors={gradientColors}
            start={start}
            end={end}
            style={[styles.container, style]}
        >
            {children}
        </LinearGradient>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
});

export default GradientBackground;
