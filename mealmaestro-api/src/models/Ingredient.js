const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Ingredient = sequelize.define('Ingredient', {
    id: {
        type: DataTypes.CHAR(36),
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4
    },
    name: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true
    },
    category: {
        type: DataTypes.STRING(50),
        defaultValue: 'other'
    },
    default_unit: {
        type: DataTypes.STRING(20),
        defaultValue: 'g'
    },
    nutrition_per_100g: {
        type: DataTypes.JSON,
        allowNull: true,
        comment: '{ calories, protein_g, carbs_g, fat_g, fiber_g }'
    },
    barcode: {
        type: DataTypes.STRING(50),
        allowNull: true
    },
    image_url: {
        type: DataTypes.STRING(500),
        allowNull: true
    }
}, {
    tableName: 'ingredients',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

module.exports = Ingredient;
