/**
 * Calcule les valeurs nutritionnelles de référence quand le profil utilisateur est incomplet.
 * Utilise Harris-Benedict pour le métabolisme de base + facteurs d'activité et d'objectif.
 */

/**
 * Calcule l'âge à partir de la date de naissance
 */
const calculateAge = (birthDate) => {
    if (!birthDate) return null;
    const today = new Date();
    const birth = new Date(birthDate);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
        age--;
    }
    return age;
};

/**
 * Facteurs d'activité pour Harris-Benedict
 */
const ACTIVITY_MULTIPLIERS = {
    sedentary: 1.2,
    moderate: 1.55,
    active: 1.725,
    athlete: 1.9
};

/**
 * Ajustement selon l'objectif
 */
const GOAL_ADJUSTMENTS = {
    lose: -400,
    maintain: 0,
    gain: 300
};

/**
 * Calcule le métabolisme de base (Harris-Benedict révisé)
 */
const calculateBMR = (gender, weightKg, heightCm, age) => {
    if (!weightKg || !heightCm || !age) return null;

    if (gender === 'male') {
        return 88.362 + (13.397 * weightKg) + (4.799 * heightCm) - (5.677 * age);
    }
    // female / other — on utilise la formule féminine par défaut
    return 447.593 + (9.247 * weightKg) + (3.098 * heightCm) - (4.330 * age);
};

/**
 * Calcule les calories journalières cibles
 */
const calculateDailyCalories = (gender, weightKg, heightCm, age, activityLevel, goal) => {
    const bmr = calculateBMR(gender, weightKg, heightCm, age);
    if (!bmr) return null;

    const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] || ACTIVITY_MULTIPLIERS.moderate;
    const adjustment = GOAL_ADJUSTMENTS[goal] || 0;

    return Math.round(bmr * multiplier + adjustment);
};

/**
 * Calcule les macros par défaut basées sur les calories cibles et l'objectif
 * Ratios adaptés selon l'objectif :
 * - Perte : 35% prot / 35% gluc / 30% lip
 * - Maintien : 25% prot / 45% gluc / 30% lip
 * - Gain : 30% prot / 45% gluc / 25% lip
 */
const calculateDefaultMacros = (dailyCalories, goal) => {
    if (!dailyCalories) return null;

    const ratios = {
        lose: { protein: 0.35, carbs: 0.35, fat: 0.30 },
        maintain: { protein: 0.25, carbs: 0.45, fat: 0.30 },
        gain: { protein: 0.30, carbs: 0.45, fat: 0.25 }
    };

    const r = ratios[goal] || ratios.maintain;

    return {
        protein_g: Math.round((dailyCalories * r.protein) / 4),   // 4 cal/g
        carbs_g: Math.round((dailyCalories * r.carbs) / 4),       // 4 cal/g
        fat_g: Math.round((dailyCalories * r.fat) / 9),           // 9 cal/g
        fiber_g: Math.round(dailyCalories / 100)                   // ~1g / 100 kcal
    };
};

/**
 * Calcule le budget par défaut en fonction du nombre de membres
 */
const calculateDefaultBudget = (memberCount) => {
    // ~40€/personne/semaine (moyenne française INSEE)
    return (memberCount || 1) * 40;
};

/**
 * Enrichit le profil utilisateur avec des valeurs de référence si manquantes
 * @param {Object} profile - Profil utilisateur brut (JSON)
 * @param {number} memberCount - Nombre de membres du foyer
 * @returns {Object} Profil enrichi avec champs calculés
 */
const enrichProfileWithDefaults = (profile, memberCount = 1) => {
    const enriched = { ...profile };

    // Âge
    enriched._age = calculateAge(profile.birth_date);

    // Calories cibles
    if (!enriched.daily_calories_target) {
        enriched.daily_calories_target = calculateDailyCalories(
            enriched.gender,
            enriched.weight_kg ? parseFloat(enriched.weight_kg) : null,
            enriched.height_cm ? parseFloat(enriched.height_cm) : null,
            enriched._age,
            enriched.activity_level,
            enriched.goal
        );
        enriched._calories_source = 'calculé (Harris-Benedict)';
    } else {
        enriched._calories_source = 'renseigné par l\'utilisateur';
    }

    // Macros cibles
    const macros = calculateDefaultMacros(enriched.daily_calories_target, enriched.goal);
    if (!enriched.target_protein_g && macros) {
        enriched.target_protein_g = macros.protein_g;
        enriched._macros_source = 'calculé';
    }
    if (!enriched.target_carbs_g && macros) {
        enriched.target_carbs_g = macros.carbs_g;
    }
    if (!enriched.target_fat_g && macros) {
        enriched.target_fat_g = macros.fat_g;
    }
    if (!enriched.target_fiber_g && macros) {
        enriched.target_fiber_g = macros.fiber_g;
    }

    // Budget
    if (!enriched.weekly_budget) {
        enriched.weekly_budget = calculateDefaultBudget(memberCount);
        enriched._budget_source = 'estimé (~40€/personne/semaine)';
    }

    // Repas par jour
    if (!enriched.meals_per_day) {
        enriched.meals_per_day = { breakfast: true, lunch: true, dinner: true, snack: false };
    }

    return enriched;
};

module.exports = {
    calculateAge,
    calculateBMR,
    calculateDailyCalories,
    calculateDefaultMacros,
    calculateDefaultBudget,
    enrichProfileWithDefaults
};
