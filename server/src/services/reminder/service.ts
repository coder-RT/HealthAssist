/**
 * Reminder Service
 * 
 * Deterministic reminder scheduling - NO LLM involved.
 * Uses BullMQ for reliable job scheduling.
 * 
 * @module reminder-service
 */

import { PrismaClient, Reminder, ReminderFrequency, ReminderStatus } from '@prisma/client';
import { Queue } from 'bullmq';
import { ReminderCreate, ReminderUpdate } from '../../types';
import { logger } from '../../utils/logger';

// ============================================
// Prisma & Queue Setup
// ============================================

const prisma = new PrismaClient();

// BullMQ queue for reminder dispatches (lazy loaded)
let reminderQueue: Queue | null = null;

function getReminderQueue(): Queue | null {
  if (reminderQueue) return reminderQueue;
  
  try {
    reminderQueue = new Queue('reminders', {
      connection: {
        url: process.env.REDIS_URL || 'redis://localhost:6379',
      },
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: 100,
        removeOnFail: 1000,
      },
    });
    return reminderQueue;
  } catch (error) {
    logger.warn('Redis not available - reminder scheduling disabled');
    return null;
  }
}

// ============================================
// Create Reminder
// ============================================

export async function createReminder(data: ReminderCreate): Promise<Reminder> {
  const nextDispatch = calculateNextDispatch(
    data.reminderTime,
    data.frequency,
    data.daysOfWeek
  );

  const reminder = await prisma.reminder.create({
    data: {
      userId: data.userId,
      medicineName: data.medicineName,
      medicineId: data.medicineId,
      reminderTime: data.reminderTime,
      frequency: data.frequency as ReminderFrequency,
      daysOfWeek: data.daysOfWeek || [],
      status: 'ACTIVE',
      nextDispatchAt: nextDispatch,
    },
  });

  // Schedule the job
  await scheduleReminderJob(reminder);

  logger.info('Reminder created', {
    reminderId: reminder.id,
    userId: data.userId,
    medicineName: data.medicineName,
    nextDispatch: nextDispatch.toISOString(),
  });

  return reminder;
}

// ============================================
// Update Reminder
// ============================================

export async function updateReminder(
  reminderId: string,
  userId: string,
  data: ReminderUpdate
): Promise<Reminder> {
  const existing = await prisma.reminder.findFirst({
    where: { id: reminderId, userId },
  });

  if (!existing) {
    throw new Error('Reminder not found');
  }

  const updateData: any = { ...data };

  // Recalculate next dispatch if time or frequency changed
  if (data.reminderTime || data.frequency) {
    updateData.nextDispatchAt = calculateNextDispatch(
      data.reminderTime || existing.reminderTime,
      (data.frequency || existing.frequency) as ReminderFrequency,
      existing.daysOfWeek
    );
  }

  const updated = await prisma.reminder.update({
    where: { id: reminderId },
    data: updateData,
  });

  // Reschedule if status is active
  if (updated.status === 'ACTIVE') {
    await scheduleReminderJob(updated);
  } else {
    // Remove scheduled job if paused/cancelled
    const queue = getReminderQueue();
    if (queue) {
      await queue.remove(reminderId);
    }
  }

  logger.info('Reminder updated', {
    reminderId,
    userId,
    status: updated.status,
  });

  return updated;
}

// ============================================
// Delete Reminder
// ============================================

export async function deleteReminder(
  reminderId: string,
  userId: string
): Promise<void> {
  const existing = await prisma.reminder.findFirst({
    where: { id: reminderId, userId },
  });

  if (!existing) {
    throw new Error('Reminder not found');
  }

  await prisma.reminder.update({
    where: { id: reminderId },
    data: { status: 'CANCELLED' },
  });

  const queue = getReminderQueue();
  if (queue) {
    await queue.remove(reminderId);
  }

  logger.info('Reminder cancelled', { reminderId, userId });
}

// ============================================
// Get User Reminders
// ============================================

export async function getUserReminders(
  userId: string,
  status?: ReminderStatus
): Promise<Reminder[]> {
  return prisma.reminder.findMany({
    where: {
      userId,
      status: status || 'ACTIVE',
    },
    orderBy: { reminderTime: 'asc' },
  });
}

// ============================================
// Parse Reminder Request
// ============================================

