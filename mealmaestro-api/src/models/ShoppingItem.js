const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const ShoppingItem = sequelize.define('ShoppingItem', {
    id: {
        type: DataTypes.CHAR(36),
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4
    },
    list_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'shopping_lists',
            key: 'id'
        }
    },
    ingredient_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: {
            model: 'ingredients',
            key: 'id'
        }
    },
    custom_name: {
        type: DataTypes.STRING(255),
        allowNull: true,
        comment: 'Pour les articles non liés à un ingrédient'
    },
    quantity: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 1
    },
    unit: {
        type: DataTypes.STRING(30),
        allowNull: true
    },
    is_checked: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    checked_at: {
        type: DataTypes.DATE,
        allowNull: true
    },
    assigned_to: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: {
            model: 'users',
            key: 'id'
        }
    },
    estimated_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true
    },
    actual_price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true
    },
    purchased_by: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: {
            model: 'users',
            key: 'id'
        }
    },
    section_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: {
            model: 'store_sections',
            key: 'id'
        }
    },
    notes: {
        type: DataTypes.STRING(255),
        allowNull: true
    }
}, {
    tableName: 'shopping_items',
    timestamps: false
});

module.exports = ShoppingItem;
