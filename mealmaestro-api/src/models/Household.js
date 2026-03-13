const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Household = sequelize.define('Household', {
    id: {
        type: DataTypes.CHAR(36),
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4
    },
    name: {
        type: DataTypes.STRING(255),
        allowNull: false
    },
    invite_code: {
        type: DataTypes.STRING(10),
        allowNull: false,
        unique: true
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
    tableName: 'households',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
});

// Générer un code d'invitation aléatoire
Household.generateInviteCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
};

module.exports = Household;
