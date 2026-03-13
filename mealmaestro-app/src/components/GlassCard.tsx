/**
 * GlassCard - Composant carte avec effet glassmorphism
 *
 * Utilisable pour des cartes flottantes avec effet de transparence et blur.
 * Supporte les thèmes light/dark automatiquement.
 *
 * @example
 * <GlassCard>
 *   <Text>Contenu de la carte</Text>
 * </GlassCard>
 */

import React, { ReactNode } from 'react';
import { View, StyleSheet, ViewStyle, Platform, StyleProp } from 'react-native';
import { BlurView } from 'expo-blur';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useTheme } from '../contexts/ThemeContext';
import { BorderRadius, Shadows, Spacing } from '../constants/theme';

interface GlassCardProps {
    children: ReactNode;
    style?: StyleProp<ViewStyle>;
    /** Intensité du blur (1-100), défaut: 20 */
    intensity?: number;
    /** Animation d'entrée */
    animated?: boolean;
    /** Direction de l'animation */
    animationDirection?: 'up' | 'down';
    /** Délai de l'animation en ms */
    animationDelay?: number;
    /** Padding interne */
    padding?: keyof typeof Spacing;
    /** Border radius */
    radius?: keyof typeof BorderRadius;
    /** Afficher la bordure */
    bordered?: boolean;
    /** Style de l'ombre */
    shadow?: 'none' | 'sm' | 'md' | 'lg';
    /** Props d'accessibilité */
    accessibilityLabel?: string;
    accessibilityRole?: 'none' | 'button' | 'link' | 'menu' | 'menuitem' | 'text';
}

const GlassCard: React.FC<GlassCardProps> = ({
    children,
    style,
    intensity = 20,
    animated = false,
    animationDirection = 'up',
    animationDelay = 0,
    padding = 'md',
    radius = 'lg',
    bordered = true,
    shadow = 'md',
    accessibilityLabel,
    accessibilityRole,
}) => {
    const { theme, isDark } = useTheme();

    const containerStyle: ViewStyle = {
        borderRadius: BorderRadius[radius],
        overflow: 'hidden',
        ...(shadow !== 'none' && Shadows[shadow]),
    };

    const innerStyle: ViewStyle = {
        padding: Spacing[padding],
        borderRadius: BorderRadius[radius],
        borderWidth: bordered ? 1 : 0,
        borderColor: theme.glassBorder,
    };

    // Sur web, le BlurView ne fonctionne pas bien, on utilise un fallback
    const isWeb = Platform.OS === 'web';

    const content = (
        <View
            style={[containerStyle, style]}
            accessibilityLabel={accessibilityLabel}
            accessibilityRole={accessibilityRole}
        >
            {isWeb ? (
                // Fallback pour web - pas de blur, juste semi-transparent
                <View
                    style={[
                        innerStyle,
                        {
                            backgroundColor: isDark
                                ? 'rgba(26, 26, 46, 0.9)'
                                : 'rgba(255, 255, 255, 0.9)',
                        },
                    ]}
                >
                    {children}
                </View>
            ) : (
                <BlurView
                    intensity={intensity}
                    tint={isDark ? 'dark' : 'light'}
                    style={[innerStyle, styles.blur]}
                >
                    {children}
                </BlurView>
            )}
        </View>
    );

    if (animated) {
        const entering = animationDirection === 'up'
            ? FadeInUp.delay(animationDelay).duration(280)
            : FadeInDown.delay(animationDelay).duration(280);

        return (
            <Animated.View entering={entering}>
                {content}
            </Animated.View>
        );
    }

    return content;
};

const styles = StyleSheet.create({
    blur: {
        flex: 1,
    },
});

export default React.memo(GlassCard);
