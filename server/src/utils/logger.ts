/**
 * Structured Logger
 * 
 * Uses Winston for structured logging with correlation IDs.
 * 
 * @module logger
 */

import winston from 'winston';

const { combine, timestamp, json, errors, printf } = winston.format;

// Custom format for development
const devFormat = printf(({ level, message, timestamp, ...meta }) => {
  const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
  return `${timestamp} [${level.toUpperCase()}] ${message} ${metaStr}`;
});

// Create logger instance
export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(
    errors({ stack: true }),
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    process.env.NODE_ENV === 'production' ? json() : devFormat
  ),
  defaultMeta: { service: 'healthassist' },
  transports: [
    new winston.transports.Console(),
    // In production, add file transports or external logging service
  ],
});

// Request logging middleware context
export function createRequestLogger(correlationId: string) {
  return logger.child({ correlationId });
}
