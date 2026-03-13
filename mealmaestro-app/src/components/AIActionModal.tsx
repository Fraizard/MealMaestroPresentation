import React, { useState, useMemo } from 'react';
import { View, StyleSheet, Modal, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Spacing, BorderRadius, Shadows } from '../constants';
import Typography from './Typography';
import { useTheme } from '../contexts/ThemeContext';
import * as Haptics from 'expo-haptics';

export type PlanningMode = 'current_week' | 'next_week';

interface AIActionModalProps {
    visible: boolean;
    onClose: () => void;
    /** Avec sélecteur de période : reçoit le mode choisi. Sans sélecteur : appelé sans argument. */
    onConfirm: (mode?: PlanningMode) => void;
    title: string;
    confirmLabel?: string;
    /** Texte descriptif affiché à la place du sélecteur de période */
    description?: string;
    /** Affiche le sélecteur de semaine (planning). Par défaut true. */
    showPeriodSelector?: boolean;
}

const DAY_NAMES_SHORT = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
const MONTH_NAMES_SHORT = ['jan.', 'fév.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sep.', 'oct.', 'nov.', 'déc.'];

const formatShort = (date: Date) =>
    `${DAY_NAMES_SHORT[date.getDay()]} ${date.getDate()} ${MONTH_NAMES_SHORT[date.getMonth()]}`;

const computeRange = (mode: PlanningMode) => {
    const today = new Date();
    const dow = today.getDay(); // 0=Sun … 6=Sat

    if (mode === 'current_week') {
        const daysToSunday = dow === 0 ? 0 : 7 - dow;
        const sunday = new Date(today);
        sunday.setDate(today.getDate() + daysToSunday);
        const daysToGenerate = daysToSunday + 1;
        return {
            startDate: today.toISOString().split('T')[0],
            daysToGenerate,
            label: daysToGenerate === 1 ? "Aujourd'hui" : `${formatShort(today)} → ${formatShort(sunday)}`,
            count: daysToGenerate,
        };
    } else {
        const daysUntilMonday = dow === 0 ? 1 : 8 - dow;
        const monday = new Date(today);
        monday.setDate(today.getDate() + daysUntilMonday);
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        return {
            startDate: monday.toISOString().split('T')[0],
            daysToGenerate: 7,
            label: `${formatShort(monday)} → ${formatShort(sunday)}`,
            count: 7,
        };
    }
};

