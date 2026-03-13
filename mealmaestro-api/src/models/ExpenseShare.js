const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const ExpenseShare = sequelize.define('ExpenseShare', {
    id: {
        type: DataTypes.CHAR(36),
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4
    },
    expense_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'expense_records',
            key: 'id'
        }
    },
    user_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'users',
            key: 'id'
        }
    },
    share_amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    is_settled: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    settled_at: {
        type: DataTypes.DATE,
        allowNull: true
    }
}, {
    tableName: 'expense_shares',
    timestamps: false
});

module.exports = ExpenseShare;
