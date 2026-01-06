/**
 * Symptom Tracking API Routes
 * 
 * Endpoints for managing symptom types and logging symptoms.
 * 
 * @module routes/symptoms
 */

import { Router, Request, Response } from 'express';
import { SymptomCategory } from '@prisma/client';
import {
  getSymptomTypes,
  getSymptomTypeById,
  createCustomSymptomType,
  deleteCustomSymptomType,
  logSymptom,
  getSymptomLogs,
  getChartData,
  deleteSymptomLog,
  getSymptomInsight,
} from '../services/symptom';
import { logger } from '../utils/logger';

const router = Router();

// ============================================
// Symptom Type Routes
// ============================================

/**
 * GET /api/symptoms/types
 * 
 * List all symptom types (built-in + user's custom)
 */
router.get('/types', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string | undefined;
    const types = await getSymptomTypes(userId);
    
    // Group by category for easier frontend rendering
    const grouped = types.reduce((acc, type) => {
      if (!acc[type.category]) {
        acc[type.category] = [];
      }
      acc[type.category].push(type);
      return acc;
    }, {} as Record<string, typeof types>);
    
    res.json({
      success: true,
      data: {
        types,
        grouped,
        categories: Object.keys(SymptomCategory),
      },
    });
  } catch (error) {
    logger.error('Get symptom types error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to get symptom types',
    });
  }
});

/**
 * GET /api/symptoms/types/:id
 * 
 * Get a specific symptom type
 */
router.get('/types/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const type = await getSymptomTypeById(id);
    
    if (!type) {
      return res.status(404).json({
        success: false,
        error: 'Symptom type not found',
      });
    }
    
    res.json({
      success: true,
      data: { type },
    });
  } catch (error) {
    logger.error('Get symptom type error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to get symptom type',
    });
  }
});

/**
 * POST /api/symptoms/types
 * 
 * Create a custom symptom type
 */
router.post('/types', async (req: Request, res: Response) => {
  try {
    const { userId, name, displayName, category, unit, minValue, maxValue } = req.body;
    
    if (!userId || !name || !displayName || !category) {
      return res.status(400).json({
        success: false,
        error: 'userId, name, displayName, and category are required',
      });
    }
    
    if (!Object.keys(SymptomCategory).includes(category)) {
      return res.status(400).json({
        success: false,
        error: `Invalid category. Must be one of: ${Object.keys(SymptomCategory).join(', ')}`,
      });
    }
    
    const type = await createCustomSymptomType({
      userId,
      name,
      displayName,
      category: category as SymptomCategory,
      unit: unit || null,
      minValue: minValue !== undefined ? parseFloat(minValue) : null,
      maxValue: maxValue !== undefined ? parseFloat(maxValue) : null,
    });
    
    res.status(201).json({
      success: true,
      data: { type },
      message: `Custom symptom "${displayName}" created`,
    });
  } catch (error) {
    logger.error('Create symptom type error', { error: (error as Error).message });
    
    if ((error as Error).message.includes('Unique constraint')) {
      return res.status(409).json({
        success: false,
        error: 'A symptom type with this name already exists',
      });
    }
    
    res.status(500).json({
      success: false,
      error: 'Failed to create symptom type',
    });
  }
});

/**
 * DELETE /api/symptoms/types/:id
 * 
 * Delete a custom symptom type (user-owned only)
 */
router.delete('/types/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'userId is required',
      });
    }
    
    const deleted = await deleteCustomSymptomType(id, userId);
    
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Symptom type not found or cannot be deleted (built-in types cannot be deleted)',
      });
    }
    
    res.json({
      success: true,
      message: 'Symptom type deleted',
    });
  } catch (error) {
    logger.error('Delete symptom type error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to delete symptom type',
    });
  }
});

// ============================================
// Symptom Log Routes
// ============================================

/**
 * POST /api/symptoms/log
 * 
 * Log a symptom entry
 */
router.post('/log', async (req: Request, res: Response) => {
  try {
    const { userId, symptomTypeId, value, value2, note, recordedAt } = req.body;
    
    if (!userId || !symptomTypeId || value === undefined) {
      return res.status(400).json({
        success: false,
        error: 'userId, symptomTypeId, and value are required',
      });
    }
    
    const log = await logSymptom({
      userId,
      symptomTypeId,
      value: parseFloat(value),
      value2: value2 !== undefined ? parseFloat(value2) : null,
      note: note || null,
      recordedAt: recordedAt ? new Date(recordedAt) : undefined,
    });
    
    // Get insight for the logged symptom
    const insight = await getSymptomInsight(userId, symptomTypeId);
    
    res.status(201).json({
      success: true,
      data: { log, insight },
      message: 'Symptom logged successfully',
    });
  } catch (error) {
    logger.error('Log symptom error', { error: (error as Error).message });
    
    const errorMessage = (error as Error).message;
    if (errorMessage.includes('not found') || errorMessage.includes('Value must be')) {
      return res.status(400).json({
        success: false,
        error: errorMessage,
      });
    }
    
    res.status(500).json({
      success: false,
      error: 'Failed to log symptom',
    });
  }
});

/**
 * GET /api/symptoms/logs
 * 
 * Get user's symptom logs with optional filters
 */
router.get('/logs', async (req: Request, res: Response) => {
  try {
    const { userId, symptomTypeId, startDate, endDate, limit } = req.query;
    
    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'userId is required',
      });
    }
    
    const logs = await getSymptomLogs({
      userId: userId as string,
      symptomTypeId: symptomTypeId as string | undefined,
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
      limit: limit ? parseInt(limit as string) : undefined,
    });
    
    res.json({
      success: true,
      data: { logs, count: logs.length },
    });
  } catch (error) {
    logger.error('Get symptom logs error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to get symptom logs',
    });
  }
});

/**
 * GET /api/symptoms/logs/:symptomTypeId/chart
 * 
 * Get chart data for a specific symptom
 */
router.get('/logs/:symptomTypeId/chart', async (req: Request, res: Response) => {
  try {
    const { symptomTypeId } = req.params;
    const { userId, days } = req.query;
    
    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'userId is required',
      });
    }
    
    const symptomType = await getSymptomTypeById(symptomTypeId);
    if (!symptomType) {
      return res.status(404).json({
        success: false,
        error: 'Symptom type not found',
      });
    }
    
    const chartData = await getChartData(
      userId as string,
      symptomTypeId,
      days ? parseInt(days as string) : 30
    );
    
    const insight = await getSymptomInsight(userId as string, symptomTypeId);
    
    res.json({
      success: true,
      data: {
        symptomType,
        chartData,
        insight,
      },
    });
  } catch (error) {
    logger.error('Get chart data error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to get chart data',
    });
  }
});

/**
 * DELETE /api/symptoms/logs/:id
 * 
 * Delete a symptom log entry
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
    
    const deleted = await deleteSymptomLog(id, userId);
    
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Log entry not found',
      });
    }
    
    res.json({
      success: true,
      message: 'Log entry deleted',
    });
  } catch (error) {
    logger.error('Delete symptom log error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to delete log entry',
    });
  }
});

export default router;
