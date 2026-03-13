/**
 * EmptyStateCard — Reusable empty state with icon, title, and message
 *
 * Consolidates the repeated empty state pattern from
 * ShoppingScreen, ShoppingListDetailScreen, StockScreen, RecipesScreen.
 */

import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import Typography from './Typography';
import { Spacing } from '../constants/theme';

interface EmptyStateCardProps {
    icon: keyof typeof Ionicons.glyphMap;
    title: string;
    message?: string;
    iconSize?: number;
    iconColor?: string;
    style?: ViewStyle;
    children?: React.ReactNode;
}

const EmptyStateCard: React.FC<EmptyStateCardProps> = ({
    icon,
    title,
    message,
    iconSize = 64,
    iconColor,
    style,
    children,
}) => {
    const { theme } = useTheme();
    const color = iconColor ?? theme.textLight;

    return (
        <View style={[styles.container, style]}>
            <Ionicons name={icon} size={iconSize} color={color} />
            <Typography variant="heading" style={styles.title}>{title}</Typography>
            {message && (
                <Typography variant="body" color={theme.textSecondary} align="center">
                    {message}
                </Typography>
            )}
            {children}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        paddingVertical: Spacing.xxl,
    },
    title: {
        marginTop: Spacing.md,
        marginBottom: Spacing.sm,
    },
});

export default React.memo(EmptyStateCard);
