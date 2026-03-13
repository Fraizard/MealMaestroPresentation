const { Sequelize } = require('sequelize');
const config = require('./index');
const logger = require('../utils/logger');

const sequelize = new Sequelize(
    config.db.name,
    config.db.user,
    config.db.password,
    {
        host: config.db.host,
        port: config.db.port,
        dialect: config.db.dialect,
        pool: config.db.pool,
        logging: config.db.logging,
        define: {
            timestamps: true,
            underscored: true, // Utilise snake_case pour les colonnes
            freezeTableName: true
        },
        dialectOptions: {
            charset: 'utf8mb4'
        }
    }
);

// Test de connexion
const testConnection = async () => {
    try {
        await sequelize.authenticate();
        logger.info('Database connection established successfully.');
        return true;
    } catch (error) {
        logger.error('Unable to connect to the database:', error.message);
        return false;
    }
};

module.exports = { sequelize, testConnection };
