import React from 'react';
import { View, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Typography } from '../../components';
import { Spacing, BorderRadius, SemanticSpacing } from '../../constants';

interface RecipeStepForm {
  instruction: string;
  duration_min: number | null;
}

interface StepsFormProps {
  steps: RecipeStepForm[];
  updateStep: (index: number, field: string, value: any) => void;
  removeStep: (index: number) => void;
  addStep: () => void;
  theme: any;
}

export const StepsForm: React.FC<StepsFormProps> = ({
  steps, updateStep, removeStep, addStep, theme
}) => {
  return (
    <View style={styles.formSection}>
      <Typography variant="heading" style={{ marginBottom: Spacing.lg }}>{'👨‍🍳 Étapes de préparation'}</Typography>

      {steps.map((step, index) => (
        <View key={index} style={[styles.stepFormItem, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.stepFormHeader}>
            <View style={[styles.stepFormNumber, { backgroundColor: theme.primary }]}>
              <Typography variant="label" color={theme.onPrimary} style={{ textTransform: 'none', letterSpacing: 0 }}>{index + 1}</Typography>
            </View>
            {steps.length > 1 && (
              <TouchableOpacity onPress={() => removeStep(index)}>
                <Ionicons name="close-circle" size={24} color={theme.error} />
              </TouchableOpacity>
            )}
          </View>
          <TextInput
            style={[styles.input, styles.textArea, { backgroundColor: theme.surface, color: theme.text, borderColor: theme.border }]}
            value={step.instruction}
            onChangeText={(v) => updateStep(index, 'instruction', v)}
            placeholder={`Étape ${index + 1}...`}
            placeholderTextColor={theme.textLight}
            multiline
            numberOfLines={3}
          />
        </View>
      ))}

      <TouchableOpacity style={[styles.addButton, { borderColor: theme.primary }]} onPress={addStep}>
        <Ionicons name="add" size={20} color={theme.primary} />
        <Typography variant="body" color={theme.primary} style={{ fontWeight: '500' }}>Ajouter une étape</Typography>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  formSection: {
    marginBottom: SemanticSpacing.SectionGap,
  },
  stepFormItem: {
    borderRadius: BorderRadius.xl,
    padding: SemanticSpacing.CardPadding,
    marginBottom: Spacing.md,
    borderWidth: 1,
  },
  stepFormHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  stepFormNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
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
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderStyle: 'dashed',
    gap: Spacing.sm,
  },
});
