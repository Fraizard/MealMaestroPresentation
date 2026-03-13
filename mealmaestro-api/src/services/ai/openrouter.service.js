const OpenAI = require("openai");
const fs = require('fs');
const { ApiError, logger } = require('../../utils');

// Initialiser le client OpenRouter
const openai = new OpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY,
    timeout: 120000, // 2 min — modèles gratuits lents
    defaultHeaders: {
        "HTTP-Referer": "https://mealmaestro.app",
        "X-Title": "MealMaestro",
    }
});

const MODEL_NAME = process.env.AI_MODEL || "nvidia/nemotron-nano-12b-v2-vl:free";
const PLANNING_MODEL = process.env.AI_PLANNING_MODEL || MODEL_NAME;
const MAX_RETRIES = parseInt(process.env.AI_MAX_RETRIES || '2', 10);
const MAX_RECIPES_FOR_PROMPT = parseInt(process.env.AI_PROMPT_MAX_RECIPES || '20', 10);
const MAX_RECIPE_INGREDIENTS = parseInt(process.env.AI_PROMPT_MAX_RECIPE_INGREDIENTS || '10', 10);
const MAX_STOCK_FOR_PROMPT = parseInt(process.env.AI_PROMPT_MAX_STOCK_ITEMS || '35', 10);
const MAX_CUSTOM_INSTRUCTIONS = parseInt(process.env.AI_PROMPT_MAX_INSTRUCTIONS_CHARS || '800', 10);

/**
 * Vérifie que la clé OpenRouter est configurée avant tout appel API
 */
const ensureOpenRouterKey = () => {
    if (!process.env.OPENROUTER_API_KEY) {
        throw new Error("OPENROUTER_API_KEY is not defined");
    }
};

/**
 * Convertit une image locale en Base64DataURI pour l'envoi API
 */
const encodeImageToBase64 = (filePath) => {
    try {
        const imageBuffer = fs.readFileSync(filePath);
        const base64Image = imageBuffer.toString('base64');
        return `data:image/jpeg;base64,${base64Image}`;
    } catch (error) {
        logger.error("Error encoding image:", error);
        throw new Error("Failed to process image file");
    }
};

/**
 * Répare un JSON tronqué en fermant les structures ouvertes
 */
const repairTruncatedJson = (text) => {
    const stack = [];
    let inString = false;
    let escapeNext = false;

    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (escapeNext) { escapeNext = false; continue; }
        if (char === '\\' && inString) { escapeNext = true; continue; }
        if (char === '"') { inString = !inString; continue; }
        if (inString) continue;
        if (char === '{' || char === '[') stack.push(char);
        else if (char === '}' && stack.length > 0 && stack[stack.length - 1] === '{') stack.pop();
        else if (char === ']' && stack.length > 0 && stack[stack.length - 1] === '[') stack.pop();
    }

    if (stack.length === 0 && !inString) return text;

    let result = text.trimEnd();
    // Enlever la virgule ou le token incomplet en fin
    result = result.replace(/,\s*$/, '');
    // Fermer une chaîne tronquée
    if (inString) result += '"';
    // Fermer les structures dans l'ordre inverse
    result += stack.map(c => c === '{' ? '}' : ']').reverse().join('');
    return result;
};

/**
 * Nettoie le JSON retourné par l'IA (enlève les balises markdown et extrait le JSON)
 */
const cleanJson = (text) => {
    if (!text) return '{}';

    // Enlever les balises markdown ```json ... ```
    let cleaned = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();

    // Extraire le JSON depuis le premier { (gère les réponses tronquées sans } final)
    const startIdx = cleaned.indexOf('{');
    if (startIdx >= 0) {
        cleaned = cleaned.slice(startIdx);
        const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
        if (jsonMatch) cleaned = jsonMatch[0];
        // Sinon: JSON tronqué → on garde jusqu'à la fin, repairTruncatedJson va fermer
    }

    // Nettoyer les trailing commas invalides en JSON
    cleaned = cleaned.replace(/,(\s*[}\]])/g, '$1');

    // Supprimer les commentaires JS qui pourraient être présents
    cleaned = cleaned.replace(/\/\/.*$/gm, '');

    // Réparer le JSON si toujours invalide (tronqué par la limite de tokens)
    try {
        JSON.parse(cleaned);
    } catch (_) {
        cleaned = repairTruncatedJson(cleaned);
    }

    return cleaned;
};

