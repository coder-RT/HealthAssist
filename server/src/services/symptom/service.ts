/**
 * Symptom Tracking Service
 * 
 * Handles CRUD operations for symptom types and logs.
 * 
 * @module symptom/service
 */

import { PrismaClient, SymptomCategory, SymptomType, SymptomLog } from '@prisma/client';

const prisma = new PrismaClient();

// ============================================
// Types
// ============================================

export interface CreateSymptomTypeInput {
  name: string;
  displayName: string;
  category: SymptomCategory;
  unit?: string | null;
  minValue?: number | null;
  maxValue?: number | null;
  userId: string;
}

export interface LogSymptomInput {
  userId: string;
  symptomTypeId: string;
  value: number;
  value2?: number | null;
  note?: string | null;
  recordedAt?: Date;
}

export interface SymptomLogFilters {
  userId: string;
  symptomTypeId?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
}

export interface ChartDataPoint {
  date: string;
  value: number;
  value2?: number | null;
  note?: string | null;
}

// ============================================
// Symptom Type Operations
// ============================================

/**
 * Get all symptom types available to a user (built-in + user's custom)
 */
export async function getSymptomTypes(userId?: string): Promise<SymptomType[]> {
  const where = userId
    ? {
        OR: [
          { isBuiltIn: true },
          { userId: userId },
        ],
      }
    : { isBuiltIn: true };

  return prisma.symptomType.findMany({
    where,
    orderBy: [
      { category: 'asc' },
      { displayName: 'asc' },
    ],
  });
}

/**
 * Get a symptom type by ID
 */
export async function getSymptomTypeById(id: string): Promise<SymptomType | null> {
  return prisma.symptomType.findUnique({
    where: { id },
  });
}

/**
 * Get a symptom type by name (for parsing user input)
 */
export async function getSymptomTypeByName(
  name: string,
  userId?: string
): Promise<SymptomType | null> {
  const normalizedName = name.toLowerCase().replace(/\s+/g, '_');
  
  // First try exact match
  const exact = await prisma.symptomType.findFirst({
    where: {
      name: normalizedName,
      OR: [
        { isBuiltIn: true },
        { userId: userId || undefined },
      ],
    },
  });
  
  if (exact) return exact;
  
  // Try fuzzy match on display name
  return prisma.symptomType.findFirst({
    where: {
      displayName: { contains: name, mode: 'insensitive' },
      OR: [
        { isBuiltIn: true },
        { userId: userId || undefined },
      ],
    },
  });
}

/**
 * Create a custom symptom type for a user
 */
export async function createCustomSymptomType(
  input: CreateSymptomTypeInput
): Promise<SymptomType> {
  const normalizedName = input.name.toLowerCase().replace(/\s+/g, '_');
  
  return prisma.symptomType.create({
    data: {
      name: normalizedName,
      displayName: input.displayName,
      category: input.category,
      unit: input.unit,
      minValue: input.minValue,
      maxValue: input.maxValue,
      isBuiltIn: false,
      userId: input.userId,
    },
  });
}

/**
 * Delete a custom symptom type (only if user owns it)
 */
export async function deleteCustomSymptomType(
  id: string,
  userId: string
): Promise<boolean> {
  const symptomType = await prisma.symptomType.findFirst({
    where: {
      id,
      userId,
      isBuiltIn: false,
    },
  });
  
  if (!symptomType) {
    return false;
  }
  
  // Delete associated logs first
  await prisma.symptomLog.deleteMany({
    where: { symptomTypeId: id },
  });
  
  await prisma.symptomType.delete({
    where: { id },
  });
  
  return true;
}

// ============================================
// Symptom Log Operations
// ============================================

/**
 * Log a symptom entry
 */
