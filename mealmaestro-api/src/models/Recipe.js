const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Recipe = sequelize.define('Recipe', {
    id: {
        type: DataTypes.CHAR(36),
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4
    },
    author_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'users',
            key: 'id'
        }
    },
    title: {
        type: DataTypes.STRING(255),
        allowNull: false
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    image_url: {
        type: DataTypes.STRING(500),
        allowNull: true
    },
    video_url: {
        type: DataTypes.STRING(255),
        allowNull: true,
        comment: 'Lien vers vidéo (TikTok/Insta/Youtube)'
    },
    category: {
        type: DataTypes.ENUM('plat', 'entree', 'dessert', 'breakfast', 'drink', 'snack'),
        defaultValue: 'plat'
    },
    cuisine_type: {
        type: DataTypes.STRING(100),
        allowNull: true
    },
    difficulty: {
        type: DataTypes.ENUM('easy', 'medium', 'hard'),
        defaultValue: 'medium'
    },
    prep_time_min: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    cook_time_min: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    servings: {
        type: DataTypes.INTEGER,
        defaultValue: 1
    },
    nutrition_per_serving: {
        type: DataTypes.JSON,
        allowNull: true,
        comment: '{ calories, protein_g, carbs_g, fat_g }'
    },
    source_type: {
        type: DataTypes.ENUM('manual', 'ai_image', 'ai_video', 'import', 'external'),
        defaultValue: 'manual'
    },
    source_url: {
        type: DataTypes.STRING(500),
        allowNull: true
    },
    source_name: {
        type: DataTypes.STRING(255),
        allowNull: true,
        comment: 'Nom de l\'auteur original, figé au moment de la copie'
    },
    is_public: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    copy_count: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
        comment: 'Nombre de fois que cette recette a été copiée'
    },
    copied_from_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        comment: 'ID de la recette originale si copie'
    }
}, {
    tableName: 'recipes',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

// Méthode pour calculer le temps total
Recipe.prototype.getTotalTime = function () {
    return this.prep_time_min + this.cook_time_min;
};

module.exports = Recipe;
