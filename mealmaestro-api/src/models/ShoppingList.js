const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const ShoppingList = sequelize.define('ShoppingList', {
    id: {
        type: DataTypes.CHAR(36),
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4
    },
    household_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'households',
            key: 'id'
        }
    },
    store_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: {
            model: 'stores',
            key: 'id'
        }
    },
    name: {
        type: DataTypes.STRING(255),
        allowNull: false
    },
    status: {
        type: DataTypes.ENUM('draft', 'active', 'completed'),
        defaultValue: 'draft'
    },
    planned_date: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    plan_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        comment: 'Lien optionnel vers un MealPlan'
    },
    week_reference: {
        type: DataTypes.STRING(20),
        allowNull: true,
        comment: 'e.g. 2026-W05'
    },
    total_estimated: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0
    },
    total_actual: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0
    },
    created_by: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'users',
            key: 'id'
        }
    }
}, {
    tableName: 'shopping_lists',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

module.exports = ShoppingList;
