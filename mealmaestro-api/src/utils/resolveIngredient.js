const { Op } = require('sequelize');
const { Ingredient } = require('../models');

/**
 * Résout un nom d'ingrédient (ex: venant de l'IA) vers l'ingrédient BD le plus proche.
 * Stratégie : exact insensible casse → singulier/pluriel → LIKE partiel → mots-clés
 *
 * @param {string} name - Nom de l'ingrédient à résoudre
 * @returns {Promise<Object|null>} Instance Ingredient ou null
 */
const resolveIngredientByName = async (name) => {
    if (!name || typeof name !== 'string') return null;
    const trimmed = name.trim();
    if (!trimmed) return null;

    // 1. Match exact insensible à la casse
    let found = await Ingredient.findOne({
        where: { name: { [Op.like]: trimmed } }
    });
    if (found) return found;

    // 2. Singulier (retirer 's' final) / Pluriel (ajouter 's')
    if (trimmed.endsWith('s')) {
        found = await Ingredient.findOne({
            where: { name: { [Op.like]: trimmed.slice(0, -1) } }
        });
        if (found) return found;
    } else {
        found = await Ingredient.findOne({
            where: { name: { [Op.like]: trimmed + 's' } }
        });
        if (found) return found;
    }

    // 3. LIKE partiel — le nom BD contient le terme IA ou l'inverse
    found = await Ingredient.findOne({
        where: { name: { [Op.like]: `%${trimmed}%` } }
    });
    if (found) return found;

    // 4. Premier mot significatif (> 3 chars) pour match large
    const words = trimmed.split(/\s+/).filter(w => w.length > 3);
    for (const word of words) {
        found = await Ingredient.findOne({
            where: { name: { [Op.like]: `%${word}%` } }
        });
        if (found) return found;
    }

    return null;
};

module.exports = resolveIngredientByName;
