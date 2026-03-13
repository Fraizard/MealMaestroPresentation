/**
 * Meal type labels and helpers
 */

const MEAL_LABELS: Record<string, string> = {
    breakfast: 'Petit-déj',
    lunch: 'Déjeuner',
    dinner: 'Dîner',
    snack: 'Goûter',
};

export function getMealLabel(type: string): string {
    return MEAL_LABELS[type] ?? type;
}
