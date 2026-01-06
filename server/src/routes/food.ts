/**
 * Food & Lifestyle Tracking API Routes
 * 
 * Endpoints for logging meals and tracking eating habits.
 * 
 * @module routes/food
 */

import { Router, Request, Response } from 'express';
import { MealType, FoodCategory, PortionSize } from '@prisma/client';
import {
  logFood,
  getFoodLogs,
  getFoodLogById,
  updateFoodLog,
  deleteFoodLog,
  getDailySummary,
  getWeeklySummary,
  getEnums,
} from '../services/food';
import { logger } from '../utils/logger';

const router = Router();

// ============================================
// Enums & Categories
// ============================================

/**
 * GET /api/food/enums
 * 
 * Get available meal types, food categories, and portion sizes
 */
router.get('/enums', (req: Request, res: Response) => {
  res.json({
    success: true,
    data: getEnums(),
  });
});

// ============================================
// Food Log CRUD
// ============================================

/**
 * POST /api/food/log
 * 
 * Log a meal/food entry
 */
router.post('/log', async (req: Request, res: Response) => {
  try {
    const {
      userId,
      mealType,
      foodItems,
      foodCategory,
      portionSize,
      calories,
      waterIntake,
      isHealthy,
      note,
      recordedAt,
    } = req.body;
    
    if (!userId || !mealType || !foodItems || !Array.isArray(foodItems)) {
      return res.status(400).json({
        success: false,
        error: 'userId, mealType, and foodItems[] are required',
      });
    }
    
    if (!Object.keys(MealType).includes(mealType)) {
      return res.status(400).json({
        success: false,
        error: `Invalid mealType. Must be one of: ${Object.keys(MealType).join(', ')}`,
      });
    }
    
    const log = await logFood({
      userId,
      mealType: mealType as MealType,
      foodItems,
      foodCategory: foodCategory || [],
      portionSize: portionSize as PortionSize | undefined,
      calories: calories ? parseInt(calories) : null,
      waterIntake: waterIntake ? parseInt(waterIntake) : null,
      isHealthy: isHealthy !== undefined ? Boolean(isHealthy) : null,
      note: note || null,
      recordedAt: recordedAt ? new Date(recordedAt) : undefined,
    });
    
    res.status(201).json({
      success: true,
      data: { log },
      message: `${mealType.toLowerCase()} logged successfully`,
    });
  } catch (error) {
    logger.error('Log food error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to log food',
    });
  }
});

/**
 * GET /api/food/logs
 * 
 * Get user's food logs with optional filters
 */
router.get('/logs', async (req: Request, res: Response) => {
  try {
    const { userId, mealType, startDate, endDate, limit } = req.query;
    
    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'userId is required',
      });
    }
    
    const logs = await getFoodLogs({
      userId: userId as string,
      mealType: mealType as MealType | undefined,
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
      limit: limit ? parseInt(limit as string) : undefined,
    });
    
    res.json({
      success: true,
      data: { logs, count: logs.length },
    });
  } catch (error) {
    logger.error('Get food logs error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to get food logs',
    });
  }
});

/**
 * GET /api/food/logs/:id
 * 
 * Get a specific food log
 */
router.get('/logs/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const log = await getFoodLogById(id);
    
    if (!log) {
      return res.status(404).json({
        success: false,
        error: 'Food log not found',
      });
    }
    
    res.json({
      success: true,
      data: { log },
    });
  } catch (error) {
    logger.error('Get food log error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to get food log',
    });
  }
});

/**
 * PATCH /api/food/logs/:id
 * 
 * Update a food log
 */
router.patch('/logs/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { userId, ...updateData } = req.body;
    
    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'userId is required',
      });
    }
    
    const log = await updateFoodLog(id, userId, updateData);
    
    if (!log) {
      return res.status(404).json({
        success: false,
        error: 'Food log not found',
      });
    }
    
    res.json({
      success: true,
      data: { log },
      message: 'Food log updated',
    });
  } catch (error) {
    logger.error('Update food log error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to update food log',
    });
  }
});

/**
 * DELETE /api/food/logs/:id
 * 
 * Delete a food log
 */
router.delete('/logs/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'userId is required',
      });
    }
    
    const deleted = await deleteFoodLog(id, userId);
    
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Food log not found',
      });
    }
    
    res.json({
      success: true,
      message: 'Food log deleted',
    });
  } catch (error) {
    logger.error('Delete food log error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to delete food log',
    });
  }
});

// ============================================
// Summaries & Analytics
// ============================================

/**
 * GET /api/food/summary/daily
 * 
 * Get daily summary for a specific date
 */
router.get('/summary/daily', async (req: Request, res: Response) => {
  try {
    const { userId, date } = req.query;
    
    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'userId is required',
      });
    }
    
    const targetDate = date ? new Date(date as string) : new Date();
    const summary = await getDailySummary(userId as string, targetDate);
    
    res.json({
      success: true,
      data: { summary },
    });
  } catch (error) {
    logger.error('Get daily summary error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to get daily summary',
    });
  }
});

/**
 * GET /api/food/summary/weekly
 * 
 * Get weekly summary (last 7 days)
 */
router.get('/summary/weekly', async (req: Request, res: Response) => {
  try {
    const { userId, endDate } = req.query;
    
    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'userId is required',
      });
    }
    
    const targetEndDate = endDate ? new Date(endDate as string) : new Date();
    const summaries = await getWeeklySummary(userId as string, targetEndDate);
    
    // Calculate weekly totals
    const weeklyTotals = {
      totalMeals: summaries.reduce((a, b) => a + b.totalMeals, 0),
      totalCalories: summaries.reduce((a, b) => a + b.totalCalories, 0),
      totalWater: summaries.reduce((a, b) => a + b.waterIntake, 0),
      healthyMeals: summaries.reduce((a, b) => a + b.healthyMeals, 0),
      unhealthyMeals: summaries.reduce((a, b) => a + b.unhealthyMeals, 0),
      avgMealsPerDay: (summaries.reduce((a, b) => a + b.totalMeals, 0) / 7).toFixed(1),
    };
    
    res.json({
      success: true,
      data: { 
        dailySummaries: summaries,
        weeklyTotals,
      },
    });
  } catch (error) {
    logger.error('Get weekly summary error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to get weekly summary',
    });
  }
});

export default router;
