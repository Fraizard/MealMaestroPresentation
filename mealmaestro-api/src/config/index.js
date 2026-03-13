const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const config = {
    // Server
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT, 10) || 3000,
    apiBaseUrl: process.env.API_BASE_URL || 'http://localhost:3000',

    // Database
    db: {
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT, 10) || 3306,
        name: process.env.DB_NAME || 'mealmaestro',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        dialect: 'mysql',
        pool: {
            max: 10,
            min: 0,
            acquire: 30000,
            idle: 10000
        },
        logging: process.env.NODE_ENV === 'development' ? (msg) => require('../utils/logger').debug(msg) : false
    },

    // JWT
    jwt: {
        secret: process.env.JWT_SECRET,
        expiry: process.env.JWT_EXPIRY || '15m',
        refreshSecret: process.env.REFRESH_TOKEN_SECRET,
        refreshExpiry: process.env.REFRESH_TOKEN_EXPIRY || '7d'
    },

    // Google OAuth
    google: {
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackUrl: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3000/api/v1/auth/google/callback'
    },

    // AI
    ai: {
        provider: process.env.AI_PROVIDER || 'ollama',
        ollama: {
            host: process.env.OLLAMA_HOST || 'http://localhost:11434',
            modelText: process.env.OLLAMA_MODEL_TEXT || 'llama3.1:8b',
            modelVision: process.env.OLLAMA_MODEL_VISION || 'llava:13b'
        },
        openai: {
            apiKey: process.env.OPENAI_API_KEY,
            model: process.env.OPENAI_MODEL || 'gpt-4-vision-preview'
        }
    },

    // Uploads
    upload: {
        dir: process.env.UPLOAD_DIR || './uploads',
        maxFileSize: parseInt(process.env.MAX_FILE_SIZE, 10) || 10 * 1024 * 1024 // 10MB
    },

    // Logging
    logging: {
        level: process.env.LOG_LEVEL || 'debug'
    }
};

// Validation des secrets JWT (tous environnements)
if (!config.jwt.secret || !config.jwt.refreshSecret) {
    throw new Error('FATAL: JWT_SECRET and REFRESH_TOKEN_SECRET must be set in environment variables.');
}

module.exports = config;
