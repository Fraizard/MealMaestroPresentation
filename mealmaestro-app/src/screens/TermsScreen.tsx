import React from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Platform } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Spacing, BorderRadius, Shadows, SemanticSpacing } from '../constants/theme';
import { useTheme } from '../contexts';
import { Typography } from '../components';
import { RootStackParamList } from '../navigation/MainNavigator';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const SECTIONS = [
    {
        title: '1. Introduction',
        content:
            'Bienvenue sur MealMaestro. En utilisant cette application, vous acceptez les présentes conditions d\'utilisation. MealMaestro est une application de planification de repas et de gestion alimentaire destinée à un usage personnel et familial.'
    },
    {
        title: '2. Utilisation du service',
        content:
            'Vous vous engagez à utiliser MealMaestro de manière conforme aux lois en vigueur. Vous êtes responsable de la confidentialité de vos identifiants de connexion. Toute utilisation abusive, automatisée ou détournée du service pourra entraîner la suspension de votre compte.'
    },
    {
        title: '3. Données personnelles',
        content:
            'MealMaestro collecte et traite vos données personnelles (profil, préférences alimentaires, historique de repas) dans le seul but de fournir le service. Vos données ne sont pas vendues à des tiers. Vous pouvez demander la suppression de vos données à tout moment en nous contactant via le formulaire de support.'
    },
    {
        title: '4. Propriété intellectuelle',
        content:
            'L\'ensemble du contenu de l\'application (design, code, textes, images) est protégé par le droit d\'auteur. Les recettes générées par l\'IA sont mises à votre disposition pour un usage personnel. Vous ne pouvez pas reproduire ou redistribuer le contenu de l\'application à des fins commerciales.'
    },
    {
        title: '5. Limitation de responsabilité',
        content:
            'MealMaestro fournit des suggestions de repas et des informations nutritionnelles à titre indicatif. Ces informations ne constituent pas un avis médical ou diététique. En cas d\'allergie ou de régime alimentaire spécifique, consultez un professionnel de santé. MealMaestro ne saurait être tenu responsable de tout dommage résultant de l\'utilisation des suggestions fournies.'
    },
    {
        title: '6. Contact',
        content:
            'Pour toute question relative aux présentes conditions, vous pouvez nous contacter via le formulaire de contact disponible dans l\'application, section Aide & Support > Nous contacter.'
    },
    {
        title: '7. Modifications',
        content:
            'MealMaestro se réserve le droit de modifier les présentes conditions à tout moment. Les utilisateurs seront informés des changements significatifs via une notification dans l\'application. L\'utilisation continue du service après modification vaut acceptation des nouvelles conditions.\n\nDernière mise à jour : février 2026.'
    }
];

const TermsScreen = () => {
    const navigation = useNavigation<NavigationProp>();
    const { theme } = useTheme();

    return (
        <View style={[styles.container, { backgroundColor: theme.background }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={styles.backButton}
                    accessibilityLabel="Retour"
                    accessibilityRole="button"
                >
                    <Ionicons name="arrow-back" size={24} color={theme.text} />
                </TouchableOpacity>
                <Typography variant="heading" color={theme.text}>Conditions d'utilisation</Typography>
                <View style={styles.headerSpacer} />
            </View>

            <ScrollView
                contentContainerStyle={[styles.scrollContent, { paddingHorizontal: SemanticSpacing.ScreenPadding }]}
                showsVerticalScrollIndicator={false}
            >
                {SECTIONS.map((section, index) => (
                    <Animated.View
                        key={index}
                        entering={FadeInDown.delay(index * 60).duration(280)}
                        style={[styles.sectionCard, { backgroundColor: theme.surface, ...Shadows.sm }]}
                    >
                        <Typography variant="subheading" color={theme.text} style={styles.sectionTitle}>
                            {section.title}
                        </Typography>
                        <Typography variant="body" color={theme.textSecondary} style={styles.sectionContent}>
                            {section.content}
                        </Typography>
                    </Animated.View>
                ))}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: Platform.OS === 'ios' ? 60 : 40,
        paddingBottom: Spacing.md,
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        borderBottomWidth: 1,
    },
    backButton: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerSpacer: {
        width: 40,
    },
    scrollContent: {
        paddingTop: Spacing.lg,
        paddingBottom: 100,
    },
    sectionCard: {
        borderRadius: BorderRadius.xl,
        padding: Spacing.lg,
        marginBottom: Spacing.md,
    },
    sectionTitle: {
        fontWeight: '600',
        marginBottom: Spacing.sm,
    },
    sectionContent: {
        lineHeight: 22,
    },
});

export default TermsScreen;
