/**
 * ImagePicker - Sélection d'image (galerie + caméra) avec upload
 *
 * Composant modal pour sélectionner ou prendre une photo,
 * avec preview, crop optionnel, et upload vers le backend.
 *
 * @example
 * <ImagePicker
 *   visible={showPicker}
 *   onClose={() => setShowPicker(false)}
 *   onImageSelected={(uri) => console.log('Selected:', uri)}
 *   uploadEndpoint="/users/me/avatar"
 * />
 */

import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    Image,
    TouchableOpacity,
    ActivityIndicator,
    Platform,
    Alert,
} from 'react-native';
import * as ExpoImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useToast } from '../contexts';
import { BorderRadius, FontSize, Spacing, Shadows } from '../constants/theme';
import api from '../services/api';
import { logger } from '../utils/logger';

interface ImagePickerProps {
    /** Afficher le modal */
    visible: boolean;
    /** Callback de fermeture */
    onClose: () => void;
    /** Callback avec l'URI de l'image sélectionnée (local ou uploaded) */
    onImageSelected: (uri: string) => void;
    /** Endpoint pour upload (optionnel, si non fourni, retourne l'URI local) */
    uploadEndpoint?: string;
    /** Champ du FormData pour l'image */
    uploadFieldName?: string;
    /** Titre du modal */
    title?: string;
    /** Autoriser la galerie */
    allowGallery?: boolean;
    /** Autoriser la caméra */
    allowCamera?: boolean;
    /** Qualité de compression (0-1) */
    quality?: number;
    /** Aspect ratio pour le crop (ex: [1, 1] pour carré) */
    aspect?: [number, number];
    /** Autoriser l'édition/crop */
    allowEditing?: boolean;
}

