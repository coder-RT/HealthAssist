/**
 * HealthAssist Server
 * 
 * WhatsApp-first healthcare information assistant.
 * 
 * @module server
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

import { logger } from './utils/logger';
import { checkMedIntelConnection } from './services/medicine/medintel-client';

// Routes
import whatsappRoutes from './routes/whatsapp';
import medicineRoutes from './routes/medicine';
import reminderRoutes from './routes/reminder';
import symptomRoutes from './routes/symptoms';
import foodRoutes from './routes/food';
import reportRoutes from './routes/reports';

// ============================================
// Express App Setup
// ============================================

const app = express();
const PORT = parseInt(process.env.PORT || '4002', 10);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false, // Disable for WhatsApp webhook
}));

// CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
}));

// Request parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true })); // For Twilio webhooks

// Request logging
app.use(morgan('combined', {
  stream: {
    write: (message) => logger.info(message.trim()),
  },
}));

// ============================================
// Routes
// ============================================

// Health check
app.get('/health', async (req, res) => {
  const medintelOk = await checkMedIntelConnection();
  
  res.json({
    status: 'ok',
    service: 'healthassist',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    dependencies: {
      medintel: medintelOk ? 'connected' : 'disconnected',
    },
  });
});

// API routes
app.use('/whatsapp', whatsappRoutes);
app.use('/api/medicines', medicineRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/symptoms', symptomRoutes);
app.use('/api/food', foodRoutes);
app.use('/api/reports', reportRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Not found',
  });
});

// Error handler
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });

  res.status(500).json({
    success: false,
    error: 'Internal server error',
  });
});

// ============================================
// Start Server
// ============================================

async function startServer() {
  try {
    // Check MedIntel connection
    const medintelOk = await checkMedIntelConnection();
    if (!medintelOk) {
      logger.warn('MedIntel database connection failed - medicine lookups will not work');
    } else {
      logger.info('MedIntel database connected (READ-ONLY)');
    }

    app.listen(PORT, () => {
      logger.info(`HealthAssist server running on port ${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
      logger.info(`WhatsApp webhook: http://localhost:${PORT}/whatsapp/webhook`);
      logger.info(`Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    logger.error('Failed to start server', { error: (error as Error).message });
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  logger.info('Received SIGINT, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Received SIGTERM, shutting down gracefully...');
  process.exit(0);
});

startServer();
