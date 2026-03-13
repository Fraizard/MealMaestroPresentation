/**
 * ShareButton - Bouton de partage avec React Native Share API
 * 
 * Permet de partager du contenu (texte, lien, etc.) via les apps natives.
 * 
 * @example
 * <ShareButton
 *   message="Rejoins mon foyer sur MealMaestro !"
 *   url="https://mealmaestro.app/join/ABC123"
 *   title="Invitation MealMaestro"
 * />
 */

import React, { useState } from 'react';
import {
    Share,
    Platform,
    Alert,
    ViewStyle,
} from 'react-native';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';
import AnimatedButton from './AnimatedButton';
import { useToast } from '../contexts';
import { logger } from '../utils/logger';

interface ShareButtonProps {
    /** Message à partager */
    message: string;
    /** URL à inclure (optionnel) */
    url?: string;
    /** Titre du partage (Android) */
    title?: string;
    /** Sujet (pour email) */
    subject?: string;
    /** Variante du bouton */
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'gradient' | 'glass';
    /** Taille du bouton */
    size?: 'small' | 'medium' | 'large';
    /** Texte du bouton */
    buttonTitle?: string;
    /** Icône du bouton */
    icon?: 'share-outline' | 'share-social-outline' | 'send-outline' | 'paper-plane-outline';
    /** Pleine largeur */
    fullWidth?: boolean;
    /** Style du container */
    style?: ViewStyle;
    /** Callback après partage réussi */
    onShareComplete?: () => void;
    /** Callback si partage annulé */
    onShareDismissed?: () => void;
    /** Disabled */
    disabled?: boolean;
}

const ShareButton: React.FC<ShareButtonProps> = ({
    message,
    url,
    title,
    subject,
    variant = 'primary',
    size = 'medium',
    buttonTitle = 'Partager',
    icon = 'share-outline',
    fullWidth = false,
    style,
    onShareComplete,
    onShareDismissed,
    disabled = false,
}) => {
    const { showSuccess, showError } = useToast();
    const [sharing, setSharing] = useState(false);

    const handleShare = async () => {
        if (disabled || sharing) return;

        setSharing(true);

        // Haptic feedback
        if (Platform.OS !== 'web') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }

        // Construire le message complet
        const fullMessage = url ? `${message}\n\n${url}` : message;

        try {
            if (Platform.OS === 'web') {
                // Sur web, utiliser l'API Web Share ou fallback sur clipboard
                if (navigator.share) {
                    await navigator.share({
                        title: title || 'MealMaestro',
                        text: message,
                        url: url,
                    });
                    showSuccess('Partagé avec succès !');
                    onShareComplete?.();
                } else if (navigator.clipboard) {
                    await navigator.clipboard.writeText(fullMessage);
                    showSuccess('Copié dans le presse-papiers !');
                    onShareComplete?.();
                } else {
                    showError('Partage non disponible sur ce navigateur');
                }
            } else {
                // Sur mobile, utiliser React Native Share
                const result = await Share.share(
                    {
                        message: fullMessage,
                        title: title,
                        url: Platform.OS === 'ios' ? url : undefined, // iOS gère l'URL séparément
                    },
                    {
                        subject: subject || title,
                        dialogTitle: title || 'Partager',
                    }
                );

                if (result.action === Share.sharedAction) {
                    if (result.activityType) {
                        // Partagé avec une app spécifique (iOS)
                        logger.info('Shared via:', result.activityType);
                    }
                    showSuccess('Partagé avec succès !');
                    onShareComplete?.();
                } else if (result.action === Share.dismissedAction) {
                    // Partage annulé
                    onShareDismissed?.();
                }
            }
        } catch (error: any) {
            if (error.message !== 'User did not share') {
                logger.error('Share error:', error);
                showError('Erreur lors du partage');
            }
        } finally {
            setSharing(false);
        }
    };

    return (
        <AnimatedButton
            onPress={handleShare}
            title={buttonTitle}
            icon={icon}
            variant={variant}
            size={size}
            fullWidth={fullWidth}
            style={style}
            disabled={disabled}
            loading={sharing}
            accessibilityLabel={`Partager : ${message.substring(0, 50)}`}
            accessibilityHint="Ouvre les options de partage"
        />
    );
};

export default ShareButton;
