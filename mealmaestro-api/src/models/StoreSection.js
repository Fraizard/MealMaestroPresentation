const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const StoreSection = sequelize.define('StoreSection', {
    id: {
        type: DataTypes.CHAR(36),
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4
    },
    store_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'stores',
            key: 'id'
        }
    },
    name: {
        type: DataTypes.STRING(100),
        allowNull: false
    },
    display_order: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    }
}, {
    tableName: 'store_sections',
    timestamps: false
});

module.exports = StoreSection;
