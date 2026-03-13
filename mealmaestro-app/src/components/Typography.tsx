/**
 * Typography - Composant texte unifié du Design System
 *
 * Variants pré-configurées avec FontFamily Inter, taille, poids et line-height.
 * Couleur automatique via theme, accessibilityRole="header" pour les titres.
 *
 * @example
 * <Typography variant="heading">Mon titre</Typography>
 * <Typography variant="body" color={theme.textSecondary}>Description</Typography>
 */

import React, { ReactNode } from 'react';
import { Text, TextStyle, StyleSheet, TextProps } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import { FontFamily, FontSize, FontWeight, LineHeight } from '../constants/theme';

export type TypographyVariant =
    | 'display'
    | 'hero'
    | 'title'
    | 'heading'
    | 'subheading'
    | 'body'
    | 'bodySmall'
    | 'caption'
    | 'label';

interface TypographyProps extends Omit<TextProps, 'style'> {
    variant?: TypographyVariant;
    color?: string;
    align?: 'auto' | 'left' | 'center' | 'right';
    style?: TextStyle | TextStyle[];
    children: ReactNode;
}

const variantStyles: Record<TypographyVariant, TextStyle> = {
    display: {
        fontSize: FontSize.display,
        fontFamily: FontFamily.bold,
        fontWeight: FontWeight.bold,
        lineHeight: FontSize.display * LineHeight.tight,
    },
    hero: {
        fontSize: FontSize.hero,
        fontFamily: FontFamily.bold,
        fontWeight: FontWeight.bold,
        lineHeight: FontSize.hero * LineHeight.tight,
    },
    title: {
        fontSize: FontSize.title,
        fontFamily: FontFamily.bold,
        fontWeight: FontWeight.bold,
        lineHeight: FontSize.title * LineHeight.tight,
    },
    heading: {
        fontSize: FontSize.xl,
        fontFamily: FontFamily.semibold,
        fontWeight: FontWeight.semibold,
        lineHeight: FontSize.xl * LineHeight.normal,
    },
    subheading: {
        fontSize: FontSize.lg,
        fontFamily: FontFamily.semibold,
        fontWeight: FontWeight.semibold,
        lineHeight: FontSize.lg * LineHeight.normal,
    },
    body: {
        fontSize: FontSize.md,
        fontFamily: FontFamily.regular,
        fontWeight: FontWeight.normal,
        lineHeight: FontSize.md * LineHeight.normal,
    },
    bodySmall: {
        fontSize: FontSize.sm,
        fontFamily: FontFamily.regular,
        fontWeight: FontWeight.normal,
        lineHeight: FontSize.sm * LineHeight.normal,
    },
    caption: {
        fontSize: FontSize.xs,
        fontFamily: FontFamily.regular,
        fontWeight: FontWeight.normal,
        lineHeight: FontSize.xs * LineHeight.normal,
    },
    label: {
        fontSize: FontSize.sm,
        fontFamily: FontFamily.medium,
        fontWeight: FontWeight.medium,
        lineHeight: FontSize.sm * LineHeight.normal,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
};

const headerVariants = new Set<TypographyVariant>([
    'display', 'hero', 'title', 'heading', 'subheading',
]);

const Typography: React.FC<TypographyProps> = ({
    variant = 'body',
    color,
    align,
    style,
    children,
    ...textProps
}) => {
    const { theme } = useTheme();

    const isHeader = headerVariants.has(variant);
    const resolvedColor = color ?? theme.text;

    return (
        <Text
            {...textProps}
            accessibilityRole={isHeader ? 'header' : undefined}
            style={[
                variantStyles[variant],
                { color: resolvedColor },
                align ? { textAlign: align } : undefined,
                style,
            ]}
        >
            {children}
        </Text>
    );
};

export default Typography;
