import React, { useState } from 'react';
import {
    View, StyleSheet, Modal, TouchableOpacity, ScrollView,
    ActivityIndicator, Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Spacing, BorderRadius, Shadows } from '../constants';
import Typography from './Typography';
import { useTheme } from '../contexts/ThemeContext';
import * as Haptics from 'expo-haptics';

const MEAL_LABELS: Record<string, string> = {
    breakfast: 'Petit-déj.',
    lunch: 'Déjeuner',
    snack: 'Collation',
    dinner: 'Dîner',
};

interface AIResultModalProps {
    visible: boolean;
    generatedData: any;
    onAccept: () => Promise<void>;
    onDecline: () => void;
}

const AIResultModal: React.FC<AIResultModalProps> = ({
    visible,
    generatedData,
    onAccept,
    onDecline,
}) => {
    const { theme, isDark } = useTheme();
    const [applying, setApplying] = useState(false);
    const planning: any[] = generatedData?.planning || [];

    const handleAccept = async () => {
        if (applying) return;
        if (Platform.OS !== 'web') {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        setApplying(true);
        try {
            await onAccept();
        } finally {
            setApplying(false);
        }
    };

    const handleDecline = () => {
        if (Platform.OS !== 'web') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
        onDecline();
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={handleDecline}
        >
            <View style={styles.overlay}>
                {Platform.OS === 'ios' ? (
                    <BlurView intensity={20} style={StyleSheet.absoluteFill} tint={isDark ? 'dark' : 'light'} />
                ) : (
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.5)' }]} />
                )}

                <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    {/* Header gradient */}
                    <LinearGradient
                        colors={isDark ? ['#6B4EFF', '#9F7AEA'] : ['#8B5CF6', '#D8B4FE']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.header}
                    >
                        <View style={styles.iconBadge}>
                            <Ionicons name="sparkles" size={24} color="#FFF" />
                        </View>
                        <Typography variant="heading" color="#FFF" style={{ marginTop: 10, fontWeight: '700' }}>
                            Planning généré !
                        </Typography>
                        <Typography variant="caption" color="rgba(255,255,255,0.85)" align="center" style={{ marginTop: 4 }}>
                            {planning.length} jour{planning.length > 1 ? 's' : ''} · Voulez-vous l'appliquer ?
                        </Typography>
                    </LinearGradient>

                    {/* Aperçu de la semaine */}
                    <ScrollView
                        style={styles.scroll}
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={false}
                    >
                        {planning.map((day: any, index: number) => (
                            <View
                                key={day.date || index}
                                style={[styles.dayRow, { borderBottomColor: theme.border }]}
                            >
                                <Typography
                                    variant="subheading"
                                    style={{ fontWeight: '700', width: 76 }}
                                    color={theme.text}
                                    numberOfLines={1}
                                >
                                    {day.day_name || day.day || `Jour ${index + 1}`}
                                </Typography>
                                <View style={{ flex: 1, gap: 3 }}>
                                    {Object.entries(day.meals || {}).map(([type, meal]: [string, any]) => (
                                        <View key={type} style={styles.mealRow}>
                                            <Typography
                                                variant="caption"
                                                color={theme.textSecondary}
                                                style={{ width: 70 }}
                                            >
                                                {MEAL_LABELS[type] || type}
                                            </Typography>
                                            <Typography
                                                variant="caption"
                                                color={theme.text}
                                                style={{ flex: 1 }}
                                                numberOfLines={1}
                                            >
                                                {meal?.title || '—'}
                                            </Typography>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        ))}
                    </ScrollView>

                    {/* Boutons */}
                    <View style={[styles.actions, { borderTopColor: theme.border }]}>
                        <TouchableOpacity
                            style={[styles.btn, styles.declineBtn, { borderColor: theme.border }]}
                            onPress={handleDecline}
                            disabled={applying}
                            accessibilityLabel="Ignorer le planning généré"
                        >
                            <Ionicons name="close" size={18} color={theme.textSecondary} style={{ marginRight: 6 }} />
                            <Typography variant="body" color={theme.textSecondary}>Ignorer</Typography>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.btn, styles.acceptBtn, { backgroundColor: isDark ? '#6B4EFF' : '#7C3AED', ...Shadows.md }]}
                            onPress={handleAccept}
                            disabled={applying}
                            accessibilityLabel="Appliquer le planning généré"
                        >
                            {applying ? (
                                <ActivityIndicator size="small" color="#FFF" />
                            ) : (
                                <>
                                    <Ionicons name="checkmark" size={18} color="#FFF" style={{ marginRight: 6 }} />
                                    <Typography variant="body" color="#FFF" style={{ fontWeight: '600' }}>
                                        Appliquer
                                    </Typography>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'flex-end',
        alignItems: 'center',
    },
    container: {
        width: '100%',
        maxWidth: 600,
        maxHeight: '82%',
        borderTopLeftRadius: BorderRadius.xl,
        borderTopRightRadius: BorderRadius.xl,
        borderWidth: 1,
        borderBottomWidth: 0,
        overflow: 'hidden',
        alignSelf: 'center',
        ...Shadows.xl,
    },
    header: {
        paddingVertical: Spacing.lg,
        paddingHorizontal: Spacing.xl,
        alignItems: 'center',
    },
    iconBadge: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.3)',
    },
    scroll: {
        maxHeight: 380,
    },
    scrollContent: {
        paddingVertical: Spacing.sm,
        paddingHorizontal: Spacing.lg,
    },
    dayRow: {
        flexDirection: 'row',
        paddingVertical: Spacing.sm,
        borderBottomWidth: StyleSheet.hairlineWidth,
        gap: Spacing.sm,
        alignItems: 'flex-start',
    },
    mealRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    actions: {
        flexDirection: 'row',
        padding: Spacing.lg,
        gap: Spacing.md,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    btn: {
        flex: 1,
        flexDirection: 'row',
        paddingVertical: 13,
        borderRadius: BorderRadius.lg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    declineBtn: {
        borderWidth: 1,
    },
    acceptBtn: {},
});

export default AIResultModal;
