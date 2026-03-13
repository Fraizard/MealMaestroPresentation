const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const RecipeStep = sequelize.define('RecipeStep', {
    id: {
        type: DataTypes.CHAR(36),
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4
    },
    recipe_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'recipes',
            key: 'id'
        }
    },
    step_number: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    instruction: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    image_url: {
        type: DataTypes.STRING(500),
        allowNull: true
    },
    duration_min: {
        type: DataTypes.INTEGER,
        allowNull: true
    }
}, {
    tableName: 'recipe_steps',
    timestamps: false,
    indexes: [
        {
            unique: true,
            fields: ['recipe_id', 'step_number']
        }
    ]
});

module.exports = RecipeStep;