const AIActionModal: React.FC<AIActionModalProps> = ({
    visible,
    onClose,
    onConfirm,
    title,
    confirmLabel = 'Générer',
    description,
    showPeriodSelector = true,
}) => {
    const { theme, isDark } = useTheme();
    const [selectedMode, setSelectedMode] = useState<PlanningMode>('current_week');

    const currentRange = useMemo(() => computeRange('current_week'), [visible]);
    const nextRange = useMemo(() => computeRange('next_week'), [visible]);

    const handleConfirm = () => {
        if (Platform.OS !== 'web') {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        onConfirm(showPeriodSelector ? selectedMode : undefined);
    };

    const PRIMARY = theme.primary;

    const OptionCard = ({ mode, range, icon }: { mode: PlanningMode; range: ReturnType<typeof computeRange>; icon: string }) => {
        const isSelected = selectedMode === mode;
        return (
            <TouchableOpacity
                style={[
                    styles.optionCard,
                    {
                        borderColor: isSelected ? PRIMARY : theme.border,
                        backgroundColor: isSelected ? PRIMARY + '12' : theme.background,
                    },
                ]}
                onPress={() => {
                    if (Platform.OS !== 'web') Haptics.selectionAsync();
                    setSelectedMode(mode);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
            >
                <View style={[styles.optionRadio, { borderColor: isSelected ? PRIMARY : theme.border }]}>
                    {isSelected && <View style={[styles.optionRadioDot, { backgroundColor: PRIMARY }]} />}
                </View>
                <View style={{ flex: 1 }}>
                    <View style={styles.optionHeader}>
                        <Ionicons name={icon as any} size={14} color={isSelected ? PRIMARY : theme.textSecondary} style={{ marginRight: 4 }} />
                        <Typography variant="subheading" style={{ fontWeight: '700', fontSize: 13 }} color={isSelected ? PRIMARY : theme.text}>
                            {mode === 'current_week' ? 'Cette semaine' : 'Semaine prochaine'}
                        </Typography>
                    </View>
                    <Typography variant="caption" color={theme.textSecondary} style={{ marginTop: 2 }}>
                        {range.label}
                    </Typography>
                    <Typography variant="caption" color={isSelected ? PRIMARY : theme.textSecondary} style={{ fontWeight: '600', marginTop: 1 }}>
                        {range.count} jour{range.count > 1 ? 's' : ''}
                    </Typography>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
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
                        colors={[theme.primary, theme.secondary]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.headerGradient}
                    >
                        <View style={styles.iconContainer}>
                            <Ionicons name="sparkles" size={28} color="#FFF" />
                        </View>
                    </LinearGradient>

                    <View style={styles.content}>
                        <Typography variant="heading" align="center" style={styles.title}>
                            {title}
                        </Typography>
                        {showPeriodSelector ? (
                            <>
                                <Typography variant="caption" color={theme.textSecondary} align="center" style={{ marginBottom: Spacing.md }}>
                                    Choisissez la période à générer
                                </Typography>
                                <View style={styles.options}>
                                    <OptionCard mode="current_week" range={currentRange} icon="today-outline" />
                                    <OptionCard mode="next_week" range={nextRange} icon="calendar-outline" />
                                </View>
                            </>
                        ) : description ? (
                            <Typography variant="caption" color={theme.textSecondary} align="center" style={{ marginBottom: Spacing.lg }}>
                                {description}
                            </Typography>
                        ) : null}

                        {/* Actions */}
                        <View style={styles.actions}>
                            <TouchableOpacity
                                style={[styles.cancelBtn, { borderColor: theme.border }]}
                                onPress={onClose}
                            >
                                <Typography variant="body" color={theme.textSecondary}>Annuler</Typography>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.confirmBtn, { backgroundColor: PRIMARY, ...Shadows.md }]}
                                onPress={handleConfirm}
                            >
                                <Ionicons name="sparkles-outline" size={16} color="#FFF" style={{ marginRight: 6 }} />
                                <Typography variant="body" color="#FFF" style={{ fontWeight: '600' }}>
                                    {confirmLabel}
                                </Typography>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.xl,
    },
    container: {
        width: '100%',
        maxWidth: 360,
        borderRadius: BorderRadius.xl,
        overflow: 'hidden',
        borderWidth: 1,
        ...Shadows.xl,
    },
    headerGradient: {
        height: 80,
        justifyContent: 'center',
        alignItems: 'center',
    },
    iconContainer: {
        width: 52,
        height: 52,
        borderRadius: 26,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.3)',
    },
    content: {
        padding: Spacing.lg,
    },
    title: {
        marginBottom: Spacing.xs,
        fontSize: 20,
        textAlign: 'center',
    },
    options: {
        gap: Spacing.sm,
        marginBottom: Spacing.lg,
    },
    optionCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        borderRadius: BorderRadius.lg,
        borderWidth: 1.5,
        gap: Spacing.sm,
    },
    optionRadio: {
        width: 18,
        height: 18,
        borderRadius: 9,
        borderWidth: 2,
        justifyContent: 'center',
        alignItems: 'center',
    },
    optionRadioDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    optionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    actions: {
        flexDirection: 'row',
        gap: Spacing.md,
    },
    cancelBtn: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    confirmBtn: {
        flex: 1.5,
        flexDirection: 'row',
        paddingVertical: 12,
        borderRadius: BorderRadius.lg,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default AIActionModal;
