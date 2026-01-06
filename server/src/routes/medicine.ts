/**
 * Medicine API Routes
 * 
 * Read-only access to medicine information from MedIntel.
 * 
 * @module routes/medicine
 */

import { Router, Request, Response } from 'express';
import { 
  searchMedicinesByName, 
  getMedicineById, 
  getMedicineByName,
  getRagContext,
  getSafetyInfo,
} from '../services/medicine/medintel-client';
import { ApiResponse, MEDICAL_DISCLAIMER } from '../types';
import { logger } from '../utils/logger';

const router = Router();

/**
 * GET /api/medicines/search?q=
 * 
 * Search medicines by name
 */
router.get('/search', async (req: Request, res: Response) => {
  try {
    const query = req.query.q as string;
    const limit = parseInt(req.query.limit as string) || 10;

    if (!query || query.length < 2) {
      return res.status(400).json({
        success: false,
        error: 'Search query must be at least 2 characters',
      } as ApiResponse);
    }

    const medicines = await searchMedicinesByName(query, limit);

    res.json({
      success: true,
      data: {
        medicines,
        disclaimer: MEDICAL_DISCLAIMER,
      },
    } as ApiResponse);
  } catch (error) {
    logger.error('Medicine search error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to search medicines',
    } as ApiResponse);
  }
});

/**
 * GET /api/medicines/:id
 * 
 * Get medicine by ID
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const medicine = await getMedicineById(id);

    if (!medicine) {
      return res.status(404).json({
        success: false,
        error: 'Medicine not found',
      } as ApiResponse);
    }

    res.json({
      success: true,
      data: {
        medicine,
        disclaimer: MEDICAL_DISCLAIMER,
      },
    } as ApiResponse);
  } catch (error) {
    logger.error('Get medicine error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to get medicine',
    } as ApiResponse);
  }
});

/**
 * GET /api/medicines/name/:name
 * 
 * Get medicine by name
 */
router.get('/name/:name', async (req: Request, res: Response) => {
  try {
    const { name } = req.params;
    const medicine = await getMedicineByName(name);

    if (!medicine) {
      return res.status(404).json({
        success: false,
        error: 'Medicine not found',
      } as ApiResponse);
    }

    res.json({
      success: true,
      data: {
        medicine,
        disclaimer: MEDICAL_DISCLAIMER,
      },
    } as ApiResponse);
  } catch (error) {
    logger.error('Get medicine by name error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to get medicine',
    } as ApiResponse);
  }
});

/**
 * GET /api/medicines/:id/safety
 * 
 * Get medicine safety information (structured, no RAG)
 */
router.get('/:id/safety', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const safety = await getSafetyInfo(id);

    if (!safety) {
      return res.status(404).json({
        success: false,
        error: 'Medicine not found',
      } as ApiResponse);
    }

    res.json({
      success: true,
      data: {
        safety,
        disclaimer: MEDICAL_DISCLAIMER,
        warning: 'For detailed safety advice, please consult a healthcare professional.',
      },
    } as ApiResponse);
  } catch (error) {
    logger.error('Get safety info error', { error: (error as Error).message });
    res.status(500).json({
      success: false,
      error: 'Failed to get safety information',
    } as ApiResponse);
  }
});

export default router;