const ImagePicker: React.FC<ImagePickerProps> = ({
    visible,
    onClose,
    onImageSelected,
    uploadEndpoint,
    uploadFieldName = 'image',
    title = 'Choisir une image',
    allowGallery = true,
    allowCamera = true,
    quality = 0.8,
    aspect = [1, 1],
    allowEditing = true,
}) => {
    const { theme } = useTheme();
    const { showSuccess, showError } = useToast();
    const [previewUri, setPreviewUri] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);

    // ===========================================
    // PERMISSIONS
    // ===========================================

    const requestCameraPermission = async (): Promise<boolean> => {
        const { status } = await ExpoImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert(
                'Permission requise',
                'L\'accès à la caméra est nécessaire pour prendre une photo.',
                [{ text: 'OK' }]
            );
            return false;
        }
        return true;
    };

    const requestGalleryPermission = async (): Promise<boolean> => {
        const { status } = await ExpoImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert(
                'Permission requise',
                'L\'accès à la galerie est nécessaire pour choisir une photo.',
                [{ text: 'OK' }]
            );
            return false;
        }
        return true;
    };

    // ===========================================
    // HANDLERS
    // ===========================================

    const handlePickFromGallery = async () => {
        const hasPermission = await requestGalleryPermission();
        if (!hasPermission) return;

        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }

        const result = await ExpoImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: allowEditing,
            aspect: aspect,
            quality: quality,
        });

        if (!result.canceled && result.assets[0]) {
            setPreviewUri(result.assets[0].uri);
        }
    };

    const handleTakePhoto = async () => {
        const hasPermission = await requestCameraPermission();
        if (!hasPermission) return;

        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }

        const result = await ExpoImagePicker.launchCameraAsync({
            allowsEditing: allowEditing,
            aspect: aspect,
            quality: quality,
        });

        if (!result.canceled && result.assets[0]) {
            setPreviewUri(result.assets[0].uri);
        }
    };

    const handleConfirm = async () => {
        if (!previewUri) return;

        if (uploadEndpoint) {
            // Upload vers le backend
            setUploading(true);
            try {
                const formData = new FormData();

                // Créer le blob pour l'upload
                const filename = previewUri.split('/').pop() || 'image.jpg';
                const match = /\.(\w+)$/.exec(filename);
                const type = match ? `image/${match[1]}` : 'image/jpeg';

                formData.append(uploadFieldName, {
                    uri: previewUri,
                    name: filename,
                    type,
                } as any);

                const response = await api.post(uploadEndpoint, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });

                // Retourner l'URL uploadée depuis le backend
                const uploadedUrl = response.data?.data?.url || response.data?.url || previewUri;
                onImageSelected(uploadedUrl);
                showSuccess('Image uploadée avec succès !');
            } catch (error) {
                logger.error('Upload error:', error);
                showError('Erreur lors de l\'upload');
                return;
            } finally {
                setUploading(false);
            }
        } else {
            // Retourner l'URI local
            onImageSelected(previewUri);
        }

        handleClose();
    };

    const handleClose = () => {
        setPreviewUri(null);
        setUploading(false);
        onClose();
    };

    const handleRetry = () => {
        setPreviewUri(null);
    };

    // ===========================================
    // RENDER
    // ===========================================

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={handleClose}
        >
            <View style={styles.overlay}>
                <View style={[styles.modal, { backgroundColor: theme.surface }]}>
                    {/* Header */}
                    <View style={styles.header}>
                        <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
                        <TouchableOpacity onPress={handleClose} accessibilityLabel="Fermer">
                            <Ionicons name="close" size={24} color={theme.textSecondary} />
                        </TouchableOpacity>
                    </View>

                    {/* Content */}
                    {previewUri ? (
                        // Preview mode
                        <View style={styles.previewContainer}>
                            <Image source={{ uri: previewUri }} style={styles.preview} />

                            <View style={styles.previewActions}>
                                <TouchableOpacity
                                    style={[styles.actionButton, { backgroundColor: theme.border }]}
                                    onPress={handleRetry}
                                    disabled={uploading}
                                >
                                    <Ionicons name="refresh" size={20} color={theme.text} />
                                    <Text style={[styles.actionText, { color: theme.text }]}>
                                        Changer
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[styles.actionButton, { backgroundColor: theme.primary }]}
                                    onPress={handleConfirm}
                                    disabled={uploading}
                                >
                                    {uploading ? (
                                        <ActivityIndicator size="small" color="#FFF" />
                                    ) : (
                                        <>
                                            <Ionicons name="checkmark" size={20} color="#FFF" />
                                            <Text style={[styles.actionText, { color: '#FFF' }]}>
                                                Confirmer
                                            </Text>
                                        </>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    ) : (
                        // Selection mode
                        <View style={styles.optionsContainer}>
                            {allowGallery && (
                                <TouchableOpacity
                                    style={[styles.optionButton, { backgroundColor: theme.background }]}
                                    onPress={handlePickFromGallery}
                                    accessibilityLabel="Choisir depuis la galerie"
                                    accessibilityRole="button"
                                >
                                    <View style={[styles.optionIcon, { backgroundColor: theme.primary + '15' }]}>
                                        <Ionicons name="images" size={32} color={theme.primary} />
                                    </View>
                                    <Text style={[styles.optionTitle, { color: theme.text }]}>
                                        Galerie
                                    </Text>
                                    <Text style={[styles.optionSubtitle, { color: theme.textSecondary }]}>
                                        Choisir une photo existante
                                    </Text>
                                </TouchableOpacity>
                            )}

                            {allowCamera && Platform.OS !== 'web' && (
                                <TouchableOpacity
                                    style={[styles.optionButton, { backgroundColor: theme.background }]}
                                    onPress={handleTakePhoto}
                                    accessibilityLabel="Prendre une photo"
                                    accessibilityRole="button"
                                >
                                    <View style={[styles.optionIcon, { backgroundColor: theme.secondary + '15' }]}>
                                        <Ionicons name="camera" size={32} color={theme.secondary} />
                                    </View>
                                    <Text style={[styles.optionTitle, { color: theme.text }]}>
                                        Caméra
                                    </Text>
                                    <Text style={[styles.optionSubtitle, { color: theme.textSecondary }]}>
                                        Prendre une nouvelle photo
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    )}
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.lg,
    },
    modal: {
        width: '100%',
        maxWidth: 400,
        borderRadius: BorderRadius.xl,
        ...Shadows.lg,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: Spacing.lg,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(0,0,0,0.05)',
    },
    title: {
        fontSize: FontSize.xl,
        fontWeight: '600',
    },
    optionsContainer: {
        padding: Spacing.lg,
        gap: Spacing.md,
    },
    optionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        borderRadius: BorderRadius.lg,
        gap: Spacing.md,
    },
    optionIcon: {
        width: 56,
        height: 56,
        borderRadius: BorderRadius.md,
        justifyContent: 'center',
        alignItems: 'center',
    },
    optionTitle: {
        fontSize: FontSize.lg,
        fontWeight: '600',
    },
    optionSubtitle: {
        fontSize: FontSize.sm,
        position: 'absolute',
        right: Spacing.md,
    },
    previewContainer: {
        padding: Spacing.lg,
        alignItems: 'center',
    },
    preview: {
        width: 200,
        height: 200,
        borderRadius: BorderRadius.lg,
        marginBottom: Spacing.lg,
    },
    previewActions: {
        flexDirection: 'row',
        gap: Spacing.md,
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.sm,
        paddingHorizontal: Spacing.lg,
        borderRadius: BorderRadius.md,
        gap: Spacing.xs,
    },
    actionText: {
        fontSize: FontSize.md,
        fontWeight: '600',
    },
});

export default ImagePicker;