export async function logSymptom(input: LogSymptomInput): Promise<SymptomLog> {
  // Validate the symptom type exists and user has access
  const symptomType = await prisma.symptomType.findFirst({
    where: {
      id: input.symptomTypeId,
      OR: [
        { isBuiltIn: true },
        { userId: input.userId },
      ],
    },
  });
  
  if (!symptomType) {
    throw new Error('Symptom type not found or not accessible');
  }
  
  // Validate value range if defined
  if (symptomType.minValue !== null && input.value < symptomType.minValue) {
    throw new Error(`Value must be at least ${symptomType.minValue}`);
  }
  if (symptomType.maxValue !== null && input.value > symptomType.maxValue) {
    throw new Error(`Value must be at most ${symptomType.maxValue}`);
  }
  
  return prisma.symptomLog.create({
    data: {
      userId: input.userId,
      symptomTypeId: input.symptomTypeId,
      value: input.value,
      value2: input.value2,
      note: input.note,
      recordedAt: input.recordedAt || new Date(),
    },
    include: {
      symptomType: true,
    },
  });
}

/**
 * Get symptom logs for a user with filters
 */
export async function getSymptomLogs(
  filters: SymptomLogFilters
): Promise<(SymptomLog & { symptomType: SymptomType })[]> {
  const where: any = {
    userId: filters.userId,
  };
  
  if (filters.symptomTypeId) {
    where.symptomTypeId = filters.symptomTypeId;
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
  
  return prisma.symptomLog.findMany({
    where,
    include: {
      symptomType: true,
    },
    orderBy: { recordedAt: 'desc' },
    take: filters.limit || 100,
  });
}

/**
 * Get chart data for a specific symptom type
 */
export async function getChartData(
  userId: string,
  symptomTypeId: string,
  days: number = 30
): Promise<ChartDataPoint[]> {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  
  const logs = await prisma.symptomLog.findMany({
    where: {
      userId,
      symptomTypeId,
      recordedAt: { gte: startDate },
    },
    orderBy: { recordedAt: 'asc' },
  });
  
  return logs.map((log) => ({
    date: log.recordedAt.toISOString(),
    value: log.value,
    value2: log.value2,
    note: log.note,
  }));
}

/**
 * Delete a symptom log entry
 */
export async function deleteSymptomLog(
  id: string,
  userId: string
): Promise<boolean> {
  const log = await prisma.symptomLog.findFirst({
    where: { id, userId },
  });
  
  if (!log) {
    return false;
  }
  
  await prisma.symptomLog.delete({
    where: { id },
  });
  
  return true;
}

/**
 * Get insights for a symptom (e.g., trends, alerts)
 */
export async function getSymptomInsight(
  userId: string,
  symptomTypeId: string
): Promise<{ message: string; severity: 'info' | 'warning' | 'alert' } | null> {
  const symptomType = await getSymptomTypeById(symptomTypeId);
  if (!symptomType) return null;
  
  // Get last 7 days of logs
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  
  const recentLogs = await prisma.symptomLog.findMany({
    where: {
      userId,
      symptomTypeId,
      recordedAt: { gte: weekAgo },
    },
    orderBy: { recordedAt: 'desc' },
  });
  
  if (recentLogs.length === 0) return null;
  
  // Temperature-specific insights
  if (symptomType.name === 'temperature') {
    const highTemps = recentLogs.filter((l) => l.value >= 100.4);
    if (highTemps.length >= 3) {
      return {
        message: `You've had a fever (100.4°F+) ${highTemps.length} times in the past week. Consider consulting a doctor if symptoms persist.`,
        severity: 'warning',
      };
    }
    if (recentLogs[0]?.value >= 103) {
      return {
        message: 'High fever detected (103°F+). Please seek medical attention if accompanied by other severe symptoms.',
        severity: 'alert',
      };
    }
  }
  
  // Oxygen level insights
  if (symptomType.name === 'oxygen_level') {
    if (recentLogs[0]?.value < 92) {
      return {
        message: 'Low oxygen level detected (<92%). Please seek immediate medical attention.',
        severity: 'alert',
      };
    }
    if (recentLogs[0]?.value < 95) {
      return {
        message: 'Oxygen level is below normal (<95%). Monitor closely and consult a doctor if it persists.',
        severity: 'warning',
      };
    }
  }
  
  // General severity-based insights
  if (!symptomType.unit) {
    const avgSeverity = recentLogs.reduce((sum, l) => sum + l.value, 0) / recentLogs.length;
    if (avgSeverity >= 7) {
      return {
        message: `Your average ${symptomType.displayName.toLowerCase()} severity has been ${avgSeverity.toFixed(1)}/10 this week. Consider consulting a healthcare provider.`,
        severity: 'warning',
      };
    }
  }
  
  return null;
}
