const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const RecipeIngredient = sequelize.define('RecipeIngredient', {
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
    ingredient_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'ingredients',
            key: 'id'
        }
    },
    quantity: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    unit: {
        type: DataTypes.STRING(30),
        allowNull: false
    },
    is_optional: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    notes: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    display_order: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    }
}, {
    tableName: 'recipe_ingredients',
    timestamps: false
});

module.exports = RecipeIngredient;
