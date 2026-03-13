const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const HouseholdMember = sequelize.define('HouseholdMember', {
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
    user_id: {
        type: DataTypes.CHAR(36),
        allowNull: false,
        references: {
            model: 'users',
            key: 'id'
        }
    },
    role: {
        type: DataTypes.ENUM('admin', 'member', 'child'),
        defaultValue: 'member'
    },
    share_all_recipes: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    is_active_household: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    joined_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    }
}, {
    tableName: 'household_members',
    timestamps: false,
    indexes: [
        {
            unique: true,
            fields: ['household_id', 'user_id']
        }
    ]
});

module.exports = HouseholdMember;
