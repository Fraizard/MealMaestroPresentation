import React, { useState, useEffect, useCallback } from 'react';
import {
    View, StyleSheet, FlatList, TextInput, TouchableOpacity,
    ActivityIndicator, Platform
} from 'react-native';
import Animated, {
    FadeInDown, useSharedValue, useAnimatedStyle, withTiming
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Spacing, BorderRadius, Shadows, SemanticSpacing } from '../constants/theme';
import { useTheme } from '../contexts';
import { Typography } from '../components';
import { supportService, FaqCategory, FaqItem } from '../services';
import { logger } from '../utils/logger';
import { RootStackParamList } from '../navigation/MainNavigator';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const AccordionItem = ({ item, theme }: { item: FaqItem; theme: any }) => {
    const [expanded, setExpanded] = useState(false);
    const height = useSharedValue(0);
    const rotation = useSharedValue(0);

    const toggleExpand = () => {
        const next = !expanded;
        setExpanded(next);
        height.value = withTiming(next ? 1 : 0, { duration: 300 });
        rotation.value = withTiming(next ? 1 : 0, { duration: 300 });
    };

    const animatedBodyStyle = useAnimatedStyle(() => ({
        maxHeight: height.value * 500,
        opacity: height.value,
        overflow: 'hidden' as const,
    }));

    const animatedChevronStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${rotation.value * 180}deg` }],
    }));

    return (
        <View style={[styles.accordionItem, { borderBottomColor: theme.border }]}>
            <TouchableOpacity
                style={styles.accordionHeader}
                onPress={toggleExpand}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={item.question}
                accessibilityState={{ expanded }}
            >
                <Typography variant="body" color={theme.text} style={styles.questionText}>
                    {item.question}
                </Typography>
                <Animated.View style={animatedChevronStyle}>
                    <Ionicons name="chevron-down" size={20} color={theme.textSecondary} />
                </Animated.View>
            </TouchableOpacity>
            <Animated.View style={animatedBodyStyle}>
                <View style={styles.answerContainer}>
                    <Typography variant="body" color={theme.textSecondary} style={styles.answerText}>
                        {item.answer}
                    </Typography>
                </View>
            </Animated.View>
        </View>
    );
};

const HelpCenterScreen = () => {
    const navigation = useNavigation<NavigationProp>();
    const { theme } = useTheme();
    const [categories, setCategories] = useState<FaqCategory[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [search, setSearch] = useState('');

    const loadFaq = useCallback(async () => {
        setLoading(true);
        setError(false);
        try {
            const data = await supportService.getFaq();
            setCategories(data);
        } catch (err) {
            logger.error('Error loading FAQ:', err);
            setError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadFaq();
    }, [loadFaq]);

    const filteredCategories = categories.map(cat => {
        if (!search.trim()) return cat;
        const query = search.toLowerCase();
        const filteredItems = cat.items.filter(
            item =>
                item.question.toLowerCase().includes(query) ||
                item.answer.toLowerCase().includes(query)
        );
        return { ...cat, items: filteredItems };
    }).filter(cat => cat.items.length > 0);

    const renderCategory = ({ item: category, index }: { item: FaqCategory; index: number }) => (
        <Animated.View
            entering={FadeInDown.delay(index * 80).duration(280)}
            style={[styles.categoryCard, { backgroundColor: theme.surface, ...Shadows.sm }]}
        >
            <View style={styles.categoryHeader}>
                <View style={[styles.categoryIconContainer, { backgroundColor: theme.primary + '15' }]}>
                    <Ionicons name={category.icon as any} size={22} color={theme.primary} />
                </View>
                <Typography variant="subheading" color={theme.text}>
                    {category.title}
                </Typography>
            </View>
            {category.items.map(item => (
                <AccordionItem key={item.id} item={item} theme={theme} />
            ))}
        </Animated.View>
    );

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
                <Typography variant="heading" color={theme.text}>Centre d'aide</Typography>
                <View style={styles.headerSpacer} />
            </View>

            {/* Search */}
            <View style={[styles.searchContainer, { paddingHorizontal: SemanticSpacing.ScreenPadding }]}>
                <View style={[styles.searchBar, { backgroundColor: theme.surface, ...Shadows.sm }]}>
                    <Ionicons name="search" size={20} color={theme.textSecondary} />
                    <TextInput
                        style={[styles.searchInput, { color: theme.text }]}
                        placeholder="Rechercher une question..."
                        placeholderTextColor={theme.textSecondary}
                        value={search}
                        onChangeText={setSearch}
                        accessibilityLabel="Rechercher dans la FAQ"
                    />
                    {search.length > 0 && (
                        <TouchableOpacity onPress={() => setSearch('')} accessibilityLabel="Effacer la recherche">
                            <Ionicons name="close-circle" size={20} color={theme.textSecondary} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* Content */}
            {loading ? (
                <View style={styles.centerContainer}>
                    <ActivityIndicator size="large" color={theme.primary} />
                    <Typography variant="body" color={theme.textSecondary} style={{ marginTop: Spacing.md }}>
                        Chargement...
                    </Typography>
                </View>
            ) : error ? (
                <View style={styles.centerContainer}>
                    <Ionicons name="cloud-offline-outline" size={48} color={theme.textSecondary} />
                    <Typography variant="body" color={theme.textSecondary} style={{ marginTop: Spacing.md }}>
                        Impossible de charger la FAQ
                    </Typography>
                    <TouchableOpacity
                        onPress={loadFaq}
                        style={[styles.retryButton, { backgroundColor: theme.primary }]}
                    >
                        <Typography variant="body" color="#FFF">Réessayer</Typography>
                    </TouchableOpacity>
                </View>
            ) : filteredCategories.length === 0 ? (
                <View style={styles.centerContainer}>
                    <Ionicons name="search-outline" size={48} color={theme.textSecondary} />
                    <Typography variant="body" color={theme.textSecondary} style={{ marginTop: Spacing.md }}>
                        Aucun résultat pour "{search}"
                    </Typography>
                </View>
            ) : (
                <FlatList
                    data={filteredCategories}
                    keyExtractor={item => item.id}
                    renderItem={renderCategory}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                />
            )}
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
    searchContainer: {
        paddingVertical: Spacing.md,
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.xl,
        gap: Spacing.sm,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        paddingVertical: Platform.OS === 'ios' ? Spacing.xs : 0,
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: SemanticSpacing.ScreenPadding,
    },
    retryButton: {
        marginTop: Spacing.lg,
        paddingHorizontal: Spacing.xl,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.xl,
    },
    listContent: {
        paddingHorizontal: SemanticSpacing.ScreenPadding,
        paddingBottom: 100,
    },
    categoryCard: {
        borderRadius: BorderRadius.xl,
        marginBottom: Spacing.lg,
        overflow: 'hidden',
    },
    categoryHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        gap: Spacing.md,
    },
    categoryIconContainer: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    accordionItem: {
        borderBottomWidth: 0.5,
    },
    accordionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.md,
        gap: Spacing.sm,
    },
    questionText: {
        flex: 1,
        fontWeight: '500',
    },
    answerContainer: {
        paddingHorizontal: Spacing.md,
        paddingBottom: Spacing.md,
    },
    answerText: {
        lineHeight: 22,
    },
});

export default HelpCenterScreen;
