/**
 * Reminder API Routes
 * 
 * CRUD operations for medicine reminders.
 * 
 * @module routes/reminder
 */

import { Router, Request, Response } from 'express';
import { 
  createReminder,
  updateReminder,
  deleteReminder,
  getUserReminders,
} from '../services/reminder/service';
import { ReminderCreate, ReminderUpdate, ApiResponse } from '../types';
import { logger } from '../utils/logger';

const router = Router();

/**
 * GET /api/reminders
 * 
 * Get all reminders for a user
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    // TODO: Get userId from auth middleware
    const userId = req.query.userId as string;
    const status = req.query.status as any;

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'userId is required',
      } as ApiResponse);
    }

    const reminders = await getUserReminders(userId, status);

    res.json({
      success: true,
      data: { reminders },
    } as ApiResponse);
  } catch (error) {
    logger.error('Get reminders error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to get reminders',
    } as ApiResponse);
  }
});

/**
 * POST /api/reminders
 * 
 * Create a new reminder
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const data: ReminderCreate = req.body;

    if (!data.userId || !data.medicineName || !data.reminderTime) {
      return res.status(400).json({
        success: false,
        error: 'userId, medicineName, and reminderTime are required',
      } as ApiResponse);
    }

    const reminder = await createReminder(data);

    res.status(201).json({
      success: true,
      data: { reminder },
      message: 'Reminder created successfully',
    } as ApiResponse);
  } catch (error) {
    logger.error('Create reminder error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to create reminder',
    } as ApiResponse);
  }
});

/**
 * PATCH /api/reminders/:id
 * 
 * Update a reminder
 */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.body.userId as string;
    const data: ReminderUpdate = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'userId is required',
      } as ApiResponse);
    }

    const reminder = await updateReminder(id, userId, data);

    res.json({
      success: true,
      data: { reminder },
      message: 'Reminder updated successfully',
    } as ApiResponse);
  } catch (error) {
    logger.error('Update reminder error', { error: (error as Error).message });
    
    if ((error as Error).message === 'Reminder not found') {
      return res.status(404).json({
        success: false,
        error: 'Reminder not found',
      } as ApiResponse);
    }

    res.status(500).json({
      success: false,
      error: 'Failed to update reminder',
    } as ApiResponse);
  }
});

/**
 * DELETE /api/reminders/:id
 * 
 * Cancel a reminder
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'userId is required',
      } as ApiResponse);
    }

    await deleteReminder(id, userId);

    res.json({
      success: true,
      message: 'Reminder cancelled successfully',
    } as ApiResponse);
  } catch (error) {
    logger.error('Delete reminder error', { error: (error as Error).message });
    
    if ((error as Error).message === 'Reminder not found') {
      return res.status(404).json({
        success: false,
        error: 'Reminder not found',
      } as ApiResponse);
    }

    res.status(500).json({
      success: false,
      error: 'Failed to delete reminder',
    } as ApiResponse);
  }
});

export default router;
