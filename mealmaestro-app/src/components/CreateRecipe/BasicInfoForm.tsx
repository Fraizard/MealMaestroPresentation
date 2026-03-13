import React from 'react';
import { View, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator, Image, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Typography } from '../../components';
import { Spacing, BorderRadius, SemanticSpacing } from '../../constants';
import * as ImagePicker from 'expo-image-picker';

interface BasicInfoFormProps {
  title: string;
  setTitle: (value: string) => void;
  description: string;
  setDescription: (value: string) => void;
  videoUrl: string;
  setVideoUrl: (value: string) => void;
  category: string;
  setCategory: (value: string) => void;
  categories: Array<{ id: string, label: string }>;
  difficulty: string;
  setDifficulty: (value: 'easy' | 'medium' | 'hard') => void;
  difficulties: Array<{ id: string, label: string }>;
  prepTime: string;
  setPrepTime: (value: string) => void;
  cookTime: string;
  setCookTime: (value: string) => void;
  servings: string;
  setServings: (value: string) => void;
  theme: any;
}

export const BasicInfoForm: React.FC<BasicInfoFormProps> = ({
  title, setTitle,
  description, setDescription,
  videoUrl, setVideoUrl,
  category, setCategory, categories,
  difficulty, setDifficulty, difficulties,
  prepTime, setPrepTime,
  cookTime, setCookTime,
  servings, setServings,
  theme
}) => {
  return (
    <View style={styles.formSection}>

      <Typography variant="heading" style={{ marginBottom: Spacing.lg }}>{'📝 Informations générales'}</Typography>

      <Typography variant="label" color={theme.textSecondary} style={{ marginBottom: Spacing.xs, marginTop: Spacing.md }}>Titre de la recette *</Typography>
      <TextInput
        style={[styles.input, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.border }]}
        value={title}
        onChangeText={setTitle}
        placeholder="Ex: Poulet rôti aux herbes"
        placeholderTextColor={theme.textLight}
        accessibilityLabel="Titre de la recette"
      />

      <Typography variant="label" color={theme.textSecondary} style={{ marginBottom: Spacing.xs, marginTop: Spacing.md }}>Description</Typography>
      <TextInput
        style={[styles.input, styles.textArea, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.border }]}
        value={description}
        onChangeText={setDescription}
        placeholder="Décrivez votre recette..."
        placeholderTextColor={theme.textLight}
        multiline
        numberOfLines={3}
        accessibilityLabel="Description de la recette"
      />



      <Typography variant="label" color={theme.textSecondary} style={{ marginBottom: Spacing.xs, marginTop: Spacing.md }}>Vidéo (YouTube, TikTok, Instagram)</Typography>
      <TextInput
        style={[styles.input, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.border }]}
        value={videoUrl}
        onChangeText={setVideoUrl}
        placeholder="https://youtube.com/watch?v=..."
        placeholderTextColor={theme.textLight}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel="URL de la vidéo"
      />

      <Typography variant="label" color={theme.textSecondary} style={{ marginBottom: Spacing.xs, marginTop: Spacing.md }}>Catégorie</Typography>
      <View style={styles.chipContainer}>
        {categories.map(cat => (
          <TouchableOpacity
            key={cat.id}
            style={[
              styles.chip,
              { backgroundColor: theme.surface, borderColor: theme.border },
              category === cat.id && { backgroundColor: theme.primary + '20', borderColor: theme.primary }
            ]}
            onPress={() => setCategory(cat.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected: category === cat.id }}
            accessibilityLabel={cat.label}
          >
            <Typography
              variant="bodySmall"
              color={category === cat.id ? theme.primary : theme.textSecondary}
              style={category === cat.id ? { fontWeight: '500' } : undefined}
            >
              {cat.label}
            </Typography>
          </TouchableOpacity>
        ))}
      </View>

      <Typography variant="label" color={theme.textSecondary} style={{ marginBottom: Spacing.xs, marginTop: Spacing.md }}>Difficulté</Typography>
      <View style={styles.chipContainer}>
        {difficulties.map(diff => (
          <TouchableOpacity
            key={diff.id}
            style={[
              styles.chip,
              { backgroundColor: theme.surface, borderColor: theme.border },
              difficulty === diff.id && { backgroundColor: theme.primary + '20', borderColor: theme.primary }
            ]}
            onPress={() => setDifficulty(diff.id as any)}
            accessibilityRole="radio"
            accessibilityState={{ selected: difficulty === diff.id }}
            accessibilityLabel={diff.label}
          >
            <Typography
              variant="bodySmall"
              color={difficulty === diff.id ? theme.primary : theme.textSecondary}
              style={difficulty === diff.id ? { fontWeight: '500' } : undefined}
            >
              {diff.label}
            </Typography>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.row}>
        <View style={styles.halfInput}>
          <Typography variant="label" color={theme.textSecondary} style={{ marginBottom: Spacing.xs, marginTop: Spacing.md }}>{'⏱️ Préparation (min)'}</Typography>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.border }]}
            value={prepTime}
            onChangeText={setPrepTime}
            keyboardType="numeric"
            placeholder="15"
          />
        </View>
        <View style={styles.halfInput}>
          <Typography variant="label" color={theme.textSecondary} style={{ marginBottom: Spacing.xs, marginTop: Spacing.md }}>{'🔥 Cuisson (min)'}</Typography>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.border }]}
            value={cookTime}
            onChangeText={setCookTime}
            keyboardType="numeric"
            placeholder="30"
          />
        </View>
      </View>

      <Typography variant="label" color={theme.textSecondary} style={{ marginBottom: Spacing.xs, marginTop: Spacing.md }}>{'👥 Portions'}</Typography>
      <TextInput
        style={[styles.input, { width: 100, backgroundColor: theme.surface, color: theme.text, borderColor: theme.border }]}
        value={servings}
        onChangeText={setServings}
        keyboardType="numeric"
        placeholder="1"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  formSection: {
    marginBottom: SemanticSpacing.SectionGap,
  },
  input: {
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    height: 52,
    borderWidth: 1,
  },
  textArea: {
    minHeight: 80,
    height: undefined,
    textAlignVertical: 'top',
    borderRadius: BorderRadius.xl,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  halfInput: {
    flex: 1,
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
  },

});
