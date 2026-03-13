const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const RecipeInvitation = sequelize.define('RecipeInvitation', {
    id: {
        type: DataTypes.CHAR(36),
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4
    },
    recipe_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    sender_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    receiver_id: {
        type: DataTypes.CHAR(36),
        allowNull: false
    },
    message: {
        type: DataTypes.STRING(500),
        allowNull: true
    },
    status: {
        type: DataTypes.ENUM('pending', 'accepted', 'declined'),
        allowNull: false,
        defaultValue: 'pending'
    },
    seen_at: {
        type: DataTypes.DATE,
        allowNull: true
    },
    created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'recipe_invitations',
    timestamps: false
});

module.exports = RecipeInvitation;
