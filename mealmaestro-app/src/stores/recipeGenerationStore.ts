import { create } from 'zustand';
import { recipeService } from '../services';
import { logger } from '../utils/logger';
import { extractErrorMessage } from '../utils/errors';

interface RecipeGenerationState {
    isGenerating: boolean;
    generatedData: any | null;
    generatedImageUri: string | null;
    generationError: string | null;

    startGeneration: (prompt: string) => void;
    startImageGeneration: (imageUri: string) => void;
    clearResult: () => void;
}

export const useRecipeGenerationStore = create<RecipeGenerationState>((set, get) => ({
    isGenerating: false,
    generatedData: null,
    generatedImageUri: null,
    generationError: null,

    startGeneration: (prompt: string) => {
        if (get().isGenerating) return;
        set({ isGenerating: true, generatedData: null, generatedImageUri: null, generationError: null });

        // Fire and forget — l'utilisateur peut naviguer librement pendant la génération
        (async () => {
            try {
                const response = await recipeService.generateFromText(prompt);
                if (response.success && response.data) {
                    set({ generatedData: response.data, isGenerating: false });
                } else {
                    set({ generationError: 'Erreur lors de la génération', isGenerating: false });
                }
            } catch (error: unknown) {
                logger.error('[RecipeGenerationStore] Generation error:', error);
                const msg = extractErrorMessage(error, 'Erreur de génération IA');
                set({ generationError: msg, isGenerating: false });
            }
        })();
    },

    startImageGeneration: (imageUri: string) => {
        if (get().isGenerating) return;
        set({ isGenerating: true, generatedData: null, generatedImageUri: null, generationError: null });

        // Fire and forget — l'utilisateur peut naviguer librement pendant l'analyse
        (async () => {
            try {
                const response = await recipeService.importFromImage(imageUri);
                if (response.success && response.data) {
                    set({ generatedData: response.data, generatedImageUri: imageUri, isGenerating: false });
                } else {
                    set({ generationError: 'Erreur lors de l\'analyse de l\'image', isGenerating: false });
                }
            } catch (error: unknown) {
                logger.error('[RecipeGenerationStore] Image generation error:', error);
                const msg = extractErrorMessage(error, 'Erreur d\'analyse de l\'image');
                set({ generationError: msg, isGenerating: false });
            }
        })();
    },

    clearResult: () => {
        set({ generatedData: null, generatedImageUri: null, generationError: null });
    },
}));
