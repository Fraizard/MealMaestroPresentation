const app = require('./app');
const config = require('./config');
const { testConnection } = require('./config/database');
const { sequelize } = require('./config/database');
const { logger } = require('./utils');
const { cleanupExpiredTokens } = require('./controllers/auth.controller');

const startServer = async () => {
    try {
        // Test database connection
        const dbConnected = await testConnection();

        if (!dbConnected) {
            logger.error('Failed to connect to database. Exiting...');
            process.exit(1);
        }

        // Start server
        const server = app.listen(config.port, () => {
            logger.info(`
╔═══════════════════════════════════════════════════════════╗
║            🍽️  MealMaestro API Server                      ║
╠═══════════════════════════════════════════════════════════╣
║  Environment: ${config.env.padEnd(42)}║
║  Port: ${config.port.toString().padEnd(49)}║
║  URL: ${config.apiBaseUrl.padEnd(50)}║
╚═══════════════════════════════════════════════════════════╝
      `);
        });

        // Timeout étendu pour les requêtes IA longues (modèles gratuits = lents)
        // Backend : 2 tentatives × 120s + délais = ~250s max
        server.timeout = 320000;          // 5 min 20s
        server.keepAliveTimeout = 325000; // légèrement supérieur au timeout

        // Cleanup des refresh tokens expirés toutes les 6 heures
        setInterval(async () => {
            try {
                const count = await cleanupExpiredTokens();
                if (count > 0) logger.info(`Cleaned up ${count} expired refresh tokens.`);
            } catch (err) {
                logger.error('Refresh token cleanup error:', err.message);
            }
        }, 6 * 60 * 60 * 1000);

        // Graceful shutdown
        const exitHandler = () => {
            if (server) {
                server.close(() => {
                    logger.info('Server closed');
                    process.exit(0);
                });
            } else {
                process.exit(0);
            }
        };

        const unexpectedErrorHandler = (error) => {
            logger.error('Unexpected error:', error);
            exitHandler();
        };

        process.on('uncaughtException', unexpectedErrorHandler);
        process.on('unhandledRejection', unexpectedErrorHandler);
        process.on('SIGTERM', exitHandler);
        process.on('SIGINT', exitHandler);

    } catch (error) {
        logger.error('Failed to start server:', error);
        process.exit(1);
    }
};

startServer();
