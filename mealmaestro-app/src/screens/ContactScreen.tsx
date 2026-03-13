import React, { useState } from 'react';
import {
    View, StyleSheet, TextInput, KeyboardAvoidingView,
    ScrollView, TouchableOpacity, Platform
} from 'react-native';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Spacing, BorderRadius, Shadows, SemanticSpacing } from '../constants/theme';
import { useTheme, useToast } from '../contexts';
import { Typography, AnimatedButton } from '../components';
import { supportService } from '../services';
import { logger } from '../utils/logger';
import { RootStackParamList } from '../navigation/MainNavigator';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const SUBJECT_MIN = 2;
const SUBJECT_MAX = 255;
const MESSAGE_MIN = 10;
const MESSAGE_MAX = 5000;

const ContactScreen = () => {
    const navigation = useNavigation<NavigationProp>();
    const { theme } = useTheme();
    const { showError } = useToast();
    const [subject, setSubject] = useState('');
    const [message, setMessage] = useState('');
    const [sending, setSending] = useState(false);
    const [sent, setSent] = useState(false);

    const subjectValid = subject.trim().length >= SUBJECT_MIN && subject.length <= SUBJECT_MAX;
    const messageValid = message.trim().length >= MESSAGE_MIN && message.length <= MESSAGE_MAX;
    const canSubmit = subjectValid && messageValid && !sending;

    const handleSend = async () => {
        if (!canSubmit) return;
        setSending(true);
        try {
            await supportService.sendContact({
                subject: subject.trim(),
                message: message.trim()
            });
            setSent(true);
        } catch (err) {
            logger.error('Error sending contact message:', err);
            showError('Erreur lors de l\'envoi. Veuillez réessayer.');
        } finally {
            setSending(false);
        }
    };

    if (sent) {
        return (
            <View style={[styles.container, { backgroundColor: theme.background }]}>
                <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
                    <TouchableOpacity
                        onPress={() => navigation.goBack()}
                        style={styles.backButton}
                        accessibilityLabel="Retour"
                        accessibilityRole="button"
                    >
                        <Ionicons name="close" size={24} color={theme.text} />
                    </TouchableOpacity>
                    <Typography variant="heading" color={theme.text}>Nous contacter</Typography>
                    <View style={styles.headerSpacer} />
                </View>
                <Animated.View entering={FadeIn.duration(600)} style={styles.confirmationContainer}>
                    <View style={[styles.confirmationIcon, { backgroundColor: theme.primary + '15' }]}>
                        <Ionicons name="checkmark-circle" size={64} color={theme.primary} />
                    </View>
                    <Typography variant="heading" color={theme.text} align="center" style={{ marginTop: Spacing.lg }}>
                        Message envoyé !
                    </Typography>
                    <Typography variant="body" color={theme.textSecondary} align="center" style={{ marginTop: Spacing.sm }}>
                        Merci de nous avoir contactés. Nous vous répondrons dans les meilleurs délais.
                    </Typography>
                    <AnimatedButton
                        title="Retour au profil"
                        onPress={() => navigation.goBack()}
                        style={{ marginTop: Spacing.xl }}
                    />
                </Animated.View>
            </View>
        );
    }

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
                    <Ionicons name="close" size={24} color={theme.text} />
                </TouchableOpacity>
                <Typography variant="heading" color={theme.text}>Nous contacter</Typography>
                <View style={styles.headerSpacer} />
            </View>

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView
                    contentContainerStyle={[styles.formContent, { paddingHorizontal: SemanticSpacing.ScreenPadding }]}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <Animated.View entering={FadeInDown.delay(100).duration(280)}>
                        <Typography variant="subheading" color={theme.text} style={styles.label}>
                            Sujet
                        </Typography>
                        <TextInput
                            style={[styles.input, {
                                backgroundColor: theme.surface,
                                color: theme.text,
                                borderColor: subject.length > 0 && !subjectValid ? theme.error : theme.border,
                                ...Shadows.sm
                            }]}
                            placeholder="Ex: Problème de connexion"
                            placeholderTextColor={theme.textSecondary}
                            value={subject}
                            onChangeText={setSubject}
                            maxLength={SUBJECT_MAX}
                            accessibilityLabel="Sujet du message"
                        />
                    </Animated.View>

                    <Animated.View entering={FadeInDown.delay(200).duration(280)}>
                        <View style={styles.labelRow}>
                            <Typography variant="subheading" color={theme.text} style={styles.label}>
                                Message
                            </Typography>
                            <Typography
                                variant="caption"
                                color={message.length > MESSAGE_MAX ? theme.error : theme.textSecondary}
                            >
                                {message.length} / {MESSAGE_MAX}
                            </Typography>
                        </View>
                        <TextInput
                            style={[styles.input, styles.textArea, {
                                backgroundColor: theme.surface,
                                color: theme.text,
                                borderColor: message.length > 0 && !messageValid ? theme.error : theme.border,
                                ...Shadows.sm
                            }]}
                            placeholder="Décrivez votre demande en détail..."
                            placeholderTextColor={theme.textSecondary}
                            value={message}
                            onChangeText={setMessage}
                            maxLength={MESSAGE_MAX}
                            multiline
                            textAlignVertical="top"
                            accessibilityLabel="Message"
                        />
                        {message.length > 0 && message.trim().length < MESSAGE_MIN && (
                            <Typography variant="caption" color={theme.error} style={{ marginTop: Spacing.xs }}>
                                {MESSAGE_MIN - message.trim().length} caractères minimum restants
                            </Typography>
                        )}
                    </Animated.View>

                    <Animated.View entering={FadeInDown.delay(300).duration(280)}>
                        <AnimatedButton
                            title={sending ? 'Envoi en cours...' : 'Envoyer le message'}
                            onPress={handleSend}
                            disabled={!canSubmit}
                            loading={sending}
                            style={{ marginTop: Spacing.lg }}
                        />
                    </Animated.View>
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    flex: {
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
    formContent: {
        paddingTop: Spacing.xl,
        paddingBottom: 100,
    },
    label: {
        marginBottom: Spacing.sm,
        fontWeight: '600',
    },
    labelRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: Spacing.lg,
    },
    input: {
        borderWidth: 1,
        borderRadius: BorderRadius.xl,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.md,
        fontSize: 16,
    },
    textArea: {
        minHeight: 120,
        paddingTop: Spacing.md,
    },
    confirmationContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: SemanticSpacing.ScreenPadding,
    },
    confirmationIcon: {
        width: 100,
        height: 100,
        borderRadius: 50,
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default ContactScreen;
