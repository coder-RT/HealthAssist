/**
 * MedIntel Read-Only Access Layer
 * 
 * This module provides READ-ONLY access to the MedIntel database.
 * 
 * HARD CONSTRAINTS:
 * - No write operations allowed
 * - No schema modifications
 * - Only SELECT queries via raw SQL
 * - Connection is separate from HealthAssist DB
 * 
 * @module medintel-client
 */

import { PrismaClient } from '@prisma/client';
import { MedIntelMedicine, MedicineMetadata, RagChunk, RAG_SAFE_FIELDS } from '../../types';

// ============================================
// Read-Only Prisma Client for MedIntel
// ============================================

const medintelDb = new PrismaClient({
  datasources: {
    db: {
      url: process.env.MEDINTEL_DATABASE_URL,
    },
  },
  log: process.env.NODE_ENV === 'development' ? ['query'] : [],
});

// ============================================
// Medicine Lookup (Structured Data)
// ============================================

/**
 * Search medicines by name (fuzzy match)
 * Used for FACT_LOOKUP intent
 */
export async function searchMedicinesByName(
  query: string,
  limit: number = 10
): Promise<MedicineMetadata[]> {
  const results = await medintelDb.$queryRaw<MedIntelMedicine[]>`
    SELECT 
      id,
      name,
      marketer,
      "saltComposition",
      storage,
      "prescriptionRequired",
      discontinued,
      price,
      mrp,
      "imageUrl"
    FROM "Medicine"
    WHERE 
      "detailScraped" = true
      AND name ILIKE ${`%${query}%`}
    ORDER BY 
      CASE 
        WHEN name ILIKE ${query} THEN 1
        WHEN name ILIKE ${`${query}%`} THEN 2
        ELSE 3
      END,
      CASE WHEN marketer IS NOT NULL AND marketer != '' THEN 0 ELSE 1 END,
      CASE WHEN price IS NOT NULL THEN 0 ELSE 1 END,
      name ASC
    LIMIT ${limit}
  `;

  return results.map(m => ({
    id: m.id,
    name: m.name,
    category: extractCategory(m.saltComposition),
    marketer: m.marketer || undefined,
    saltComposition: m.saltComposition || undefined,
    storage: m.storage || undefined,
    prescriptionRequired: m.prescriptionRequired,
    price: m.price || undefined,
    imageUrl: m.imageUrl || undefined,
  }));
}

/**
 * Get medicine by exact ID
 */
export async function getMedicineById(id: string): Promise<MedIntelMedicine | null> {
  const results = await medintelDb.$queryRaw<MedIntelMedicine[]>`
    SELECT 
      id,
      name,
      marketer,
      "saltComposition",
      storage,
      "prescriptionRequired",
      discontinued,
      price,
      mrp,
      "imageUrl",
      introduction,
      uses,
      benefits,
      "sideEffects",
      "howToUse",
      "howItWorks",
      "safetyAdvice",
      faqs,
      "patientConcerns"
    FROM "Medicine"
    WHERE id = ${id}
    LIMIT 1
  `;

  return results[0] || null;
}

/**
 * Get medicine by name (exact or closest match)
 */
export async function getMedicineByName(name: string): Promise<MedIntelMedicine | null> {
  const results = await medintelDb.$queryRaw<MedIntelMedicine[]>`
    SELECT 
      id,
      name,
      marketer,
      "saltComposition",
      storage,
      "prescriptionRequired",
      discontinued,
      price,
      mrp,
      "imageUrl",
      introduction,
      uses,
      benefits,
      "sideEffects",
      "howToUse",
      "howItWorks",
      "safetyAdvice",
      faqs,
      "patientConcerns"
    FROM "Medicine"
    WHERE 
      "detailScraped" = true
      AND (
        name ILIKE ${name}
        OR name ILIKE ${`${name}%`}
      )
    ORDER BY 
      CASE WHEN name ILIKE ${name} THEN 1 ELSE 2 END,
      LENGTH(name) ASC
    LIMIT 1
  `;

  return results[0] || null;
}

// ============================================
// RAG Context Retrieval (Safe Fields Only)
// ============================================

/**
 * Get RAG-safe content for a medicine
 * Only retrieves fields that are safe for LLM processing
 */
export async function getRagContext(
  medicineId: string
): Promise<RagChunk[]> {
  const medicine = await getMedicineById(medicineId);
  
  if (!medicine) {
    return [];
  }

  const chunks: RagChunk[] = [];

  // Introduction
  if (medicine.introduction) {
    chunks.push({
      source: 'medintel:introduction',
      text: cleanText(medicine.introduction),
      score: 1.0,
    });
  }

  // How it works
  if (medicine.howItWorks) {
    chunks.push({
      source: 'medintel:howItWorks',
      text: cleanText(medicine.howItWorks),
      score: 0.9,
    });
  }

  // Uses
  if (medicine.uses) {
    chunks.push({
      source: 'medintel:uses',
      text: cleanText(medicine.uses),
      score: 0.9,
    });
  }

  // Benefits
  if (medicine.benefits) {
    chunks.push({
      source: 'medintel:benefits',
      text: cleanText(medicine.benefits),
      score: 0.8,
    });
  }

  // FAQs (parsed)
  if (medicine.faqs && Array.isArray(medicine.faqs)) {
    const faqText = medicine.faqs
      .slice(0, 5) // Limit to 5 FAQs
      .map((faq: any) => `Q: ${faq.question}\nA: ${faq.answer}`)
      .join('\n\n');
    
    if (faqText) {
      chunks.push({
        source: 'medintel:faqs',
        text: faqText,
        score: 0.7,
      });
    }
  }

  // Patient Concerns (parsed)
  if (medicine.patientConcerns && Array.isArray(medicine.patientConcerns)) {
    const concernsText = medicine.patientConcerns
      .slice(0, 3) // Limit to 3 concerns
      .map((c: any) => `${c.concern}: ${c.response}`)
      .join('\n\n');
    
    if (concernsText) {
      chunks.push({
        source: 'medintel:patientConcerns',
        text: concernsText,
        score: 0.7,
      });
    }
  }

  return chunks;
}

/**
 * Get safety information (structured, not for RAG)
 * This is displayed directly, not processed by LLM
 */
export async function getSafetyInfo(medicineId: string): Promise<{
  prescriptionRequired: boolean;
  storage?: string;
  safetyAdvice?: any;
  sideEffects?: string;
} | null> {
  const medicine = await getMedicineById(medicineId);
  
  if (!medicine) {
    return null;
  }

  return {
    prescriptionRequired: medicine.prescriptionRequired,
    storage: medicine.storage || undefined,
    safetyAdvice: medicine.safetyAdvice,
    sideEffects: medicine.sideEffects || undefined,
  };
}

// ============================================
// Utility Functions
// ============================================

function extractCategory(saltComposition: string | null | undefined): string | undefined {
  if (!saltComposition) return undefined;
  // Simple extraction - first salt is usually the main category
  const firstSalt = saltComposition.split('+')[0]?.trim();
  return firstSalt || undefined;
}

function cleanText(text: string): string {
  return text
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/\s+/g, ' ')     // Normalize whitespace
    .trim();
}

// ============================================
// Connection Management
// ============================================

export async function disconnectMedIntel(): Promise<void> {
  await medintelDb.$disconnect();
}

// Health check
export async function checkMedIntelConnection(): Promise<boolean> {
  try {
    await medintelDb.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
