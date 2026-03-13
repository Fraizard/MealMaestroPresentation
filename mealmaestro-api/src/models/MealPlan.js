const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const MealPlan = sequelize.define('MealPlan', {
    id: {
        type: DataTypes.CHAR(36),
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4
    },
    household_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: {
            model: 'households',
            key: 'id'
        }
    },
    name: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    start_date: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    end_date: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    status: {
        type: DataTypes.ENUM('draft', 'active', 'completed'),
        defaultValue: 'draft'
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
    tableName: 'meal_plans',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

module.exports = MealPlan;
