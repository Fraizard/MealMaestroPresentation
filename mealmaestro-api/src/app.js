const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const { logger, ApiError } = require('./utils');
const { errorConverter, errorHandler } = require('./middleware/error.middleware');

const app = express();

// Trust the first proxy (Synology/Nginx)
app.set('trust proxy', 1);

// Sécurité - Helmet avec config conditionnelle par environnement
const helmetConfig = config.env === 'production'
    ? {
        crossOriginResourcePolicy: { policy: "same-origin" },
        crossOriginOpenerPolicy: { policy: "same-origin" },
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                imgSrc: ["'self'", 'data:', 'https:'],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'"],
                connectSrc: ["'self'"],
            }
        }
    }
    : {
        crossOriginResourcePolicy: { policy: "cross-origin" },
        crossOriginOpenerPolicy: false
    };
app.use(helmet(helmetConfig));

// CORS - Whitelist configurable par environnement
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:8081,http://localhost:19006')
    .split(',')
    .map(o => o.trim());

app.use(cors({
    origin: config.env === 'production'
        ? allowedOrigins
        : true, // Permissif en dev uniquement
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Preflight - syntaxe compatible Express 5+
app.options('/{*splat}', cors());

// Body parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting global (500 requêtes / 15 min par IP) — désactivé en dev
if (config.env !== 'development') {
    const globalLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 500,
        message: { success: false, message: 'Too many requests, please try again later.' },
        standardHeaders: true,
        legacyHeaders: false,
        skip: (req) => req.path === '/health'
    });
    app.use(globalLimiter);
}

// Rate limiting strict pour les routes IA (5 requêtes / min par IP)
const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 5,
    message: { success: false, message: 'Too many AI requests, please wait before trying again.' },
    standardHeaders: true,
    legacyHeaders: false
});
app.use('/api/v1/recipes/generate', aiLimiter);
app.use('/api/v1/recipes/import', aiLimiter);
app.use('/api/v1/planning/generate-week', aiLimiter);
app.use('/api/v1/planning/regenerate-day', aiLimiter);
app.use('/api/v1/households/:householdId/stock/vision', aiLimiter);
app.use('/api/v1/households/:householdId/stock/scan-list', aiLimiter);
app.use('/api/v1/households/:householdId/stock/analyze', aiLimiter);

// Logging HTTP
app.use(morgan('combined', {
    stream: { write: (message) => logger.http(message.trim()) }
}));

// Root route - Welcome message (handles bots/ping)
app.all('/', (req, res) => {
    res.status(200).send('MealMaestro API');
});

// Health check
app.get('/health', (req, res) => {
    res.json({
        success: true,
        status: 'healthy',
        timestamp: new Date().toISOString(),
        environment: config.env
    });
});

// API Routes
app.use('/api/v1', require('./routes'));

// Fichiers uploadés — servis statiquement (UUIDs aléatoires, pas d'énumération possible)
// TODO: implémenter des signed URLs pour un accès strictement authentifié
const path = require('path');
const uploadsPath = path.join(__dirname, '../uploads');

app.use('/uploads', express.static(uploadsPath));
app.use('/api/v1/uploads', express.static(uploadsPath));

// 404 handler
app.use((req, res, next) => {
    next(ApiError.notFound(`Route ${req.originalUrl} not found`));
});

// Error handlers
app.use(errorConverter);
app.use(errorHandler);

module.exports = app;
