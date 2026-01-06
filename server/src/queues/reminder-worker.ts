/**
 * Reminder Worker
 * 
 * BullMQ worker for processing reminder dispatches.
 * Runs as a separate process for reliability.
 * 
 * Usage:
 *   npm run worker:reminders
 * 
 * @module reminder-worker
 */

import { Worker, Job } from 'bullmq';
import dotenv from 'dotenv';

dotenv.config();

import { dispatchReminder } from '../services/reminder/service';
import { logger } from '../utils/logger';

// ============================================
// Worker Configuration
// ============================================

const connection = {
  url: process.env.REDIS_URL || 'redis://localhost:6379',
};

// ============================================
// Worker Definition
// ============================================

const worker = new Worker(
  'reminders',
  async (job: Job) => {
    const { reminderId, userId, medicineName } = job.data;

    logger.info('Processing reminder dispatch', {
      jobId: job.id,
      reminderId,
      medicineName,
    });

    await dispatchReminder(reminderId);

    logger.info('Reminder dispatch completed', {
      jobId: job.id,
      reminderId,
    });
  },
  {
    connection,
    concurrency: 5, // Process 5 reminders concurrently
    limiter: {
      max: 30,      // Max 30 jobs
      duration: 60000, // per minute (WhatsApp rate limiting)
    },
  }
);

// ============================================
// Event Handlers
// ============================================

worker.on('completed', (job) => {
  logger.info('Job completed', {
    jobId: job.id,
    reminderId: job.data.reminderId,
  });
});

worker.on('failed', (job, err) => {
  logger.error('Job failed', {
    jobId: job?.id,
    reminderId: job?.data?.reminderId,
    error: err.message,
    attempts: job?.attemptsMade,
  });
});

worker.on('error', (err) => {
  logger.error('Worker error', { error: err.message });
});

// ============================================
// Graceful Shutdown
// ============================================

async function shutdown() {
  logger.info('Shutting down reminder worker...');
  await worker.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

logger.info('Reminder worker started');
logger.info(`Connected to Redis: ${process.env.REDIS_URL || 'redis://localhost:6379'}`);