const openrouterService = {
    /**
     * Extrait une recette depuis un fichier image
     */
    extractRecipeFromFile: async (filePath) => {
        ensureOpenRouterKey();

        const base64Image = encodeImageToBase64(filePath);

        try {
            const completion = await openai.chat.completions.create({
                model: MODEL_NAME,
                messages: [
                    {
                        role: "user",
                        content: [
                            {
                                type: "text",
                                text: `Tu es un expert culinaire. Analyse cette image et extrait la recette complète.
Réponds UNIQUEMENT avec un JSON valide respectant strictement cette structure :
{
    "title": "Nom de la recette",
    "description": "Brève description appétissante",
    "category": "appetizer|starter|main|side|dessert|snack|breakfast|drink|sauce|other",
    "prep_time_min": 15,
    "cook_time_min": 30,
    "servings": 4,
    "difficulty": "easy|medium|hard",
    "ingredients": [
        { "ingredient_name": "Nom simple et standard en français (ex: Tomate, Bœuf haché, Crème fraîche)", "quantity": 100, "unit": "g" }
    ],
    "steps": [
        { "instruction": "Texte détaillé de l'étape", "duration_min": 5 }
    ]
}
Règles :
- Langue FR obligatoire
- Quantités estimées si non lisibles
- NOMS D'INGRÉDIENTS : utilise des noms simples, génériques et courants en français (ex: "Pomme de terre" pas "Grenailles", "Emmental" pas "Fromage râpé Président")
- prep_time_min = temps de préparation réel (découpe, assemblage)
- cook_time_min = temps de cuisson réel (four, poêle, etc.), 0 si pas de cuisson
- servings = nombre de portions réaliste
- difficulty = easy (< 30 min, technique simple), medium (30-60 min), hard (> 60 min ou technique avancée)
- category = type de plat (main pour plat principal, starter pour entrée, etc.)
- Unités : g, kg, ml, L, c.à.s, c.à.c, pincée, pièce`
                            },
                            {
                                type: "image_url",
                                image_url: {
                                    url: base64Image
                                }
                            }
                        ]
                    }
                ]
            });

            const content = completion?.choices?.[0]?.message?.content;
            if (!content) {
                throw new Error("Réponse IA invalide ou vide (aucun contenu dans choices[0])");
            }
            return JSON.parse(cleanJson(content));

        } catch (error) {
            logger.error("OpenRouter Extraction Error:", error);
            throw new Error("Failed to extract recipe via OpenRouter");
        }
    },

    /**
     * Génère une recette à partir d'une description textuelle libre
     * Ex: "poulet curry 3 personnes sportives" -> recette complète
     */
    generateRecipeFromText: async (description) => {
        ensureOpenRouterKey();

        try {
            const completion = await openai.chat.completions.create({
                model: MODEL_NAME,
                messages: [
                    {
                        role: "user",
                        content: `Tu es un chef cuisinier expert. L'utilisateur te donne une idée de recette.
Génère une recette complète, détaillée et réaliste basée sur cette description :

"${description}"

Réponds UNIQUEMENT avec un JSON valide respectant strictement cette structure :
{
    "title": "Nom de la recette",
    "description": "Brève description appétissante",
    "category": "appetizer|starter|main|side|dessert|snack|breakfast|drink|sauce|other",
    "prep_time_min": 15,
    "cook_time_min": 30,
    "servings": 4,
    "difficulty": "easy|medium|hard",
    "ingredients": [
        { "ingredient_name": "Nom simple et standard en français", "quantity": 100, "unit": "g" }
    ],
    "steps": [
        { "instruction": "Texte détaillé de l'étape avec les gestes précis", "duration_min": 5 }
    ]
}
Règles :
- Langue FR obligatoire, étapes détaillées
- NOMS D'INGRÉDIENTS : utilise des noms simples, génériques et courants en français (ex: "Pomme de terre" pas "Grenailles", "Emmental" pas "Fromage râpé Président")
- prep_time_min = temps de préparation réel (découpe, assemblage)
- cook_time_min = temps de cuisson réel (four, poêle, etc.), 0 si pas de cuisson
- servings = nombre de portions réaliste adapté à la description
- difficulty = easy (< 30 min, technique simple), medium (30-60 min), hard (> 60 min ou technique avancée)
- category = type de plat (main pour plat principal, starter pour entrée, dessert, etc.)
- Unités culinaires pour petites quantités (< 20g) : c.à.s, c.à.c, pincée
- Unités discrètes pour items comptables : pièce (oeufs, oignons, citrons, etc.)
- Quantités précises et réalistes`
                    }
                ]
            });

            const content = completion?.choices?.[0]?.message?.content;
            if (!content) {
                throw new Error("Réponse IA invalide ou vide (aucun contenu dans choices[0])");
            }
            return JSON.parse(cleanJson(content));

        } catch (error) {
            logger.error("OpenRouter Text Generation Error:", error);
            throw new Error("Failed to generate recipe from text via OpenRouter");
        }
    },

    /**
     * Analyse une photo de stock/frigo
     */
    analyzeStockImage: async (filePath) => {
        ensureOpenRouterKey();

        const base64Image = encodeImageToBase64(filePath);

        try {
            const completion = await openai.chat.completions.create({
                model: MODEL_NAME,
                messages: [
                    {
                        role: "user",
                        content: [
                            {
                                type: "text",
                                text: `Tu es un assistant de gestion de stock. Analyse cette photo de frigo/placard.
Identifie les aliments visibles.
Réponds UNIQUEMENT avec un JSON valide :
{
    "items": [
        {
            "name": "Nom de l'aliment (FR)",
            "quantity": 1,
            "unit": "pièce/kg/L",
            "category": "vegetable/fruit/meat/dairy/other",
            "expiry_estimate": "3 jours"
        }
    ]
}`
                            },
                            {
                                type: "image_url",
                                image_url: {
                                    url: base64Image
                                }
                            }
                        ]
                    }
                ]
            });

            const content = completion?.choices?.[0]?.message?.content;
            if (!content) {
                throw new Error("Réponse IA invalide ou vide (aucun contenu dans choices[0])");
            }
            return JSON.parse(cleanJson(content));

        } catch (error) {
            logger.error("OpenRouter Stock Analysis Error:", error);
            throw new Error("Failed to analyze stock via OpenRouter");
        }
    },

    /**
     * Génère un planning de repas hebdomadaire personnalisé basé sur le profil utilisateur
     * @param {Object} userProfile - Profil complet de l'utilisateur
     * @param {Array} availableRecipes - Recettes disponibles dans la base
     * @param {Array} stockItems - Articles en stock
     * @param {String} customInstructions - Instructions personnalisées de l'utilisateur
     * @param {Object} options - Options: { useStock, canCreateNew, daysToGenerate }
     */
    generateWeeklyPlanning: async (userProfile, availableRecipes, stockItems, customInstructions = '', options = {}) => {
        ensureOpenRouterKey();

        const { useStock = true, canCreateNew = true, daysToGenerate = 7, memberCount = 1 } = options;

        const toArray = (value) => {
            if (Array.isArray(value)) return value.filter(Boolean);
            if (typeof value === 'string') {
                const trimmed = value.trim();
                if (!trimmed) return [];
                try {
                    const parsed = JSON.parse(trimmed);
                    if (Array.isArray(parsed)) return parsed.filter(Boolean);
                    if (typeof parsed === 'string') return [parsed].filter(Boolean);
                } catch (_error) {
                    return [trimmed];
                }
            }
            if (value && typeof value === 'object') {
                return Object.values(value).filter(Boolean);
            }
            return [];
        };

        const toObject = (value, fallback = {}) => {
            if (value && typeof value === 'object' && !Array.isArray(value)) return value;
            if (typeof value === 'string') {
                try {
                    const parsed = JSON.parse(value);
                    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
                } catch (_error) {
                    return fallback;
                }
            }
            return fallback;
        };

        const preferredFoods = toArray(userProfile.preferred_foods);
        const dislikedFoods = toArray(userProfile.disliked_foods);
        const cuisinePreferences = toArray(userProfile.cuisine_preferences);
        const allergies = toArray(userProfile.allergies);
        const dietaryRestrictions = toArray(userProfile.dietary_restrictions);
        const flavorProfile = toObject(userProfile.flavor_profile, {});
        const mealsPerDay = toObject(userProfile.meals_per_day, { breakfast: true, lunch: true, dinner: true, snack: false });

        // Traduction des enums pour le prompt
        const goalLabels = { lose: 'Perte de poids', maintain: 'Maintien', gain: 'Prise de masse' };
        const activityLabels = { sedentary: 'Sédentaire', moderate: 'Modéré', active: 'Actif', athlete: 'Sportif intensif' };
        const skillLabels = { beginner: 'Débutant', intermediate: 'Intermédiaire', advanced: 'Avancé' };

        // Construire le contexte utilisateur enrichi
        const profileContext = `
PROFIL UTILISATEUR:
- Âge: ${userProfile._age ? userProfile._age + ' ans' : 'Non renseigné'}
- Sexe: ${userProfile.gender === 'male' ? 'Homme' : userProfile.gender === 'female' ? 'Femme' : 'Non spécifié'}
- Poids: ${userProfile.weight_kg || 'Non renseigné'} kg
- Taille: ${userProfile.height_cm || 'Non renseigné'} cm
- Niveau d'activité: ${activityLabels[userProfile.activity_level] || 'Modéré'}
- Objectif: ${goalLabels[userProfile.goal] || 'Maintien'}
- Niveau de cuisine: ${skillLabels[userProfile.cooking_skill] || 'Intermédiaire'}
- Temps de préparation max: ${userProfile.max_cooking_time || 60} min
- Nombre de personnes dans le foyer: ${memberCount}

OBJECTIFS NUTRITIONNELS JOURNALIERS:
- Calories: ${userProfile.daily_calories_target || 'Non calculable'} kcal (${userProfile._calories_source || 'renseigné'})
- Protéines: ${userProfile.target_protein_g || '?'}g
- Glucides: ${userProfile.target_carbs_g || '?'}g
- Lipides: ${userProfile.target_fat_g || '?'}g
- Fibres: ${userProfile.target_fiber_g || '?'}g
- Budget hebdomadaire: ${userProfile.weekly_budget}€ ${userProfile._budget_source ? '(' + userProfile._budget_source + ')' : ''}

PRÉFÉRENCES CULINAIRES:
- Aliments favoris: ${preferredFoods.join(', ') || 'Aucun'}
- Aliments à éviter: ${dislikedFoods.join(', ') || 'Aucun'}
- Cuisines préférées: ${cuisinePreferences.join(', ') || 'Toutes'}
- Profil de saveurs (1-5): sucré=${flavorProfile.sweet || 3}, salé=${flavorProfile.salty || 3}, épicé=${flavorProfile.spicy || 3}, acide=${flavorProfile.sour || 3}

RESTRICTIONS STRICTES — TOUS LES MEMBRES DU FOYER (OBLIGATOIRE, AUCUNE EXCEPTION):
- Allergies: ${allergies.join(', ') || 'Aucune'}
- Restrictions alimentaires: ${dietaryRestrictions.join(', ') || 'Aucune'}

ORGANISATION:
- Repas par jour: ${JSON.stringify(mealsPerDay)}
- Accepte répétitions: ${userProfile.allow_repetitions ? 'Oui' : 'Non'}
- Préfère les recettes favorites: ${userProfile.prefer_favorites ? 'Oui' : 'Non'}

NOTES PERSONNELLES:
${userProfile.notes || 'Aucune'}`;

        const categoryToFrench = {
            entree: 'entrée',
            plat: 'plat',
            dessert: 'dessert',
            breakfast: 'petit-déjeuner',
            snack: 'collation',
            drink: 'boisson'
        };

        const truncate = (text, maxLen) => {
            if (!text) return '';
            const str = String(text);
            if (str.length <= maxLen) return str;
            return str.slice(0, maxLen) + '...';
        };

        const safeCustomInstructions = truncate(customInstructions || '', MAX_CUSTOM_INSTRUCTIONS);

        // Recettes disponibles avec ingrédients et vrai statut favori (compactées pour limiter la taille du prompt)
        const recipesSummary = availableRecipes.slice(0, MAX_RECIPES_FOR_PROMPT).map(r => ({
            id: r.id,
            titre: truncate(r.title, 120),
            catégorie_db: r.category,
            catégorie_fr: categoryToFrench[r.category] || r.category,
            difficulté: r.difficulty,
            temps_préparation: r.prep_time_min,
            temps_cuisson: r.cook_time_min,
            favori: r.is_favorite || false,
            ingrédients: toArray(r.ingredients_list).slice(0, MAX_RECIPE_INGREDIENTS).join(', '),
            nutrition: r.nutrition_per_serving || null
        }));

        const omittedRecipesCount = Math.max(0, availableRecipes.length - recipesSummary.length);

        // Stock actuel avec dates de péremption
        let stockSummary = 'Pas de stock disponible';
        let stockStructured = [];
        if (useStock && stockItems.length > 0) {
            const sortedStock = [...stockItems]
                .sort((a, b) => {
                    const aHasDate = !!a.expiry_date;
                    const bHasDate = !!b.expiry_date;
                    if (aHasDate && bHasDate) return new Date(a.expiry_date) - new Date(b.expiry_date);
                    if (aHasDate) return -1;
                    if (bHasDate) return 1;
                    return 0;
                })
                .slice(0, MAX_STOCK_FOR_PROMPT);

            stockStructured = sortedStock.map(s => {
                const hasExpiry = !!s.expiry_date;
                let daysToExpiry = null;
                if (hasExpiry) {
                    daysToExpiry = Math.ceil((new Date(s.expiry_date) - new Date()) / (1000 * 60 * 60 * 24));
                }

                return {
                    nom: s.name,
                    quantite: s.quantity,
                    unite: s.unit,
                    date_peremption: s.expiry_date || null,
                    jours_avant_peremption: daysToExpiry,
                    priorite_utilisation: hasExpiry ? (daysToExpiry <= 0 ? 'urgent_perime' : daysToExpiry <= 3 ? 'urgent' : 'normal') : 'normal'
                };
            });

            stockSummary = sortedStock.map(s => {
                let line = `${s.name}: ${s.quantity} ${s.unit}`;
                if (s.expiry_date) {
                    const daysLeft = Math.ceil((new Date(s.expiry_date) - new Date()) / (1000 * 60 * 60 * 24));
                    if (daysLeft <= 0) line += ' ⚠️ PÉRIMÉ';
                    else if (daysLeft <= 3) line += ` ⚠️ EXPIRE DANS ${daysLeft}j`;
                    else line += ` (expire dans ${daysLeft}j)`;
                }
                return line;
            }).join('\n');

            if (stockItems.length > sortedStock.length) {
                stockSummary += `\n... +${stockItems.length - sortedStock.length} autres ingrédients non affichés`;
            }
        }

        const prompt = `Tu es un nutritionniste et chef cuisinier français expert. Génère un planning de repas équilibré pour ${daysToGenerate} jours.

${profileContext}

RECETTES DISPONIBLES (réutilise-les via leur ID en priorité) :
${JSON.stringify(recipesSummary, null, 2)}
${omittedRecipesCount > 0 ? `\nNOTE: ${omittedRecipesCount} recettes supplémentaires existent mais ne sont pas listées pour garder un prompt compact.` : ''}

STOCK ACTUEL — À ÉCOULER EN PRIORITÉ (surtout les produits proches de la péremption) :
${stockSummary}

STOCK STRUCTURÉ (source de vérité pour prioriser les ingrédients à date courte) :
${JSON.stringify(stockStructured, null, 2)}

INSTRUCTIONS SPÉCIALES DE L'UTILISATEUR :
${safeCustomInstructions || 'Aucune'}

RÈGLES STRICTES :
1. PRIORITÉ ABSOLUE aux recettes existantes (via leur ID). Ne crée de nouvelle recette QUE si aucune existante ne convient.
${canCreateNew ? '' : '   ⚠️ INTERDICTION de créer de nouvelles recettes. Utilise UNIQUEMENT les IDs fournis.'}
2. RESPECTER ABSOLUMENT les allergies et restrictions de TOUS les membres du foyer. Vérifie les ingrédients de chaque recette.
3. ${userProfile.allow_repetitions ? 'Les répétitions sont acceptées.' : 'VARIER les repas — pas de répétition sur la semaine.'}
4. ${userProfile.prefer_favorites ? 'PRIVILÉGIER les recettes marquées comme favorites.' : ''}
5. Respecter le temps de préparation max (${userProfile.max_cooking_time || 60} min).
6. Équilibrer les apports nutritionnels sur la semaine : viser ~${userProfile.daily_calories_target || '2000'} kcal/jour avec ${userProfile.target_protein_g || '?'}g protéines, ${userProfile.target_carbs_g || '?'}g glucides, ${userProfile.target_fat_g || '?'}g lipides.
7. Respecter le budget de ${userProfile.weekly_budget}€/semaine.
8. Pour les nouvelles recettes : noms d'ingrédients simples et courants en français.
9. Pour recipe_data.category, utiliser STRICTEMENT l'une des valeurs suivantes selon le TYPE de plat (pas le créneau horaire) :
   - "breakfast" → petit-déjeuner, porridge, pancakes, etc.
   - "entree" → soupe, salade composée, velouté, terrine, etc.
   - "plat" → plat principal chaud ou froid (viande, poisson, pâtes, riz, etc.)
   - "dessert" → gâteau, tarte, mousse, glace, crème, fruit cuit, etc.
   - "snack" → collation légère, en-cas, barre, etc.
   - "drink" → smoothie, jus, boisson préparée, etc.
   NE PAS utiliser "lunch" ou "dinner" comme category — ce sont des créneaux horaires, pas des types de plats.
   Un créneau "lunch" peut contenir une "entree" ET un "plat". Un créneau "dinner" peut finir par un "dessert".
10. Tous les textes visibles utilisateur (titres, descriptions, étapes, liste de courses, résumé) DOIVENT être en français.
11. Utiliser les noms de jours en français : Lundi, Mardi, Mercredi, Jeudi, Vendredi, Samedi, Dimanche.
12. Les clés de repas JSON restent techniques pour compatibilité : breakfast, lunch, dinner, snack. Mais le contenu textuel associé doit être en français.
13. Utiliser en priorité les ingrédients avec priorite_utilisation = "urgent" puis "normal". Éviter les ingrédients "urgent_perime" sauf si explicitement demandé.

IMPORTANT : Réponds UNIQUEMENT avec un JSON VALIDE. Pas de texte avant ou après, pas de markdown.

REPAS ACTIFS POUR CE FOYER : ${Object.entries(mealsPerDay).filter(([, v]) => v).map(([k]) => k).join(', ')}
N'inclus dans "meals" QUE les clés suivantes : ${Object.entries(mealsPerDay).filter(([, v]) => v).map(([k]) => k).join(', ')}. Toute autre clé est INTERDITE.

Format attendu (exemple avec les repas actifs uniquement) :
{
    "planning": [
        {
            "day": 1,
            "day_name": "Lundi",
            "meals": {
                ${mealsPerDay.breakfast ? `"breakfast": { "recipe_id": "xxx", "title": "Titre FR", "is_new": false },` : ''}
                ${mealsPerDay.lunch ? `"lunch": {
                    "recipe_id": null,
                    "title": "Titre FR",
                    "is_new": true,
                    "recipe_data": {
                        "title": "Titre en français",
                        "description": "Description appétissante",
                        "category": "entree|plat|dessert|breakfast|snack|drink",
                        "prep_time_min": 15,
                        "cook_time_min": 20,
                        "servings": ${memberCount},
                        "difficulty": "easy|medium|hard",
                        "ingredients": [
                            { "ingredient_name": "Nom français courant", "quantity": 100, "unit": "g" }
                        ],
                        "steps": [
                            { "instruction": "Étape détaillée en français", "duration_min": 5 }
                        ]
                    }
                },` : ''}
                ${mealsPerDay.snack ? `"snack": { "recipe_id": "xxx", "title": "Titre FR", "is_new": false },` : ''}
                ${mealsPerDay.dinner ? `"dinner": { "recipe_id": "xxx", "title": "Titre FR", "is_new": false }` : ''}
            }
        }
    ],
    "summary": { "estimated_budget": 85, "shopping_list": ["article1", "article2"] }
}`;

        let lastError = null;
        for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
            try {
                logger.info(`[AI Planning] Tentative ${attempt}/${MAX_RETRIES} — modèle: ${PLANNING_MODEL}`);
                const completion = await openai.chat.completions.create({
                    model: PLANNING_MODEL,
                    messages: [
                        {
                            role: "system",
                            content: "Tu es un assistant nutritionniste français. Tu réponds UNIQUEMENT en JSON valide. Jamais de texte, jamais de markdown, jamais d'explication. Juste le JSON."
                        },
                        { role: "user", content: prompt }
                    ],
                    max_tokens: 8000,
                    temperature: 0.7
                });

                const content = completion.choices[0].message.content;
                logger.info('[AI Planning] Réponse reçue, longueur:', content?.length || 0);

                const cleanedContent = cleanJson(content);
                const parsed = JSON.parse(cleanedContent);

                // Validation basique de la structure
                if (!parsed.planning || !Array.isArray(parsed.planning) || parsed.planning.length === 0) {
                    throw new Error('Structure JSON invalide : "planning" manquant ou vide');
                }

                return parsed;

            } catch (error) {
                lastError = error;
                const status = error?.status || error?.response?.status;
                const providerMessage = error?.response?.data?.error?.message || error?.message;
                logger.error(`[AI Planning] Échec tentative ${attempt} (status=${status || 'N/A'}):`, providerMessage);
                if (attempt < MAX_RETRIES) {
                    logger.info('[AI Planning] Nouvelle tentative dans 2s...');
                    await new Promise(r => setTimeout(r, 2000));
                }
            }
        }

        const status = lastError?.status || lastError?.response?.status;
        const providerMessage = lastError?.response?.data?.error?.message || lastError?.message || 'Erreur IA inconnue';

        if (status === 429) {
            throw new ApiError(429, `Le service IA est temporairement surchargé (429). Réessaie dans quelques instants. Détail: ${providerMessage}`);
        }

        throw new ApiError(502, `Le service IA a échoué après ${MAX_RETRIES} tentatives. Détail: ${providerMessage}`);
    },

    /**
     * Suggère des recettes anti-gaspi basées sur les ingrédients qui expirent bientôt
     * @param {string[]} ingredientNames - Liste des noms d'ingrédients à utiliser
     * @returns {Promise<Object[]>} Liste de suggestions de recettes
     */
    suggestAntiGaspiRecipes: async (expiringNames) => {
        ensureOpenRouterKey();

        if (!expiringNames || expiringNames.length === 0) {
            return [];
        }

        const prompt = `Tu es un chef cuisinier anti-gaspillage. Ces ingrédients vont bientôt périmer : ${expiringNames.join(', ')}.

Propose exactement 3 recettes simples et rapides qui utilisent AU MAXIMUM ces ingrédients.

Réponds UNIQUEMENT avec un JSON valide :
{
    "recipes": [
        {
            "title": "Nom de la recette",
            "description": "Description appétissante en 1 phrase",
            "category": "appetizer|starter|main|side|dessert|snack|breakfast|drink|sauce|other",
            "prep_time_min": 15,
            "cook_time_min": 20,
            "servings": 4,
            "difficulty": "easy|medium|hard",
            "ingredients": [
                { "ingredient_name": "Nom simple et standard en français", "quantity": 100, "unit": "g" }
            ],
            "steps": [
                { "instruction": "Étape détaillée", "duration_min": 5 }
            ],
            "ingredients_used": ["tomate", "oignon"],
            "tip": "Conseil anti-gaspi"
        }
    ]
}

Règles :
- Recettes françaises, familiales, accessibles
- Privilégier les recettes qui utilisent PLUSIEURS des ingrédients listés
- NOMS D'INGRÉDIENTS : utilise des noms simples, génériques et courants en français
- prep_time_min = temps de préparation, cook_time_min = temps de cuisson (0 si pas de cuisson)
- difficulty = easy (< 30 min), medium (30-60 min), hard (> 60 min)`;

        try {
            const completion = await openai.chat.completions.create({
                model: MODEL_NAME,
                messages: [
                    {
                        role: "system",
                        content: "Tu es un assistant culinaire anti-gaspillage. Tu réponds UNIQUEMENT en JSON valide."
                    },
                    { role: "user", content: prompt }
                ],
                max_tokens: 2000,
                temperature: 0.7
            });

            const content = completion?.choices?.[0]?.message?.content;
            if (!content) {
                throw new Error("Réponse IA invalide ou vide (aucun contenu dans choices[0])");
            }
            const cleanedContent = cleanJson(content);

            try {
                const parsed = JSON.parse(cleanedContent);
                return parsed.recipes || [];
            } catch (parseError) {
                logger.error('[Anti-Gaspi] JSON Parse Error:', parseError.message);
                return [];
            }

        } catch (error) {
            logger.error("OpenRouter Anti-Gaspi Error:", error);
            throw new Error("Failed to get anti-gaspi suggestions: " + error.message);
        }
    },

    /**
     * Analyse une photo de frigo pour identifier les ingrédients visibles
     * @param {string} filePath - Chemin vers l'image
     * @returns {Promise<Object>} Liste des ingrédients détectés avec quantités estimées
     */
    analyzeFridgePhoto: async (filePath) => {
        ensureOpenRouterKey();

        const base64Image = encodeImageToBase64(filePath);

        const prompt = `Analyse cette photo de frigo/placard. Identifie TOUS les ingrédients alimentaires visibles.

Pour chaque ingrédient, donne :
- name: nom en français
- category: catégorie (vegetable, fruit, meat, fish, dairy, grain, spice, condiment, beverage, other)
- quantity: quantité estimée (nombre ou poids approximatif)
- unit: unité (pièce, kg, g, L, bouteille, pot, etc.)
- location: emplacement suggéré (fridge, freezer, pantry)
- confidence: niveau de confiance (high, medium, low)

Réponds UNIQUEMENT en JSON valide :
{
    "ingredients": [
        {
            "name": "tomates",
            "category": "vegetable",
            "quantity": 6,
            "unit": "pièce",
            "location": "fridge",
            "confidence": "high"
        }
    ],
    "total_items": 12,
    "quality_notes": "Notes sur l'état général (fraîcheur, organisation, etc.)"
}`;

        try {
            logger.info('[Vision AI] Analyzing fridge photo...');
            const completion = await openai.chat.completions.create({
                model: MODEL_NAME,
                messages: [
                    {
                        role: "system",
                        content: "Tu es un assistant expert en reconnaissance d'aliments. Tu analyses des photos de frigos et placards pour identifier précisément les ingrédients. Réponds UNIQUEMENT en JSON valide."
                    },
                    {
                        role: "user",
                        content: [
                            { type: "text", text: prompt },
                            { type: "image_url", image_url: { url: base64Image } }
                        ]
                    }
                ],
                max_tokens: 4000,
                temperature: 0.3
            });

            const content = completion?.choices?.[0]?.message?.content;
            if (!content) {
                throw new Error("Réponse IA invalide ou vide (aucun contenu dans choices[0])");
            }
            logger.info('[Vision AI] Analysis complete, parsing...');
            const cleanedContent = cleanJson(content);

            try {
                const result = JSON.parse(cleanedContent);
                return {
                    ingredients: result.ingredients || [],
                    total_items: result.total_items || result.ingredients?.length || 0,
                    quality_notes: result.quality_notes || null
                };
            } catch (parseError) {
                logger.error('[Vision AI] JSON Parse Error:', parseError.message);
                return { ingredients: [], total_items: 0, error: "Impossible d'analyser la réponse" };
            }

        } catch (error) {
            logger.error("OpenRouter Vision AI Error:", error);
            throw new Error("Failed to analyze fridge photo: " + error.message);
        }
    },

    /**
     * Suggère des substituts pour un ingrédient manquant
     * @param {string} ingredient - Nom de l'ingrédient manquant
     * @param {string} recipeContext - Contexte de la recette (optionnel)
     * @returns {Promise<Object[]>} Liste de substituts possibles
     */
    suggestSubstitutes: async (ingredient, recipeContext = null) => {
        ensureOpenRouterKey();

        const prompt = `Je n'ai pas de "${ingredient}"${recipeContext ? ` pour ma recette de ${recipeContext}` : ''}.

Propose exactement 3 substituts possibles, du plus proche au plus éloigné.

Réponds UNIQUEMENT en JSON valide :
{
    "substitutes": [
        {
            "name": "Nom du substitut",
            "ratio": "1:1 ou quantité équivalente",
            "notes": "Conseil d'utilisation",
            "best_for": "Type de recette où ça marche le mieux",
            "similarity": 95
        }
    ]
}`;

        try {
            const completion = await openai.chat.completions.create({
                model: MODEL_NAME,
                messages: [
                    {
                        role: "system",
                        content: "Tu es un chef cuisinier expert. Tu connais parfaitement les substitutions d'ingrédients. Réponds en JSON valide uniquement."
                    },
                    { role: "user", content: prompt }
                ],
                max_tokens: 1500,
                temperature: 0.5
            });

            const content = completion?.choices?.[0]?.message?.content;
            if (!content) {
                throw new Error("Réponse IA invalide ou vide (aucun contenu dans choices[0])");
            }
            const cleanedContent = cleanJson(content);

            try {
                const parsed = JSON.parse(cleanedContent);
                return parsed.substitutes || [];
            } catch (parseError) {
                logger.error('[Substitutes] JSON Parse Error:', parseError.message);
                return [];
            }

        } catch (error) {
            logger.error("OpenRouter Substitutes Error:", error);
            throw new Error("Failed to get substitutes: " + error.message);
        }
    },

    /**
     * Trie une liste de courses par rayons de magasin
     * @param {string[]} items - Liste des articles à trier
     * @param {string} storeType - Type de magasin (supermarket, organic, market)
     * @returns {Promise<Object>} Liste triée par rayons
     */
    sortByAisle: async (items, storeType = 'supermarket') => {
        ensureOpenRouterKey();

        if (!items || items.length === 0) {
            return { aisles: [] };
        }

        const prompt = `Trie cette liste de courses par rayons de ${storeType === 'organic' ? 'magasin bio' : storeType === 'market' ? 'marché' : 'supermarché'} :

${items.join(', ')}

Organise les articles dans l'ordre logique de parcours du magasin, de l'entrée vers la sortie (caisse).

Réponds UNIQUEMENT en JSON valide :
{
    "aisles": [
        {
            "name": "Fruits et Légumes",
            "icon": "🍎",
            "items": ["tomates", "pommes"]
        }
    ],
    "suggested_order": ["Fruits et Légumes", "Boulangerie", "Crémerie", "..."]
}
`;

        try {
            const completion = await openai.chat.completions.create({
                model: MODEL_NAME,
                messages: [
                    {
                        role: "system",
                        content: "Tu es un expert en organisation de courses. Tu connais parfaitement l'agencement des magasins. Réponds en JSON valide."
                    },
                    { role: "user", content: prompt }
                ],
                max_tokens: 2000,
                temperature: 0.3
            });

            const content = completion?.choices?.[0]?.message?.content;
            if (!content) {
                throw new Error("Réponse IA invalide ou vide (aucun contenu dans choices[0])");
            }
            const cleanedContent = cleanJson(content);

            try {
                return JSON.parse(cleanedContent);
            } catch (parseError) {
                logger.error('[SortByAisle] JSON Parse Error:', parseError.message);
                return { aisles: [], error: "Impossible de trier" };
            }

        } catch (error) {
            logger.error("OpenRouter SortByAisle Error:", error);
            throw new Error("Failed to sort by aisle: " + error.message);
        }
    },

    /**
     * Analyse une photo de liste de courses (manuscrite ou ticket)
     * @param {string} filePath - Chemin vers l'image
     * @returns {Promise<Object>} Liste des articles détectés
     */
    analyzeShoppingList: async (filePath) => {
        ensureOpenRouterKey();

        const base64Image = encodeImageToBase64(filePath);

        const prompt = `Analyse cette image de liste de courses (manuscrite ou ticket).
Identifie TOUS les articles alimentaires et ménagers listés.

Pour chaque article, extrais :
- name: nom standardisé en français (ex: "Pommes" pour "2kg pommes gala")
- quantity: quantité numérique (si précisée, sinon 1)
- unit: unité (kg, g, L, pièce, paquet, etc. si précisée)
- category: catégorie (vegetable, fruit, meat, fish, dairy, grain, spice, condiment, beverage, other)
- raw_text: le texte exact lu sur la liste (pour vérification)

Réponds UNIQUEMENT en JSON valide :
{
    "items": [
        {
            "name": "Lait demi-écrémé",
            "quantity": 6,
            "unit": "L",
            "category": "Produits Laitiers",
            "raw_text": "6L lait"
        }
    ]
}`;

        try {
            logger.info('[Vision AI] Analyzing shopping list...');
            const completion = await openai.chat.completions.create({
                model: MODEL_NAME,
                messages: [
                    {
                        role: "system",
                        content: "Tu es un assistant qui transcrit des listes de courses. Tu es capable de lire des écritures manuscrites difficiles et des tickets de caisse. Tu réponds UNIQUEMENT en JSON."
                    },
                    {
                        role: "user",
                        content: [
                            { type: "text", text: prompt },
                            { type: "image_url", image_url: { url: base64Image } }
                        ]
                    }
                ],
                max_tokens: 4000,
                temperature: 0.2
            });

            const content = completion?.choices?.[0]?.message?.content;
            if (!content) {
                throw new Error("Réponse IA invalide ou vide (aucun contenu dans choices[0])");
            }
            logger.info('[Vision AI] List analysis complete.');
            const cleanedContent = cleanJson(content);

            try {
                const result = JSON.parse(cleanedContent);
                return {
                    items: result.items || []
                };
            } catch (parseError) {
                logger.error('[Vision AI] JSON Parse Error:', parseError.message);
                return { items: [], error: "Impossible d'analyser la liste" };
            }

        } catch (error) {
            logger.error("OpenRouter List Analysis Error:", error);
            throw new Error("Failed to analyze shopping list: " + error.message);
        }
    }
};

module.exports = openrouterService;



