import React from 'react';
import { View, StyleSheet, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Typography } from '../../components';
import { Spacing, BorderRadius, SemanticSpacing } from '../../constants';

interface ImagePickerSectionProps {
  recipeImage: string | null;
  setRecipeImage: (value: string | null) => void;
  aiLoading: boolean;
  handleImportFromImage: () => void;
  setShowImportModal: (value: boolean) => void;
  pickRecipeImage: () => void;
  theme: any;
}

export const ImagePickerSection: React.FC<ImagePickerSectionProps> = ({
  recipeImage, setRecipeImage, aiLoading, handleImportFromImage, setShowImportModal, pickRecipeImage, theme
}) => {
  return (
    <View style={styles.container}>
      {/* AI Import Section */}
      <View style={[styles.aiImportSection, { backgroundColor: theme.primary + '10', borderColor: theme.primary + '30' }]}>
        <Typography variant="body" color={theme.primary} align="center" style={{ fontWeight: '600', marginBottom: Spacing.sm }}>
          {'✨ Import rapide avec l\'IA'}
        </Typography>
        <View style={styles.aiImportButtons}>
          <TouchableOpacity
            style={[styles.aiImportButton, { backgroundColor: theme.surface, borderColor: theme.primary }, aiLoading && styles.buttonDisabled]}
            onPress={handleImportFromImage}
            disabled={aiLoading}
            accessibilityLabel="Importer depuis une photo"
            accessibilityRole="button"
          >
            <Ionicons name="camera" size={24} color={theme.primary} />
            <Typography variant="bodySmall" color={theme.primary} style={{ fontWeight: '500' }}>Photo</Typography>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.aiImportButton, { backgroundColor: theme.surface, borderColor: theme.primary }, aiLoading && styles.buttonDisabled]}
            onPress={() => setShowImportModal(true)}
            disabled={aiLoading}
            accessibilityLabel="Générer une recette avec l'IA"
            accessibilityRole="button"
          >
            <Ionicons name="sparkles" size={24} color={theme.primary} />
            <Typography variant="bodySmall" color={theme.primary} style={{ fontWeight: '500' }}>Générer</Typography>
          </TouchableOpacity>
        </View>
        {aiLoading && (
          <View style={styles.aiLoadingContainer}>
            <ActivityIndicator size="small" color={theme.primary} />
            <Typography variant="bodySmall" color={theme.textSecondary}>Analyse en cours...</Typography>
          </View>
        )}
      </View>

      <View style={[styles.divider, { backgroundColor: theme.border }]} />

      {/* Image de couverture */}
      <Typography variant="label" color={theme.textSecondary} style={{ marginBottom: Spacing.xs }}>Photo de la recette</Typography>
      <TouchableOpacity
        style={styles.imagePickerContainer}
        onPress={pickRecipeImage}
        accessibilityLabel="Choisir une image de couverture"
      >
        {recipeImage ? (
          <View style={styles.imagePreviewContainer}>
            <Image source={{ uri: recipeImage }} style={styles.imagePreview} />
            <View style={styles.imageOverlay}>
              <Ionicons name="camera" size={24} color={theme.onPrimary} />
              <Typography variant="bodySmall" color={theme.onPrimary} style={{ fontWeight: '500' }}>Changer</Typography>
            </View>
          </View>
        ) : (
          <View style={[styles.imagePlaceholder, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Ionicons name="image-outline" size={48} color={theme.textLight} />
            <Typography variant="bodySmall" color={theme.textLight} style={{ marginTop: Spacing.xs }}>Ajouter une photo</Typography>
          </View>
        )}
      </TouchableOpacity>
      {recipeImage && (
        <TouchableOpacity
          style={styles.removeImageButton}
          onPress={() => setRecipeImage(null)}
        >
          <Typography variant="bodySmall" color={theme.error}>Supprimer l'image</Typography>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
  },
  aiImportSection: {
    borderRadius: BorderRadius.xl,
    padding: SemanticSpacing.CardPadding,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  aiImportButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.lg,
  },
  aiImportButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    gap: Spacing.xs,
  },
  aiLoadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  divider: {
    height: 1,
    marginVertical: Spacing.md,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  imagePickerContainer: {
    marginBottom: Spacing.md,
  },
  imagePreviewContainer: {
    position: 'relative',
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
  },
  imagePreview: {
    width: '100%',
    height: 200,
    borderRadius: BorderRadius.xl,
  },
  imageOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  imagePlaceholder: {
    height: 150,
    borderRadius: BorderRadius.xl,
    borderWidth: 2,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeImageButton: {
    alignSelf: 'center',
    paddingVertical: Spacing.xs,
  },
});