export function parseReminderRequest(
  message: string,
  entities?: { time?: string; medicineName?: string; frequency?: string }
): {
  medicineName?: string;
  time?: string;
  frequency?: ReminderFrequency;
} {
  let medicineName = entities?.medicineName;
  let time = entities?.time;
  let frequency: ReminderFrequency = 'DAILY';

  // Extract medicine name from message
  if (!medicineName) {
    const medMatch = message.match(
      /(?:take|for)\s+([A-Za-z0-9\-]+(?:\s+\d+(?:mg|ml|g)?)?)/i
    );
    if (medMatch) {
      medicineName = medMatch[1].trim();
    }
  }

  // Extract time from message
  if (!time) {
    // Match patterns like "9 PM", "21:00", "9:30 am"
    const timeMatch = message.match(
      /(?:at\s+)?(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i
    );
    if (timeMatch) {
      time = normalizeTime(timeMatch[1]);
    }
  } else {
    time = normalizeTime(time);
  }

  // Extract frequency
  if (entities?.frequency) {
    frequency = entities.frequency.toUpperCase() as ReminderFrequency;
  } else if (/\bdaily\b/i.test(message)) {
    frequency = 'DAILY';
  } else if (/\bweekly\b/i.test(message)) {
    frequency = 'WEEKLY';
  } else if (/\bonce\b/i.test(message)) {
    frequency = 'ONCE';
  }

  return { medicineName, time, frequency };
}

// ============================================
// Time Utilities
// ============================================

function normalizeTime(timeStr: string): string {
  const cleaned = timeStr.trim().toLowerCase();
  
  // Handle 24-hour format
  if (/^\d{1,2}:\d{2}$/.test(cleaned)) {
    return cleaned;
  }

  // Handle 12-hour format
  const match = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!match) {
    return '09:00'; // Default
  }

  let hours = parseInt(match[1], 10);
  const minutes = match[2] || '00';
  const period = match[3];

  if (period === 'pm' && hours < 12) {
    hours += 12;
  } else if (period === 'am' && hours === 12) {
    hours = 0;
  }

  return `${hours.toString().padStart(2, '0')}:${minutes}`;
}

function calculateNextDispatch(
  timeStr: string,
  frequency: ReminderFrequency,
  daysOfWeek?: number[]
): Date {
  const [hours, minutes] = timeStr.split(':').map(Number);
  const now = new Date();
  const next = new Date();

  next.setHours(hours, minutes, 0, 0);

  // If the time has passed today, move to tomorrow
  if (next <= now) {
    next.setDate(next.getDate() + 1);
  }

  // Handle weekly frequency
  if (frequency === 'WEEKLY' && daysOfWeek && daysOfWeek.length > 0) {
    while (!daysOfWeek.includes(next.getDay())) {
      next.setDate(next.getDate() + 1);
    }
  }

  return next;
}

// ============================================
// Job Scheduling
// ============================================

async function scheduleReminderJob(reminder: Reminder): Promise<void> {
  if (!reminder.nextDispatchAt || reminder.status !== 'ACTIVE') {
    return;
  }

  const queue = getReminderQueue();
  if (!queue) {
    logger.warn('Redis not available - reminder not scheduled', {
      reminderId: reminder.id,
    });
    return;
  }

  const delay = reminder.nextDispatchAt.getTime() - Date.now();

  if (delay <= 0) {
    // If delay is negative, dispatch immediately (shouldn't happen normally)
    logger.warn('Reminder scheduled in the past, dispatching immediately', {
      reminderId: reminder.id,
    });
  }

  await queue.add(
    'dispatch',
    {
      reminderId: reminder.id,
      userId: reminder.userId,
      medicineName: reminder.medicineName,
    },
    {
      jobId: reminder.id,
      delay: Math.max(0, delay),
    }
  );

  logger.info('Reminder job scheduled', {
    reminderId: reminder.id,
    delay: Math.max(0, delay),
    nextDispatch: reminder.nextDispatchAt.toISOString(),
  });
}

// ============================================
// Dispatch Reminder (called by worker)
// ============================================

export async function dispatchReminder(reminderId: string): Promise<void> {
  const reminder = await prisma.reminder.findUnique({
    where: { id: reminderId },
    include: { user: true },
  });

  if (!reminder || reminder.status !== 'ACTIVE') {
    logger.info('Skipping inactive reminder', { reminderId });
    return;
  }

  // Import dynamically to avoid circular dependency
  const { sendWhatsAppMessage } = await import('../whatsapp/handler');

  // Send WhatsApp notification
  const result = await sendWhatsAppMessage(
    reminder.user.whatsappId,
    `⏰ *Medicine Reminder*\n\nTime to take your *${reminder.medicineName}*!`
  );

  // Log dispatch
  await prisma.reminderDispatch.create({
    data: {
      reminderId: reminder.id,
      scheduledAt: reminder.nextDispatchAt!,
      sentAt: new Date(),
      status: result.success ? 'SENT' : 'FAILED',
      twilioSid: result.sid,
      error: result.error,
    },
  });

  // Update reminder
  const nextDispatch =
    reminder.frequency === 'ONCE'
      ? null
      : calculateNextDispatch(
          reminder.reminderTime,
          reminder.frequency,
          reminder.daysOfWeek
        );

  await prisma.reminder.update({
    where: { id: reminderId },
    data: {
      lastDispatchAt: new Date(),
      nextDispatchAt: nextDispatch,
      status: reminder.frequency === 'ONCE' ? 'COMPLETED' : 'ACTIVE',
    },
  });

  // Schedule next dispatch if recurring
  if (nextDispatch && reminder.frequency !== 'ONCE') {
    await scheduleReminderJob({
      ...reminder,
      nextDispatchAt: nextDispatch,
    });
  }

  logger.info('Reminder dispatched', {
    reminderId,
    userId: reminder.userId,
    success: result.success,
  });
}
