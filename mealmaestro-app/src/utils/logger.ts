/**
 * Logger - Utility de logging conditionnel
 *
 * En mode __DEV__, affiche les logs dans la console.
 * En production, les logs sont silencieux.
 *
 * Usage:
 *   import { logger } from '../utils/logger';
 *   logger.info('[Component]', 'message', data);
 *   logger.warn('[Component]', 'warning');
 *   logger.error('[Component]', 'error', error);
 */

const isProduction = !__DEV__;

export const logger = {
    info: (...args: unknown[]) => {
        if (!isProduction) console.log(...args);
        else {
            // Integration future: Sentry.addBreadcrumb({ message: JSON.stringify(args), level: 'info' });
        }
    },
    warn: (...args: unknown[]) => {
        if (!isProduction) console.warn(...args);
        else {
            // Integration future: Sentry.addBreadcrumb({ message: JSON.stringify(args), level: 'warning' });
        }
    },
    error: (...args: unknown[]) => {
        if (!isProduction) console.error(...args);
        else {
            // Envoyer silencieusement le rapport de crash en prod
            // const errorObj = args.find(arg => arg instanceof Error);
            // if (errorObj) Sentry.captureException(errorObj);
            // else Sentry.captureMessage(JSON.stringify(args));
        }
    },
};

export default logger;
