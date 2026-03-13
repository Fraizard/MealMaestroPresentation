const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const FaqItem = sequelize.define('FaqItem', {
    id: {
        type: DataTypes.CHAR(36),
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4
    },
    category_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    question: {
        type: DataTypes.STRING(500),
        allowNull: false
    },
    answer: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    sort_order: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
    }
}, {
    tableName: 'faq_items',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

module.exports = FaqItem;
