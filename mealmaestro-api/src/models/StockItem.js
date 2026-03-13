const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const StockItem = sequelize.define('StockItem', {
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
    ingredient_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'ingredients',
            key: 'id'
        }
    },
    quantity: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0
    },
    unit: {
        type: DataTypes.STRING(30),
        allowNull: false
    },
    expiry_date: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    location: {
        type: DataTypes.ENUM('fridge', 'freezer', 'pantry', 'other'),
        defaultValue: 'pantry'
    },
    added_by: {
        type: DataTypes.CHAR(36),
        allowNull: true,
        references: {
            model: 'users',
            key: 'id'
        }
    }
}, {
    tableName: 'stock_items',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

// Méthode pour vérifier si l'article est périmé
StockItem.prototype.isExpired = function () {
    if (!this.expiry_date) return false;
    return new Date(this.expiry_date) < new Date();
};

// Méthode pour vérifier si l'article expire bientôt (dans les 3 jours)
StockItem.prototype.expiresSoon = function (days = 3) {
    if (!this.expiry_date) return false;
    const expiryDate = new Date(this.expiry_date);
    const warningDate = new Date();
    warningDate.setDate(warningDate.getDate() + days);
    return expiryDate <= warningDate && expiryDate >= new Date();
};

module.exports = StockItem;
