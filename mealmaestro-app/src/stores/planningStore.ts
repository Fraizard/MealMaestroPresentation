import { create } from 'zustand';
import { planningService } from '../services/planning.service';
import { logger } from '../utils/logger';
import { extractErrorMessage } from '../utils/errors';

interface PlanningState {
    isGenerating: boolean;
    generatedData: any | null;
    generationStartDate: string | null;
    generationError: string | null;

    startGeneration: (options?: { useStock?: boolean; canCreateNew?: boolean; startDate?: string; daysToGenerate?: number }) => void;
    clearResult: () => void;
}

export const usePlanningStore = create<PlanningState>((set, get) => ({
    isGenerating: false,
    generatedData: null,
    generationStartDate: null,
    generationError: null,

    startGeneration: (options = {}) => {
        if (get().isGenerating) return;
        set({ isGenerating: true, generatedData: null, generationStartDate: null, generationError: null });

        // Fire and forget — n'est pas await, l'utilisateur peut naviguer librement
        (async () => {
            try {
                const result = await planningService.generateAIPlanning({
                    useStock: options.useStock ?? true,
                    canCreateNew: options.canCreateNew ?? true,
                    startDate: options.startDate,
                    daysToGenerate: options.daysToGenerate,
                });

                if (result.success && result.data) {
                    set({ generatedData: result.data, generationStartDate: options.startDate || null, isGenerating: false });
                } else {
                    set({
                        generationError: result.message || 'Erreur lors de la génération IA',
                        isGenerating: false,
                    });
                }
            } catch (error: unknown) {
                logger.error('[PlanningStore] Generation error:', error);
                const msg = extractErrorMessage(error, 'Erreur de génération IA');
                set({ generationError: msg, isGenerating: false });
            }
        })();
    },

    clearResult: () => {
        set({ generatedData: null, generationStartDate: null, generationError: null });
    },
}));
