/**
 * Migration : Créer la table refresh_tokens
 * Exécuter : node src/migrations/create-refresh-tokens.js
 */

const { sequelize } = require('../config/database');
const { logger } = require('../utils');

const up = async () => {
    try {
        await sequelize.authenticate();
        logger.info('Connected to database.');

        await sequelize.query(`
            CREATE TABLE IF NOT EXISTS refresh_tokens (
                id CHAR(36) PRIMARY KEY,
                user_id CHAR(36) NOT NULL,
                token_hash VARCHAR(64) NOT NULL UNIQUE,
                expires_at DATETIME NOT NULL,
                revoked_at DATETIME DEFAULT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                INDEX idx_refresh_tokens_user (user_id),
                INDEX idx_refresh_tokens_hash (token_hash),
                INDEX idx_refresh_tokens_expires (expires_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        `);

        logger.info('Table refresh_tokens created successfully.');
        process.exit(0);
    } catch (error) {
        logger.error('Migration failed:', error.message);
        process.exit(1);
    }
};

up();
