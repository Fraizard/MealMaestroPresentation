const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const UserProfile = sequelize.define('UserProfile', {
    id: {
        type: DataTypes.CHAR(36),
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4
    },
    user_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'users',
            key: 'id'
        }
    },
    // === Infos physiques ===
    gender: {
        type: DataTypes.ENUM('male', 'female', 'other'),
        allowNull: true
    },
    activity_level: {
        type: DataTypes.ENUM('sedentary', 'moderate', 'active', 'athlete'),
        defaultValue: 'moderate'
    },
    weight_kg: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: true
    },
    height_cm: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: true
    },
    birth_date: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    goal: {
        type: DataTypes.ENUM('maintain', 'lose', 'gain'),
        defaultValue: 'maintain'
    },

    // === Préférences culinaires ===
    preferred_foods: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
        comment: 'Liste des aliments favoris'
    },
    disliked_foods: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
        comment: 'Aliments à éviter (hors allergies)'
    },
    cuisine_preferences: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
        comment: 'Cuisines préférées: française, italienne, asiatique, etc.'
    },
    flavor_profile: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: { sweet: 3, salty: 3, spicy: 3, sour: 3 },
        comment: 'Profil de saveurs, scores 1-5'
    },
    cooking_skill: {
        type: DataTypes.ENUM('beginner', 'intermediate', 'advanced'),
        defaultValue: 'intermediate'
    },
    max_cooking_time: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: 60,
        comment: 'Temps max de préparation en minutes'
    },

    // === Restrictions ===
    dietary_restrictions: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
        comment: 'vegetarian, vegan, gluten_free, lactose_free, etc.'
    },
    allergies: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: [],
        comment: 'nuts, shellfish, eggs, etc.'
    },

    // === Objectifs nutritionnels ===
    daily_calories_target: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    target_protein_g: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Objectif Protéines (g)'
    },
    target_carbs_g: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Objectif Glucides (g)'
    },
    target_fat_g: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Objectif Lipides (g)'
    },
    target_fiber_g: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Objectif Fibres (g)'
    },

    // === Budget & Organisation ===
    weekly_budget: {
        type: DataTypes.DECIMAL(8, 2),
        allowNull: true,
        comment: 'Budget hebdomadaire en euros'
    },
    meals_per_day: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: { breakfast: true, lunch: true, dinner: true, snack: false },
        comment: 'Configuration des repas par jour'
    },
    allow_repetitions: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        comment: 'Accepte les répétitions de recettes dans la semaine'
    },
    prefer_favorites: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
        comment: 'Privilégier les recettes favorites'
    },

    // === Notes pour l\'IA ===
    notes: {
        type: DataTypes.TEXT,
        allowNull: true,
        comment: 'Instructions libres pour l\'IA'
    },

    // === Legacy ===
    training_plan: {
        type: DataTypes.JSON,
        allowNull: true
    }
}, {
    tableName: 'user_profiles',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

module.exports = UserProfile;

