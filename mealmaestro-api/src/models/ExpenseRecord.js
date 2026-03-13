const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const ExpenseRecord = sequelize.define('ExpenseRecord', {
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
    shopping_list_id: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: {
            model: 'shopping_lists',
            key: 'id'
        }
    },
    paid_by: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'users',
            key: 'id'
        }
    },
    amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    description: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    expense_date: {
        type: DataTypes.DATEONLY,
        allowNull: false
    }
}, {
    tableName: 'expense_records',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: false
});

module.exports = ExpenseRecord;
