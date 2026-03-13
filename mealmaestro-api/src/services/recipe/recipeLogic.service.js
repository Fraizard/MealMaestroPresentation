const parseJsonSafely = (value) => {
  if (!value) return null;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch (error) {
      return null;
    }
  }
  return value;
};

const getUnitToGramFactor = (unit) => {
  if (!unit) return 0;
  const normalized = String(unit).trim().toLowerCase();

  const factors = {
    g: 1, gr: 1, gramme: 1, grammes: 1,
    kg: 1000, kilo: 1000, kilogramme: 1000, kilogrammes: 1000,
    ml: 1, millilitre: 1, millilitres: 1,
    cl: 10, centilitre: 10, centilitres: 10,
    l: 1000, litre: 1000, litres: 1000,
    'c.à.s': 15, cas: 15, cs: 15, 'cuillère à soupe': 15, 'cuillere a soupe': 15,
    'c.à.c': 5, cac: 5, cc: 5, 'cuillère à café': 5, 'cuillere a cafe': 5,
    pincée: 1, pincee: 1,
    piece: 100, 'pièce': 100, pieces: 100, 'pièces': 100,
    unite: 100, unité: 100, unites: 100, unités: 100
  };

  return factors[normalized] || 0;
};

const computeNutritionPerServingFromIngredients = (items, servings) => {
  if (!Array.isArray(items) || items.length === 0) return null;

  let totalCalories = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;
  let totalFiber = 0;

  for (const item of items) {
    const nutrition = parseJsonSafely(item?.nutrition_per_100g);
    if (!nutrition || typeof nutrition !== 'object') continue;

    const quantity = Number(item?.quantity || 0);
    const factor = getUnitToGramFactor(item?.unit);
    if (!Number.isFinite(quantity) || quantity <= 0 || factor <= 0) continue;

    const ratio = (quantity * factor) / 100;
    totalCalories += (Number(nutrition.calories) || 0) * ratio;
    totalProtein += (Number(nutrition.protein_g) || 0) * ratio;
    totalCarbs += (Number(nutrition.carbs_g) || 0) * ratio;
    totalFat += (Number(nutrition.fat_g) || 0) * ratio;
    totalFiber += (Number(nutrition.fiber_g) || 0) * ratio;
  }

  const servingsCount = Number(servings) > 0 ? Number(servings) : 1;
  const perServing = {
    calories: totalCalories / servingsCount,
    protein_g: totalProtein / servingsCount,
    carbs_g: totalCarbs / servingsCount,
    fat_g: totalFat / servingsCount,
    fiber_g: totalFiber / servingsCount
  };

  const hasAnyValue = Object.values(perServing).some((v) => Number(v) > 0);
  return hasAnyValue ? perServing : null;
};

/**
 * Transforme la sortie Sequelize pour renommer recipeIngredients → ingredients
 * afin de correspondre au contrat attendu par le frontend
 */
const formatRecipe = (recipe) => {
  const json = recipe.toJSON ? recipe.toJSON() : { ...recipe };
  if (json.recipeIngredients) {
    json.ingredients = json.recipeIngredients;
    delete json.recipeIngredients;
  }
  return json;
};

module.exports = {
  parseJsonSafely,
  getUnitToGramFactor,
  computeNutritionPerServingFromIngredients,
  formatRecipe
};
