/**
 * Food & Lifestyle Tracking Service
 * 
 * Handles CRUD operations for food/meal logging.
 * 
 * @module food/service
 */

import { PrismaClient, MealType, FoodCategory, PortionSize, FoodLog } from '@prisma/client';

const prisma = new PrismaClient();

// ============================================
// Types
// ============================================

export interface LogFoodInput {
  userId: string;
  mealType: MealType;
  foodItems: string[];
  foodCategory: FoodCategory[];
  portionSize?: PortionSize;
  calories?: number | null;
  waterIntake?: number | null;
  isHealthy?: boolean | null;
  note?: string | null;
  recordedAt?: Date;
}

export interface FoodLogFilters {
  userId: string;
  mealType?: MealType;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
}

export interface DailySummary {
  date: string;
  totalMeals: number;
  totalCalories: number;
  waterIntake: number;
  mealBreakdown: Record<MealType, number>;
  categoryBreakdown: Record<string, number>;
  healthyMeals: number;
  unhealthyMeals: number;
}

// ============================================
// Food Log Operations
// ============================================

/**
 * Log a food/meal entry
 */
export async function logFood(input: LogFoodInput): Promise<FoodLog> {
  return prisma.foodLog.create({
    data: {
      userId: input.userId,
      mealType: input.mealType,
      foodItems: input.foodItems,
      foodCategory: input.foodCategory,
      portionSize: input.portionSize || 'MEDIUM',
      calories: input.calories,
      waterIntake: input.waterIntake,
      isHealthy: input.isHealthy,
      note: input.note,
      recordedAt: input.recordedAt || new Date(),
    },
  });
}

/**
 * Get food logs for a user with filters
 */
export async function getFoodLogs(filters: FoodLogFilters): Promise<FoodLog[]> {
  const where: any = {
    userId: filters.userId,
  };
  
  if (filters.mealType) {
    where.mealType = filters.mealType;
  }
  
  if (filters.startDate || filters.endDate) {
    where.recordedAt = {};
    if (filters.startDate) {
      where.recordedAt.gte = filters.startDate;
    }
    if (filters.endDate) {
      where.recordedAt.lte = filters.endDate;
    }
  }
  
  return prisma.foodLog.findMany({
    where,
    orderBy: { recordedAt: 'desc' },
    take: filters.limit || 100,
  });
}

/**
 * Get a single food log by ID
 */
export async function getFoodLogById(id: string): Promise<FoodLog | null> {
  return prisma.foodLog.findUnique({
    where: { id },
  });
}

/**
 * Update a food log
 */
export async function updateFoodLog(
  id: string,
  userId: string,
  data: Partial<LogFoodInput>
): Promise<FoodLog | null> {
  const existing = await prisma.foodLog.findFirst({
    where: { id, userId },
  });
  
  if (!existing) return null;
  
  return prisma.foodLog.update({
    where: { id },
    data: {
      mealType: data.mealType,
      foodItems: data.foodItems,
      foodCategory: data.foodCategory,
      portionSize: data.portionSize,
      calories: data.calories,
      waterIntake: data.waterIntake,
      isHealthy: data.isHealthy,
      note: data.note,
    },
  });
}

/**
 * Delete a food log
 */
export async function deleteFoodLog(id: string, userId: string): Promise<boolean> {
  const existing = await prisma.foodLog.findFirst({
    where: { id, userId },
  });
  
  if (!existing) return false;
  
  await prisma.foodLog.delete({
    where: { id },
  });
  
  return true;
}

/**
 * Get daily summary for a specific date
 */
export async function getDailySummary(userId: string, date: Date): Promise<DailySummary> {
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);
  
  const logs = await prisma.foodLog.findMany({
    where: {
      userId,
      recordedAt: {
        gte: startOfDay,
        lte: endOfDay,
      },
    },
  });
  
  const mealBreakdown: Record<MealType, number> = {
    BREAKFAST: 0,
    LUNCH: 0,
    DINNER: 0,
    SNACK: 0,
    BEVERAGE: 0,
  };
  
  const categoryBreakdown: Record<string, number> = {};
  let totalCalories = 0;
  let waterIntake = 0;
  let healthyMeals = 0;
  let unhealthyMeals = 0;
  
  for (const log of logs) {
    mealBreakdown[log.mealType]++;
    
    if (log.calories) totalCalories += log.calories;
    if (log.waterIntake) waterIntake += log.waterIntake;
    
    if (log.isHealthy === true) healthyMeals++;
    if (log.isHealthy === false) unhealthyMeals++;
    
    for (const cat of log.foodCategory) {
      categoryBreakdown[cat] = (categoryBreakdown[cat] || 0) + 1;
    }
  }
  
  return {
    date: date.toISOString().split('T')[0],
    totalMeals: logs.length,
    totalCalories,
    waterIntake,
    mealBreakdown,
    categoryBreakdown,
    healthyMeals,
    unhealthyMeals,
  };
}

/**
 * Get weekly summary
 */
export async function getWeeklySummary(userId: string, endDate: Date = new Date()): Promise<DailySummary[]> {
  const summaries: DailySummary[] = [];
  
  for (let i = 6; i >= 0; i--) {
    const date = new Date(endDate);
    date.setDate(date.getDate() - i);
    summaries.push(await getDailySummary(userId, date));
  }
  
  return summaries;
}

/**
 * Get available meal types and food categories
 */
export function getEnums() {
  return {
    mealTypes: Object.keys(MealType),
    foodCategories: Object.keys(FoodCategory),
    portionSizes: Object.keys(PortionSize),
  };
}
