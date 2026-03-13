/**
 * GradientHeader — Reusable gradient header with decorative blobs
 *
 * Consolidates the repeated gradient header pattern from
 * ShoppingScreen, ShoppingListDetailScreen, PlanningScreen, HomeScreen.
 */

import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../contexts/ThemeContext';
import { SemanticSpacing, Gradients } from '../constants/theme';

interface GradientHeaderProps {
    children: React.ReactNode;
    /** Use theme.primary→secondary gradient (default) or Gradients.primary */
    useGradientPreset?: boolean;
    style?: ViewStyle;
}

const GradientHeader: React.FC<GradientHeaderProps> = ({
    children,
    useGradientPreset = false,
    style,
}) => {
    const { theme } = useTheme();
    const insets = useSafeAreaInsets();

    const colors = useGradientPreset
        ? ([...Gradients.primary] as [string, string, ...string[]])
        : ([theme.primary, theme.secondary] as [string, string]);

    return (
        <View style={[styles.container, style]}>
            <LinearGradient
                colors={colors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.gradient, { paddingTop: insets.top + 20 }]}
            >
                <View style={styles.blob1} />
                <View style={styles.blob2} />
                {children}
            </LinearGradient>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        marginBottom: 0,
    },
    gradient: {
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
});

export default React.memo(GradientHeader);
