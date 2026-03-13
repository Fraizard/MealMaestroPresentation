const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const MealPlanItem = sequelize.define('MealPlanItem', {
    id: {
        type: DataTypes.CHAR(36),
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4
    },
    plan_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'meal_plans',
            key: 'id'
        }
    },
    recipe_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'recipes',
            key: 'id'
        }
    },
    planned_date: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    meal_type: {
        type: DataTypes.ENUM('breakfast', 'lunch', 'dinner', 'snack'),
        allowNull: false
    },
    servings: {
        type: DataTypes.INTEGER,
        defaultValue: 1
    },
    portions_per_member: {
        type: DataTypes.JSON,
        allowNull: true,
        comment: '{ "user_id": portion_count }'
    },
    notes: {
        type: DataTypes.STRING(500),
        allowNull: true
    },
    is_prepared: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    status: {
        type: DataTypes.ENUM('planned', 'consumed'),
        defaultValue: 'planned'
    },
    consumed_at: {
        type: DataTypes.DATE,
        allowNull: true
    },
    is_leftover: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
        comment: 'Indique si ce repas provient de restes'
    },
    source_item_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        comment: 'Référence au repas original (si restes)'
    }
}, {
    tableName: 'meal_plan_items',
    timestamps: false
});

module.exports = MealPlanItem;
