/**
 * LoginScreen - Écran de connexion MealMaestro
 *
 * @updated 2026-02-08 - Phase 4: Typography, SemanticSpacing, theme tokens, borderRadius 24
 */

import React, { useState } from 'react';
import {
    View, StyleSheet, TouchableOpacity,
    Image, ActivityIndicator, Platform
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, SlideInRight, SlideOutLeft, Easing } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import * as Google from 'expo-auth-session/providers/google';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, BorderRadius, Gradients, Shadows, SemanticSpacing } from '../constants/theme';
import { useAuthStore } from '../stores';
import { useTheme } from '../contexts/ThemeContext';
import { Typography } from '../components';
import { logger } from '../utils/logger';

WebBrowser.maybeCompleteAuthSession();

const LoginScreen = () => {
    const { theme, isDark } = useTheme();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { loginWithGoogle } = useAuthStore();
    const [activeFeatureIndex, setActiveFeatureIndex] = useState(0);

    const features = [
        { icon: 'book-outline' as const, text: 'Gérez vos recettes', subtext: 'Organisez vos créations culinaires' },
        { icon: 'calendar-outline' as const, text: 'Planifiez vos repas', subtext: 'La semaine en un coup d\'œil' },
        { icon: 'cart-outline' as const, text: 'Listes de courses auto', subtext: 'Générez vos courses en un clic' },
    ];

    React.useEffect(() => {
        const interval = setInterval(() => {
            setActiveFeatureIndex((prev) => (prev + 1) % features.length);
        }, 4000);
        return () => clearInterval(interval);
    }, []);

    // Configuration Google Sign-In
    React.useEffect(() => {
        if (Platform.OS !== 'web') {
            GoogleSignin.configure({
                webClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID,
            });
        }
    }, []);

    // Hook web uniquement
    const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
        clientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID,
    });

    React.useEffect(() => {
        if (response?.type === 'success') {
            handleGoogleResponse(response.params.id_token);
        }
    }, [response]);

    const handleGoogleResponse = async (idToken: string) => {
        try {
            setLoading(true);
            setError(null);
            await loginWithGoogle(idToken);
        } catch (err: any) {
            logger.error('Login error:', err);
            setError(err.response?.data?.error?.message || 'Erreur de connexion');
        } finally {
            setLoading(false);
        }
    };

    const handleGoogleLogin = async () => {
        try {
            setError(null);
            if (Platform.OS !== 'web') {
                await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                // Native Flow
                try {
                    await GoogleSignin.hasPlayServices();
                    const response = await GoogleSignin.signIn();
                    if (response.data?.idToken) {
                        await handleGoogleResponse(response.data.idToken);
                    } else {
                        // Si pas de data.idToken, c'est peut-être une annulation ou une erreur silencieuse
                        // Dans la v13+, l'annulation ne throw plus forcément, on vérifie response.type
                        if (response.type === 'cancelled') {
                            // User cancelled
                        } else {
                            throw new Error('No ID token present');
                        }
                    }
                } catch (error: any) {
                    if (error.code === statusCodes.SIGN_IN_CANCELLED) {
                        // user cancelled
                    } else if (error.code === statusCodes.IN_PROGRESS) {
                        // operation (e.g. sign in) is in progress already
                    } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
                        setError('Google Play Services non disponible');
                    } else {
                        logger.error('Google Sign-In Error', error);
                        setError('Erreur Google Sign-In: ' + error.message);
                    }
                }
            } else {
                // Web Flow
                await promptAsync();
            }
        } catch (err) {
            logger.error('Prompt error:', err);
            setError('Impossible de lancer la connexion Google');
        }
    };

    const activeFeature = features[activeFeatureIndex];

    return (
        <LinearGradient
            colors={isDark ? ['#1A1A2E', '#252542'] : [...Gradients.primary] as [string, string, ...string[]]}
            style={styles.container}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
        >
            {/* Décoration d'arrière-plan */}
            <Animated.View entering={FadeIn.duration(800)} style={styles.backgroundDecoration} importantForAccessibility="no">
                <View style={[styles.blob1, { backgroundColor: isDark ? theme.primary + '10' : 'rgba(255,255,255,0.1)' }]} />
                <View style={[styles.blob2, { backgroundColor: isDark ? theme.secondary + '10' : 'rgba(255,255,255,0.1)' }]} />
            </Animated.View>

            <View style={styles.content}>
                {/* Logo Section - Top */}
                <View style={styles.topSection}>
                    <Animated.View
                        entering={FadeIn.duration(800).delay(200)}
                        style={[styles.logoContainer, { backgroundColor: theme.surface, ...Shadows.lg }]}
                    >
                        <Ionicons name="restaurant" size={60} color={theme.primary} />
                    </Animated.View>

                    <Animated.View entering={FadeInDown.delay(400).duration(800)}>
                        <Typography variant="display" align="center" color="#FFF" style={styles.appTitle}>
                            MealMaestro
                        </Typography>
                    </Animated.View>
                </View>

                {/* Feature Carousel - Middle */}
                <View style={styles.carouselSection}>
                    <Animated.View
                        key={activeFeatureIndex} // Key change triggers animation
                        entering={SlideInRight.duration(400)}
                        exiting={SlideOutLeft.duration(400)}
                        style={styles.featureHighlight}
                    >
                        <View style={[styles.iconCircle, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                            <Ionicons name={activeFeature.icon} size={48} color="#FFF" />
                        </View>
                        <Typography variant="title" align="center" color="#FFF" style={styles.featureTitle}>
                            {activeFeature.text}
                        </Typography>
                        <Typography variant="body" align="center" color="rgba(255,255,255,0.9)" style={styles.featureSubtext}>
                            {activeFeature.subtext}
                        </Typography>
                    </Animated.View>

                    <View style={styles.paginationDots}>
                        {features.map((_, index) => (
                            <View
                                key={index}
                                style={[
                                    styles.dot,
                                    {
                                        backgroundColor: index === activeFeatureIndex ? '#FFF' : 'rgba(255,255,255,0.3)',
                                        width: index === activeFeatureIndex ? 24 : 8
                                    }
                                ]}
                            />
                        ))}
                    </View>
                </View>

                {/* Actions - Bottom */}
                <View style={styles.bottomSection}>
                    {error && (
                        <Animated.View entering={FadeIn} style={[styles.errorContainer, { backgroundColor: 'rgba(220, 38, 38, 0.9)' }]}>
                            <Ionicons name="alert-circle" size={20} color="#FFF" />
                            <Typography variant="bodySmall" color="#FFF" style={{ marginLeft: Spacing.sm, flex: 1 }}>
                                {error}
                            </Typography>
                        </Animated.View>
                    )}

                    <TouchableOpacity
                        style={[styles.googleButton, { backgroundColor: theme.surface, ...Shadows.lg }]}
                        onPress={handleGoogleLogin}
                        disabled={loading}
                        activeOpacity={0.9}
                    >
                        {loading ? (
                            <ActivityIndicator color={theme.primary} />
                        ) : (
                            <>
                                <Image
                                    source={{ uri: 'https://www.google.com/favicon.ico' }}
                                    style={styles.googleIcon}
                                />
                                <Typography variant="body" style={{ fontWeight: '600', color: theme.text }}>
                                    Continuer avec Google
                                </Typography>
                            </>
                        )}
                    </TouchableOpacity>
                </View>
            </View>
        </LinearGradient>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    backgroundDecoration: {
        ...StyleSheet.absoluteFillObject,
        overflow: 'hidden',
    },
    blob1: {
        position: 'absolute',
        top: -100,
        right: -100,
        width: 400,
        height: 400,
        borderRadius: 200,
    },
    blob2: {
        position: 'absolute',
        bottom: -50,
        left: -100,
        width: 300,
        height: 300,
        borderRadius: 150,
    },
    content: {
        flex: 1,
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        paddingTop: Platform.OS === 'ios' ? 60 : 40,
        paddingBottom: 40,
        justifyContent: 'space-between',
    },
    topSection: {
        alignItems: 'center',
        flex: 0.3,
        justifyContent: 'center',
    },
    logoContainer: {
        width: 100,
        height: 100,
        borderRadius: 50,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: Spacing.lg,
    },
    appTitle: {
        fontWeight: 'bold',
        textShadowColor: 'rgba(0,0,0,0.1)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 10,
    },
    carouselSection: {
        flex: 0.4,
        justifyContent: 'center',
        alignItems: 'center',
        width: '100%',
    },
    featureHighlight: {
        alignItems: 'center',
        width: '100%',
        paddingHorizontal: Spacing.md,
    },
    iconCircle: {
        width: 80,
        height: 80,
        borderRadius: 40,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: Spacing.lg,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.3)',
    },
    featureTitle: {
        fontSize: 28,
        fontWeight: '700',
        marginBottom: Spacing.sm,
        textShadowColor: 'rgba(0,0,0,0.1)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 4,
    },
    featureSubtext: {
        fontSize: 16,
        maxWidth: 300,
        lineHeight: 24,
    },
    paginationDots: {
        flexDirection: 'row',
        marginTop: Spacing.xl,
        gap: 8,
    },
    dot: {
        height: 8,
        borderRadius: 4,
    },
    bottomSection: {
        flex: 0.3,
        justifyContent: 'flex-end',
        width: '100%',
        maxWidth: 400,
        alignSelf: 'center',
    },
    errorContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        borderRadius: BorderRadius.lg,
        marginBottom: Spacing.lg,
    },
    googleButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        height: 56,
        borderRadius: BorderRadius.xl, // Pill shape
        width: '100%',
        marginBottom: Spacing.lg,
    },
    googleIcon: {
        width: 24,
        height: 24,
        marginRight: Spacing.md,
    },
    devButton: {
        alignItems: 'center',
        padding: Spacing.sm,
    },
});

export default LoginScreen;
