/**
 * HouseholdScreen - Gestion du foyer MealMaestro
 *
 * @updated 2026-02-08 - Phase 4: Typography, SemanticSpacing, BorderRadius.xl, theme tokens
 */

import React, { useState, useCallback } from 'react';
import {
    View, StyleSheet, TouchableOpacity,
    TextInput, Alert, Modal, ScrollView, ActivityIndicator, Platform, Image
} from 'react-native';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Spacing, BorderRadius, SemanticSpacing, Shadows } from '../constants/theme';
import { useHouseholdStore, useAuthStore } from '../stores';
import { useTheme, useToast } from '../contexts';
import { ShareButton, AnimatedButton, Typography } from '../components';
import { logger } from '../utils/logger';
import { friendsService, Friend } from '../services/friends.service';

const HouseholdScreen = () => {
    const navigation = useNavigation();
    const { theme } = useTheme();
    const insets = useSafeAreaInsets();

    // Store
    const {
        households, activeHousehold, members, loading,
        loadHouseholds, createHousehold, joinHousehold, leaveHousehold, setActiveHousehold
    } = useHouseholdStore();

    // Local UI state
    const [actionLoading, setActionLoading] = useState(false);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showJoinModal, setShowJoinModal] = useState(false);
    const [showSwitchModal, setShowSwitchModal] = useState(false);
    const [householdName, setHouseholdName] = useState('');
    const [inviteCode, setInviteCode] = useState('');

    // Friends state
    const [friends, setFriends] = useState<Friend[]>([]);
    const [loadingFriends, setLoadingFriends] = useState(false);

    // Role Management State
    const [selectedMember, setSelectedMember] = useState<any>(null);
    const [showRoleModal, setShowRoleModal] = useState(false);

    const handleRoleUpdate = async (role: 'admin' | 'member' | 'child') => {
        if (!selectedMember) return;

        try {
            setActionLoading(true);
            const { updateRole } = useHouseholdStore.getState();
            await updateRole(selectedMember.id, role);
            setShowRoleModal(false);
            setSelectedMember(null);
            showSuccess('Rôle mis à jour avec succès');
        } catch (error: any) {
            const msg = error.response?.data?.error?.message || 'Erreur lors de la mise à jour';
            showAlert('Erreur', msg);
        } finally {
            setActionLoading(false);
        }
    };

    const openRoleModal = (member: any) => {
        const { currentUserRole } = useHouseholdStore.getState();
        const { useAuthStore } = require('../stores/authStore');
        const currentUserId = useAuthStore.getState().user?.id;

        // Prevent editing self or if not admin
        if (currentUserRole !== 'admin') return;
        if (member.id === currentUserId) return;

        setSelectedMember(member);
        setShowRoleModal(true);
    };

    const renderRoleModal = () => (
        <Modal visible={showRoleModal} transparent animationType="fade">
            <TouchableOpacity
                style={styles.modalOverlay}
                activeOpacity={1}
                onPress={() => setShowRoleModal(false)}
            >
                <View style={[styles.modalContent, { backgroundColor: theme.surface, ...Shadows.lg }]}>
                    <Typography variant="heading" color={theme.text} style={styles.modalTitle}>
                        Gérer le rôle
                    </Typography>
                    <Typography variant="body" color={theme.textSecondary} style={{ marginBottom: Spacing.lg }}>
                        Membre : {selectedMember?.name}
                    </Typography>

                    <TouchableOpacity
                        style={[styles.roleOption, selectedMember?.role === 'admin' && { backgroundColor: theme.primary + '15' }]}
                        onPress={() => handleRoleUpdate('admin')}
                    >
                        <Ionicons name="shield-checkmark" size={24} color={theme.primary} />
                        <View style={{ marginLeft: Spacing.md }}>
                            <Typography variant="subheading" color={theme.text}>Administrateur</Typography>
                            <Typography variant="caption" color={theme.textSecondary}>Accès complet (gestion membres, budget)</Typography>
                        </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.roleOption, selectedMember?.role === 'member' && { backgroundColor: theme.primary + '15' }]}
                        onPress={() => handleRoleUpdate('member')}
                    >
                        <Ionicons name="person" size={24} color={theme.text} />
                        <View style={{ marginLeft: Spacing.md }}>
                            <Typography variant="subheading" color={theme.text}>Membre</Typography>
                            <Typography variant="caption" color={theme.textSecondary}>Peut modifier planning et listes</Typography>
                        </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.roleOption, selectedMember?.role === 'child' && { backgroundColor: theme.primary + '15' }]}
                        onPress={() => handleRoleUpdate('child')}
                    >
                        <Ionicons name="happy" size={24} color={theme.success} />
                        <View style={{ marginLeft: Spacing.md }}>
                            <Typography variant="subheading" color={theme.text}>Enfant</Typography>
                            <Typography variant="caption" color={theme.textSecondary}>Lecture seule</Typography>
                        </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.modalCancelButton, { backgroundColor: theme.background, marginTop: Spacing.lg }]}
                        onPress={() => setShowRoleModal(false)}
                    >
                        <Typography variant="body" color={theme.textSecondary}>Annuler</Typography>
                    </TouchableOpacity>
                </View>
            </TouchableOpacity>
        </Modal>
    );

    useFocusEffect(
        useCallback(() => {
            loadHouseholds();
            const fetchFriends = async () => {
                try {
                    setLoadingFriends(true);
                    const data = await friendsService.getFriends();
                    setFriends(data);
                } catch (e) {
                    logger.error("Failed to fetch friends", e);
                } finally {
                    setLoadingFriends(false);
                }
            };
            fetchFriends();
        }, [])
    );

    const handleCreateHousehold = async () => {
        if (!householdName.trim()) {
            showAlert('Erreur', 'Veuillez entrer un nom de foyer');
            return;
        }
        try {
            setActionLoading(true);
            await createHousehold(householdName.trim());
            setShowCreateModal(false);
            setHouseholdName('');
            showAlert('Succès', 'Foyer créé avec succès !');
        } catch (error: any) {
            const msg = error.response?.data?.error?.message || 'Erreur lors de la création';
            showAlert('Erreur', msg);
        } finally {
            setActionLoading(false);
        }
    };

    const handleJoinHousehold = async () => {
        if (!inviteCode.trim()) {
            showAlert('Erreur', 'Veuillez entrer le code d\'invitation');
            return;
        }
        try {
            setActionLoading(true);
            await joinHousehold(inviteCode.trim());
            setShowJoinModal(false);
            setInviteCode('');
            showAlert('Succès', 'Vous avez rejoint le foyer !');
        } catch (error: any) {
            const msg = error.response?.data?.error?.message || 'Code invalide ou expiré';
            showAlert('Erreur', msg);
        } finally {
            setActionLoading(false);
        }
    };

    const handleLeaveHousehold = () => {
        if (!activeHousehold) return;

        const doLeave = async () => {
            try {
                setActionLoading(true);
                await leaveHousehold();
                navigation.goBack();
            } catch (error: any) {
                const msg = error.response?.data?.error?.message || 'Erreur';
                showAlert('Erreur', msg);
                setActionLoading(false);
            }
        };

        if (Platform.OS === 'web') {
            if (window.confirm('Êtes-vous sûr de vouloir quitter ce foyer ?')) doLeave();
        } else {
            Alert.alert('Quitter le foyer', 'Êtes-vous sûr ?', [
                { text: 'Annuler', style: 'cancel' },
                { text: 'Quitter', style: 'destructive', onPress: doLeave }
            ]);
        }
    };

    const handleSwitchHousehold = async (id: string) => {
        try {
            setActionLoading(true);
            await setActiveHousehold(id);
            setShowSwitchModal(false);
        } catch (error) {
            logger.info('Error switching household:', error);
        } finally {
            setActionLoading(false);
        }
    };

    const copyInviteCode = async () => {
        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        if (typeof navigator !== 'undefined' && navigator.clipboard && activeHousehold) {
            navigator.clipboard.writeText(activeHousehold.invite_code);
        }
        showToast('Copié !', 'Le code a été copié dans le presse-papiers');
    };

    const showToast = (title: string, message: string) => {
        if (Platform.OS === 'web') window.alert(`${title}: ${message}`);
        else Alert.alert(title, message);
    };

    const showAlert = (title: string, message: string) => {
        if (Platform.OS === 'web') window.alert(`${title}: ${message}`);
        else Alert.alert(title, message);
    };

    const { showSuccess } = useToast();

    if (loading && !activeHousehold && households.length === 0) {
        return (
            <View style={[styles.container, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="large" color={theme.primary} />
            </View>
        );
    }

    // Si aucun foyer (même après chargement)
    if (!activeHousehold && households.length === 0) {
        return (
            <View style={[styles.container, { backgroundColor: theme.background }]}>
                {/* Header */}
                <View style={[styles.header, { backgroundColor: theme.surface }]}>
                    <Typography variant="heading" color={theme.text}>Mon Foyer</Typography>
                    <View style={{ width: 24 }} />
                </View>

                {/* Contenu vide */}
                <View style={styles.emptyContainer}>
                    <View style={[styles.emptyIcon, { backgroundColor: theme.primary + '15' }]}>
                        <Ionicons name="home" size={80} color={theme.primary} />
                    </View>
                    <Typography variant="title" color={theme.text} style={styles.emptyTitle}>
                        Pas encore de foyer
                    </Typography>
                    <Typography variant="body" color={theme.textSecondary} align="center" style={styles.emptySubtitle}>
                        Créez un foyer pour partager vos recettes et planifier les repas ensemble
                    </Typography>

                    <TouchableOpacity
                        style={[styles.primaryButton, { backgroundColor: theme.primary }]}
                        onPress={() => setShowCreateModal(true)}
                    >
                        <Ionicons name="add-circle" size={20} color={theme.onPrimary} />
                        <Typography variant="subheading" color={theme.onPrimary}>Créer un foyer</Typography>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.secondaryButton, { backgroundColor: theme.primary + '15' }]}
                        onPress={() => setShowJoinModal(true)}
                    >
                        <Ionicons name="enter" size={20} color={theme.primary} />
                        <Typography variant="subheading" color={theme.primary}>Rejoindre un foyer</Typography>
                    </TouchableOpacity>

                    {/* FOYERS DES AMIS */}
                    {friends.filter(f => f.households && f.households.length > 0).length > 0 && (
                        <View style={{ width: '100%', marginTop: Spacing.xl }}>
                            <Typography variant="subheading" color={theme.text} style={{ marginBottom: Spacing.md }}>
                                Foyers de vos amis
                            </Typography>
                            {friends.map(friend => {
                                if (!friend.households || friend.households.length === 0) return null;
                                return friend.households.map(h => (
                                    <View key={`${friend.id}-${h.id}`} style={[styles.memberItem, { backgroundColor: theme.surface, ...Shadows.xs, marginBottom: Spacing.sm }]}>
                                        <View style={[styles.memberAvatar, { backgroundColor: theme.primary + '20' }]}>
                                            <Ionicons name="home" size={20} color={theme.primary} />
                                        </View>
                                        <View style={styles.memberInfo}>
                                            <Typography variant="body" color={theme.text} style={{ fontWeight: '600' }}>
                                                {h.name}
                                            </Typography>
                                            <Typography variant="caption" color={theme.textSecondary}>
                                                Foyer de {friend.name}
                                            </Typography>
                                        </View>
                                        <TouchableOpacity
                                            style={[styles.primaryButton, { backgroundColor: theme.primary, width: 'auto', paddingHorizontal: Spacing.md, height: 36, marginBottom: 0 }]}
                                            onPress={async () => {
                                                try {
                                                    setActionLoading(true);
                                                    const { joinFriendHousehold } = useHouseholdStore.getState();
                                                    await joinFriendHousehold(h.id);
                                                    showSuccess('Foyer rejoint !');
                                                } catch (e: any) {
                                                    const msg = e.response?.data?.error?.message || 'Erreur lors de la jonction';
                                                    showAlert('Erreur', msg);
                                                } finally {
                                                    setActionLoading(false);
                                                }
                                            }}
                                            disabled={actionLoading}
                                        >
                                            {actionLoading ? (
                                                <ActivityIndicator size="small" color={theme.onPrimary} />
                                            ) : (
                                                <Typography variant="caption" color={theme.onPrimary}>Rejoindre</Typography>
                                            )}
                                        </TouchableOpacity>
                                    </View>
                                ));
                            })}
                        </View>
                    )}
                </View>

                {renderModals()}
            </View>
        );
    }

    // Vue avec foyer existant
    return (
        <ScrollView
            style={[styles.container, { backgroundColor: theme.background }]}
            contentContainerStyle={{ paddingBottom: insets.bottom }}
        >
            {/* Header */}
            <View style={[styles.header, { backgroundColor: theme.surface }]}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Ionicons name="arrow-back" size={24} color={theme.text} />
                </TouchableOpacity>
                <Typography variant="heading" color={theme.text}>Mon Foyer</Typography>

                {/* Switcher button */}
                <TouchableOpacity onPress={() => setShowSwitchModal(true)}>
                    <Ionicons name="swap-horizontal" size={24} color={theme.primary} />
                </TouchableOpacity>
            </View>

            {/* Card foyer */}
            {activeHousehold && (
                <View style={[styles.householdCard, { backgroundColor: theme.surface, ...Shadows.sm }]}>
                    <View style={[styles.householdIcon, { backgroundColor: theme.primary + '15' }]}>
                        <Ionicons name="home" size={40} color={theme.primary} />
                    </View>
                    <View style={styles.householdHeaderInfo}>
                        <Typography variant="heading" color={theme.text}>{activeHousehold.name}</Typography>
                        {households.length > 1 && (
                            <TouchableOpacity
                                style={[styles.switchBadge, { backgroundColor: theme.background }]}
                                onPress={() => setShowSwitchModal(true)}
                            >
                                <Typography variant="caption" color={theme.textSecondary}>Changer</Typography>
                                <Ionicons name="chevron-down" size={12} color={theme.textSecondary} />
                            </TouchableOpacity>
                        )}
                    </View>
                    <Typography variant="bodySmall" color={theme.textSecondary} style={styles.memberCount}>
                        {members.length} membre{members.length > 1 ? 's' : ''}
                    </Typography>
                </View>
            )}

            {/* Code d'invitation */}
            {activeHousehold && (
                <Animated.View entering={FadeInDown.delay(50).duration(280)} style={styles.section}>
                    <Typography variant="subheading" color={theme.text} style={styles.sectionTitle}>
                        Code d'invitation
                    </Typography>
                    <View style={[styles.inviteCodeCard, { backgroundColor: theme.surface, ...Shadows.xs }]}>
                        <View style={{ flex: 1 }}>
                            <Typography variant="heading" color={theme.primary} style={styles.inviteCode}>
                                {activeHousehold.invite_code}
                            </Typography>
                            <Typography variant="caption" color={theme.textSecondary} style={styles.inviteHint}>
                                Partagez ce code pour inviter des membres
                            </Typography>
                        </View>
                        <TouchableOpacity
                            style={[styles.copyButton, { backgroundColor: theme.primary + '15' }]}
                            onPress={copyInviteCode}
                            accessibilityLabel="Copier le code d'invitation"
                        >
                            <Ionicons name="copy-outline" size={20} color={theme.primary} />
                        </TouchableOpacity>
                    </View>

                    {/* ShareButton pour partager le code */}
                    <ShareButton
                        title={`Rejoins ${activeHousehold.name} sur MealMaestro !`}
                        message={`Utilise le code ${activeHousehold.invite_code} pour rejoindre mon foyer "${activeHousehold.name}" sur MealMaestro ! Télécharge l'app et entre ce code dans les paramètres du foyer.`}
                        buttonTitle="Partager l'invitation"
                        icon="share-social-outline"
                        variant="gradient"
                        fullWidth
                        style={{ marginTop: Spacing.md }}
                        onShareComplete={() => showSuccess('Invitation partagée !')}
                    />
                </Animated.View>
            )}

            {/* Membres */}
            <Animated.View entering={FadeInDown.delay(100).duration(280)} style={styles.section}>
                <View style={styles.sectionHeader}>
                    <Typography variant="subheading" color={theme.text}>Membres</Typography>
                    <TouchableOpacity
                        onPress={async () => {
                            if (Platform.OS !== 'web') {
                                await Haptics.selectionAsync();
                            }
                            // Ouvrir le partage pour inviter
                            if (activeHousehold) {
                                showSuccess('Utilisez le bouton "Partager l\'invitation" ci-dessus');
                            }
                        }}
                        accessibilityLabel="Inviter un membre"
                    >
                        <Ionicons name="person-add-outline" size={22} color={theme.primary} />
                    </TouchableOpacity>
                </View>
                {members.map((member: any) => (
                    <TouchableOpacity
                        key={member.id}
                        style={[styles.memberItem, { backgroundColor: theme.surface, ...Shadows.xs }]}
                        onPress={() => openRoleModal(member)}
                        activeOpacity={0.7}
                    >
                        <View style={[styles.memberAvatar, { backgroundColor: theme.primary + '20' }]}>
                            {member.avatar_url ? (
                                <Image source={{ uri: member.avatar_url }} style={{ width: 44, height: 44, borderRadius: 22 }} />
                            ) : (
                                <Typography variant="subheading" color={theme.primary}>
                                    {member.name?.charAt(0) || '?'}
                                </Typography>
                            )}
                        </View>
                        <View style={styles.memberInfo}>
                            <Typography variant="body" color={theme.text} style={{ fontWeight: '600' }}>
                                {member.name || 'Membre'}
                            </Typography>
                            <Typography variant="caption" color={theme.textSecondary}>
                                {member.email}
                            </Typography>
                            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: member.role === 'admin' ? theme.primary : theme.textSecondary, marginRight: 6 }} />
                                <Typography variant="caption" color={theme.textSecondary} style={{ textTransform: 'capitalize' }}>
                                    {member.role === 'admin' ? 'Administrateur' : member.role === 'child' ? 'Enfant' : 'Membre'}
                                </Typography>
                            </View>
                        </View>
                        {member.role === 'admin' && (
                            <View style={[styles.adminBadge, { backgroundColor: theme.warning }]}>
                                <Ionicons name="star" size={12} color={theme.onPrimary} />
                            </View>
                        )}
                        {useHouseholdStore.getState().currentUserRole === 'admin' && member.id !== useAuthStore.getState().user?.id && (
                            <Ionicons name="pencil-outline" size={16} color={theme.textLight} style={{ marginLeft: Spacing.sm }} />
                        )}
                    </TouchableOpacity>
                ))}
            </Animated.View>

            {/* Actions */}
            <View style={[styles.section, { marginBottom: 30 }]}>
                <TouchableOpacity
                    style={[styles.dangerButton, { backgroundColor: theme.error + '10' }]}
                    onPress={handleLeaveHousehold}
                    disabled={actionLoading}
                >
                    {actionLoading ? (
                        <ActivityIndicator size="small" color={theme.error} />
                    ) : (
                        <>
                            <Ionicons name="exit-outline" size={20} color={theme.error} />
                            <Typography variant="body" color={theme.error}>Quitter le foyer</Typography>
                        </>
                    )}
                </TouchableOpacity>
            </View>

            {/* Floating Action Button for creating new household even when having one */}
            <View style={styles.section}>
                <TouchableOpacity
                    style={[styles.secondaryButton, { backgroundColor: theme.primary + '15' }]}
                    onPress={() => setShowCreateModal(true)}
                >
                    <Ionicons name="add-circle-outline" size={20} color={theme.primary} />
                    <Typography variant="body" color={theme.primary}>Créer un autre foyer</Typography>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.secondaryButton, { backgroundColor: theme.primary + '15', marginTop: SemanticSpacing.ListItemGap }]}
                    onPress={() => setShowJoinModal(true)}
                >
                    <Ionicons name="enter-outline" size={20} color={theme.primary} />
                    <Typography variant="body" color={theme.primary}>Rejoindre un autre foyer</Typography>
                </TouchableOpacity>
            </View>

            <View style={{ height: 100 }} />

            {renderModals()}
        </ScrollView>
    );


    function renderModals() {
        return (
            <>
                {renderRoleModal()}
                {/* Modal Créer */}
                <Modal visible={showCreateModal} transparent animationType="fade">
                    <View style={styles.modalOverlay}>
                        <View style={[styles.modalContent, { backgroundColor: theme.surface, ...Shadows.lg }]}>
                            <Typography variant="heading" color={theme.text} style={styles.modalTitle}>
                                Créer un foyer
                            </Typography>
                            <Typography variant="body" color={theme.textSecondary} style={styles.modalSubtitle}>
                                Donnez un nom à votre foyer
                            </Typography>

                            <TextInput
                                style={[styles.modalInput, { backgroundColor: theme.background, color: theme.text, borderColor: theme.border }]}
                                value={householdName}
                                onChangeText={setHouseholdName}
                                placeholder="Ex: La maison Martin"
                                placeholderTextColor={theme.textLight}
                                accessibilityLabel="Nom du foyer"
                            />

                            <View style={styles.modalButtons}>
                                <TouchableOpacity
                                    style={[styles.modalCancelButton, { backgroundColor: theme.background }]}
                                    onPress={() => setShowCreateModal(false)}
                                >
                                    <Typography variant="body" color={theme.textSecondary}>Annuler</Typography>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.modalConfirmButton, { backgroundColor: theme.primary }]}
                                    onPress={handleCreateHousehold}
                                    disabled={actionLoading}
                                >
                                    {actionLoading ? (
                                        <ActivityIndicator color={theme.onPrimary} />
                                    ) : (
                                        <Typography variant="subheading" color={theme.onPrimary}>Créer</Typography>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </Modal>

                {/* Modal Rejoindre */}
                <Modal visible={showJoinModal} transparent animationType="fade">
                    <View style={styles.modalOverlay}>
                        <View style={[styles.modalContent, { backgroundColor: theme.surface, ...Shadows.lg }]}>
                            <Typography variant="heading" color={theme.text} style={styles.modalTitle}>
                                Rejoindre un foyer
                            </Typography>
                            <Typography variant="body" color={theme.textSecondary} style={styles.modalSubtitle}>
                                Entrez le code d'invitation
                            </Typography>

                            <TextInput
                                style={[styles.modalInput, { backgroundColor: theme.background, color: theme.text, borderColor: theme.border }]}
                                value={inviteCode}
                                onChangeText={setInviteCode}
                                placeholder="Ex: MEAL-ABC123"
                                placeholderTextColor={theme.textLight}
                                autoCapitalize="characters"
                                accessibilityLabel="Code d'invitation"
                            />

                            <View style={styles.modalButtons}>
                                <TouchableOpacity
                                    style={[styles.modalCancelButton, { backgroundColor: theme.background }]}
                                    onPress={() => setShowJoinModal(false)}
                                >
                                    <Typography variant="body" color={theme.textSecondary}>Annuler</Typography>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.modalConfirmButton, { backgroundColor: theme.primary }]}
                                    onPress={handleJoinHousehold}
                                    disabled={actionLoading}
                                >
                                    {actionLoading ? (
                                        <ActivityIndicator color={theme.onPrimary} />
                                    ) : (
                                        <Typography variant="subheading" color={theme.onPrimary}>Rejoindre</Typography>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </Modal>

                {/* Modal Switch Household */}
                {/* ... (keep existing) */}

                {/* Modal Switch Household */}
                <Modal visible={showSwitchModal} transparent animationType="fade">
                    <TouchableOpacity
                        style={styles.modalOverlay}
                        activeOpacity={1}
                        onPress={() => setShowSwitchModal(false)}
                    >
                        <View style={[styles.modalContent, { backgroundColor: theme.surface, ...Shadows.lg }]}>
                            <Typography variant="heading" color={theme.text} style={styles.modalTitle}>
                                Mes Foyers
                            </Typography>
                            <Typography variant="body" color={theme.textSecondary} style={styles.modalSubtitle}>
                                Sélectionnez un foyer pour l'activer
                            </Typography>

                            <ScrollView style={{ maxHeight: 300 }}>
                                {households.map(h => (
                                    <TouchableOpacity
                                        key={h.id}
                                        style={[
                                            styles.householdOption,
                                            {
                                                backgroundColor: activeHousehold?.id === h.id ? theme.primary + '15' : theme.background
                                            }
                                        ]}
                                        onPress={() => handleSwitchHousehold(h.id)}
                                    >
                                        <Ionicons
                                            name={activeHousehold?.id === h.id ? "radio-button-on" : "radio-button-off"}
                                            size={24}
                                            color={activeHousehold?.id === h.id ? theme.primary : theme.textSecondary}
                                        />
                                        <Typography
                                            variant={activeHousehold?.id === h.id ? "subheading" : "body"}
                                            color={activeHousehold?.id === h.id ? theme.primary : theme.text}
                                            style={styles.householdOptionText}
                                        >
                                            {h.name}
                                        </Typography>
                                        {h.id === activeHousehold?.id && (
                                            <View style={[styles.activeBadge, { backgroundColor: theme.primary }]}>
                                                <Typography variant="caption" color={theme.onPrimary}>Actif</Typography>
                                            </View>
                                        )}
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>

                            <TouchableOpacity
                                style={[styles.modalCancelButton, { backgroundColor: theme.background, marginTop: Spacing.md }]}
                                onPress={() => setShowSwitchModal(false)}
                            >
                                <Typography variant="body" color={theme.textSecondary}>Fermer</Typography>
                            </TouchableOpacity>
                        </View>
                    </TouchableOpacity>
                </Modal>
            </>
        );
    }
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: SemanticSpacing.ScreenPadding,
        paddingTop: 50,
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: SemanticSpacing.SectionGap,
    },
    emptyIcon: {
        width: 140,
        height: 140,
        borderRadius: 70,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: Spacing.xl,
    },
    emptyTitle: {
        marginBottom: Spacing.sm,
    },
    emptySubtitle: {
        marginBottom: Spacing.xl,
    },
    primaryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        height: 52,
        paddingHorizontal: Spacing.xl,
        borderRadius: BorderRadius.xl,
        gap: Spacing.sm,
        marginBottom: Spacing.md,
        width: '100%',
        justifyContent: 'center',
    },
    secondaryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        height: 52,
        paddingHorizontal: Spacing.xl,
        borderRadius: BorderRadius.xl,
        gap: Spacing.sm,
        width: '100%',
        justifyContent: 'center',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: SemanticSpacing.CardPadding,
        position: 'absolute' as any,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1000,
    },
    modalContent: {
        borderRadius: BorderRadius.xl,
        padding: SemanticSpacing.CardPadding,
        width: '100%',
        maxWidth: 400,
    },
    modalTitle: {
        marginBottom: Spacing.xs,
    },
    modalSubtitle: {
        marginBottom: Spacing.lg,
    },
    modalInput: {
        borderRadius: BorderRadius.xl,
        height: 52,
        paddingHorizontal: Spacing.md,
        borderWidth: 1,
        marginBottom: Spacing.lg,
    },
    modalButtons: {
        flexDirection: 'row',
        gap: Spacing.md,
    },
    modalCancelButton: {
        flex: 1,
        height: 52,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: BorderRadius.xl,
    },
    modalConfirmButton: {
        flex: 1,
        height: 52,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: BorderRadius.xl,
    },
    householdCard: {
        alignItems: 'center',
        padding: SemanticSpacing.CardPadding,
        marginHorizontal: SemanticSpacing.ScreenPadding,
        marginTop: Spacing.lg,
        borderRadius: BorderRadius.xl,
    },
    householdIcon: {
        width: 80,
        height: 80,
        borderRadius: 40,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: Spacing.md,
    },
    householdHeaderInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
    },
    switchBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: BorderRadius.lg,
        gap: 4,
    },
    memberCount: {
        marginTop: Spacing.xs,
    },
    section: {
        padding: SemanticSpacing.ScreenPadding,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: Spacing.md,
    },
    sectionTitle: {
        marginBottom: Spacing.md,
    },
    inviteCodeCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderRadius: BorderRadius.xl,
        padding: SemanticSpacing.CardPadding,
    },
    inviteCode: {
        letterSpacing: 2,
    },
    copyButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.sm,
        borderRadius: BorderRadius.lg,
        gap: Spacing.xs,
    },
    inviteHint: {
        marginTop: Spacing.sm,
    },
    memberItem: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: BorderRadius.xl,
        padding: Spacing.md,
        marginBottom: SemanticSpacing.ListItemGap,
    },
    memberAvatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
    },
    memberInfo: {
        flex: 1,
        marginLeft: Spacing.md,
    },
    adminBadge: {
        padding: Spacing.xs,
        borderRadius: BorderRadius.full,
    },
    dangerButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        height: 52,
        borderRadius: BorderRadius.xl,
        gap: Spacing.sm,
    },
    householdOption: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        borderRadius: BorderRadius.lg,
        marginBottom: Spacing.xs,
        gap: Spacing.md,
    },
    householdOptionText: {
        flex: 1,
    },
    activeBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: BorderRadius.sm,
    },
    roleOption: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        borderColor: 'transparent',
        marginBottom: Spacing.sm,
    },
});

export default HouseholdScreen;
