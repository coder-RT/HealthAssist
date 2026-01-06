/**
 * Unified Reports API
 * 
 * Combines symptoms and lifestyle data for comprehensive health reports.
 * 
 * @module routes/reports
 */

import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

const router = Router();
const prisma = new PrismaClient();

// Helper to format date as YYYY-MM-DD in local timezone
function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * GET /api/reports/daily
 * 
 * Get combined daily report with symptoms and food logs
 */
router.get('/daily', async (req: Request, res: Response) => {
  try {
    const { userId, date } = req.query;
    
    if (!userId) {
      return res.status(400).json({ success: false, error: 'userId is required' });
    }
    
    const targetDate = date ? new Date(date as string) : new Date();
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);
    
    // Fetch symptoms
    const symptoms = await prisma.symptomLog.findMany({
      where: {
        userId: userId as string,
        recordedAt: { gte: startOfDay, lte: endOfDay },
      },
      include: { symptomType: true },
      orderBy: { recordedAt: 'asc' },
    });
    
    // Fetch food logs
    const foodLogs = await prisma.foodLog.findMany({
      where: {
        userId: userId as string,
        recordedAt: { gte: startOfDay, lte: endOfDay },
      },
      orderBy: { recordedAt: 'asc' },
    });
    
    // Create unified timeline
    const timeline = [
      ...symptoms.map(s => ({
        type: 'symptom' as const,
        id: s.id,
        time: s.recordedAt,
        data: {
          name: s.symptomType.displayName,
          category: s.symptomType.category,
          value: s.value,
          value2: s.value2,
          unit: s.symptomType.unit,
          note: s.note,
        },
      })),
      ...foodLogs.map(f => ({
        type: 'food' as const,
        id: f.id,
        time: f.recordedAt,
        data: {
          mealType: f.mealType,
          foodItems: f.foodItems,
          categories: f.foodCategory,
          portionSize: f.portionSize,
          calories: f.calories,
          isHealthy: f.isHealthy,
          note: f.note,
        },
      })),
    ].sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
    
    // Calculate summaries
    const symptomSummary = {
      totalLogs: symptoms.length,
      byCategory: symptoms.reduce((acc, s) => {
        acc[s.symptomType.category] = (acc[s.symptomType.category] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
      vitals: symptoms
        .filter(s => s.symptomType.category === 'VITAL')
        .map(s => ({
          name: s.symptomType.displayName,
          value: s.value,
          value2: s.value2,
          unit: s.symptomType.unit,
          time: s.recordedAt,
        })),
    };
    
    const foodSummary = {
      totalMeals: foodLogs.length,
      totalCalories: foodLogs.reduce((sum, f) => sum + (f.calories || 0), 0),
      healthyMeals: foodLogs.filter(f => f.isHealthy === true).length,
      unhealthyMeals: foodLogs.filter(f => f.isHealthy === false).length,
      categories: foodLogs.reduce((acc, f) => {
        f.foodCategory.forEach(cat => {
          acc[cat] = (acc[cat] || 0) + 1;
        });
        return acc;
      }, {} as Record<string, number>),
    };
    
    res.json({
      success: true,
      data: {
        date: formatLocalDate(targetDate),
        timeline,
        symptomSummary,
        foodSummary,
      },
    });
  } catch (error) {
    logger.error('Daily report error', { error: (error as Error).message });
    res.status(500).json({ success: false, error: 'Failed to generate report' });
  }
});

/**
 * GET /api/reports/weekly
 * 
 * Get weekly combined report with trends and correlations
 */
router.get('/weekly', async (req: Request, res: Response) => {
  try {
    const { userId, endDate } = req.query;
    
    if (!userId) {
      return res.status(400).json({ success: false, error: 'userId is required' });
    }
    
    const end = endDate ? new Date(endDate as string) : new Date();
    end.setHours(23, 59, 59, 999);
    
    const start = new Date(end);
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    
    // Fetch all symptoms for the week
    const symptoms = await prisma.symptomLog.findMany({
      where: {
        userId: userId as string,
        recordedAt: { gte: start, lte: end },
      },
      include: { symptomType: true },
      orderBy: { recordedAt: 'asc' },
    });
    
    // Fetch all food logs for the week
    const foodLogs = await prisma.foodLog.findMany({
      where: {
        userId: userId as string,
        recordedAt: { gte: start, lte: end },
      },
      orderBy: { recordedAt: 'asc' },
    });
    
    // Generate daily summaries
    const dailySummaries = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(start);
      day.setDate(day.getDate() + i);
      const dayStr = formatLocalDate(day);
      
      // Create day boundaries for comparison
      const dayStart = new Date(day);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(day);
      dayEnd.setHours(23, 59, 59, 999);
      
      const daySymptoms = symptoms.filter(s => 
        s.recordedAt >= dayStart && s.recordedAt <= dayEnd
      );
      const dayFood = foodLogs.filter(f => 
        f.recordedAt >= dayStart && f.recordedAt <= dayEnd
      );
      
      // Get BP readings for the day
      const bpReadings = daySymptoms
        .filter(s => s.symptomType.name === 'blood_pressure')
        .map(s => ({ systolic: s.value, diastolic: s.value2, time: s.recordedAt }));
      
      // Get other vitals
      const vitals: Record<string, { value: number; time: Date }[]> = {};
      daySymptoms
        .filter(s => s.symptomType.category === 'VITAL')
        .forEach(s => {
          const name = s.symptomType.name;
          if (!vitals[name]) vitals[name] = [];
          vitals[name].push({ value: s.value, time: s.recordedAt });
        });
      
      dailySummaries.push({
        date: dayStr,
        dayName: day.toLocaleDateString('en-IN', { weekday: 'short' }),
        symptoms: {
          total: daySymptoms.length,
          vitals,
          bpReadings,
        },
        food: {
          totalMeals: dayFood.length,
          calories: dayFood.reduce((sum, f) => sum + (f.calories || 0), 0),
          healthyMeals: dayFood.filter(f => f.isHealthy === true).length,
          unhealthyMeals: dayFood.filter(f => f.isHealthy === false).length,
          categories: dayFood.reduce((acc, f) => {
            f.foodCategory.forEach(cat => {
              acc[cat] = (acc[cat] || 0) + 1;
            });
            return acc;
          }, {} as Record<string, number>),
        },
      });
    }
    
    // Calculate correlations/insights
    const insights: string[] = [];
    
    // Check if unhealthy eating correlates with higher BP
    const daysWithUnhealthy = dailySummaries.filter(d => d.food.unhealthyMeals > 0);
    const daysWithHealthy = dailySummaries.filter(d => d.food.healthyMeals > d.food.unhealthyMeals);
    
    const avgBpUnhealthy = daysWithUnhealthy
      .flatMap(d => d.symptoms.bpReadings)
      .reduce((acc, bp) => ({ sum: acc.sum + bp.systolic, count: acc.count + 1 }), { sum: 0, count: 0 });
    
    const avgBpHealthy = daysWithHealthy
      .flatMap(d => d.symptoms.bpReadings)
      .reduce((acc, bp) => ({ sum: acc.sum + bp.systolic, count: acc.count + 1 }), { sum: 0, count: 0 });
    
    if (avgBpUnhealthy.count > 0 && avgBpHealthy.count > 0) {
      const unhealthyAvg = avgBpUnhealthy.sum / avgBpUnhealthy.count;
      const healthyAvg = avgBpHealthy.sum / avgBpHealthy.count;
      if (unhealthyAvg > healthyAvg + 5) {
        insights.push(`📊 Your BP tends to be ${Math.round(unhealthyAvg - healthyAvg)} mmHg higher on days with unhealthy meals.`);
      } else if (healthyAvg > unhealthyAvg + 5) {
        insights.push(`✅ Great! Your BP is lower on days with healthy eating habits.`);
      }
    }
    
    // Check meal frequency
    const avgMeals = dailySummaries.reduce((sum, d) => sum + d.food.totalMeals, 0) / 7;
    if (avgMeals < 2) {
      insights.push('⚠️ You\'re averaging less than 2 meals/day. Consider eating more regularly.');
    } else if (avgMeals >= 3 && avgMeals <= 4) {
      insights.push('✅ Good meal frequency! 3-4 meals per day is ideal.');
    }
    
    // Check for patterns
    const totalHealthy = dailySummaries.reduce((sum, d) => sum + d.food.healthyMeals, 0);
    const totalUnhealthy = dailySummaries.reduce((sum, d) => sum + d.food.unhealthyMeals, 0);
    if (totalHealthy > totalUnhealthy * 2) {
      insights.push('🌟 Excellent! Your diet is predominantly healthy this week.');
    } else if (totalUnhealthy > totalHealthy) {
      insights.push('🍔 Consider reducing fast food and fried items for better health.');
    }
    
    // Weekly totals
    const weeklyTotals = {
      symptoms: {
        total: symptoms.length,
        vitalLogs: symptoms.filter(s => s.symptomType.category === 'VITAL').length,
      },
      food: {
        totalMeals: foodLogs.length,
        totalCalories: foodLogs.reduce((sum, f) => sum + (f.calories || 0), 0),
        healthyMeals: foodLogs.filter(f => f.isHealthy === true).length,
        unhealthyMeals: foodLogs.filter(f => f.isHealthy === false).length,
        avgMealsPerDay: (foodLogs.length / 7).toFixed(1),
      },
    };
    
    res.json({
      success: true,
      data: {
        startDate: formatLocalDate(start),
        endDate: formatLocalDate(end),
        dailySummaries,
        weeklyTotals,
        insights,
      },
    });
  } catch (error) {
    logger.error('Weekly report error', { error: (error as Error).message });
    res.status(500).json({ success: false, error: 'Failed to generate report' });
  }
});

/**
 * GET /api/reports/timeline
 * 
 * Get a unified timeline of all health events
 */
router.get('/timeline', async (req: Request, res: Response) => {
  try {
    const { userId, days = '7' } = req.query;
    
    if (!userId) {
      return res.status(400).json({ success: false, error: 'userId is required' });
    }
    
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - parseInt(days as string));
    start.setHours(0, 0, 0, 0);
    
    const symptoms = await prisma.symptomLog.findMany({
      where: {
        userId: userId as string,
        recordedAt: { gte: start, lte: end },
      },
      include: { symptomType: true },
      orderBy: { recordedAt: 'desc' },
    });
    
    const foodLogs = await prisma.foodLog.findMany({
      where: {
        userId: userId as string,
        recordedAt: { gte: start, lte: end },
      },
      orderBy: { recordedAt: 'desc' },
    });
    
    const timeline = [
      ...symptoms.map(s => ({
        type: 'symptom' as const,
        id: s.id,
        time: s.recordedAt,
        data: {
          name: s.symptomType.displayName,
          category: s.symptomType.category,
          value: s.value,
          value2: s.value2,
          unit: s.symptomType.unit,
          note: s.note,
        },
      })),
      ...foodLogs.map(f => ({
        type: 'food' as const,
        id: f.id,
        time: f.recordedAt,
        data: {
          mealType: f.mealType,
          foodItems: f.foodItems,
          categories: f.foodCategory,
          portionSize: f.portionSize,
          calories: f.calories,
          isHealthy: f.isHealthy,
          note: f.note,
        },
      })),
    ].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
    
    res.json({
      success: true,
      data: { timeline, count: timeline.length },
    });
  } catch (error) {
    logger.error('Timeline error', { error: (error as Error).message });
    res.status(500).json({ success: false, error: 'Failed to get timeline' });
  }
});

export default router;
