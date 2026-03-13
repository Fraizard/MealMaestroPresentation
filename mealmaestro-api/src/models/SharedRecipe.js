const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const SharedRecipe = sequelize.define('SharedRecipe', {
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
    household_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'households',
            key: 'id'
        }
    },
    shared_by: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'users',
            key: 'id'
        }
    },
    shared_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'shared_recipes',
    timestamps: false,
    indexes: [
        {
            unique: true,
            fields: ['recipe_id', 'household_id']
        }
    ]
});

module.exports = SharedRecipe;
