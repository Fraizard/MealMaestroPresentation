/**
 * Utilitaire pour formater l'affichage des macronutriments
 */

interface NutritionData {
  calories?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
  fiber_g?: number;
  // OpenFoodFacts format
  energy_kcal?: number;
  proteins?: number;
  carbohydrates?: number;
  fat?: number;
  fiber?: number;
}

/**
 * Formate les macros au format compact : "120 kcal • P:10 G:20 L:5 F:3"
 * Gère les deux formats (interne et OpenFoodFacts).
 * N'affiche que les valeurs > 0.
 */
export function formatMacros(nutrition: NutritionData | null | undefined): string | null {
  if (!nutrition) return null;

  const cal = nutrition.calories ?? nutrition.energy_kcal;
  const prot = nutrition.protein_g ?? nutrition.proteins;
  const carbs = nutrition.carbs_g ?? nutrition.carbohydrates;
  const fat = nutrition.fat_g ?? nutrition.fat;
  const fiber = nutrition.fiber_g ?? nutrition.fiber;

  if (cal == null && prot == null && carbs == null && fat == null) return null;

  const parts: string[] = [];
  if (cal != null) parts.push(`${Math.round(cal)} kcal`);

  const macros: string[] = [];
  if (prot != null && prot > 0) macros.push(`P:${Math.round(prot)}`);
  if (carbs != null && carbs > 0) macros.push(`G:${Math.round(carbs)}`);
  if (fat != null && fat > 0) macros.push(`L:${Math.round(fat)}`);
  if (fiber != null && fiber > 0) macros.push(`F:${Math.round(fiber)}`);

  if (macros.length > 0) parts.push(macros.join(' '));

  return parts.join(' • ');
}
