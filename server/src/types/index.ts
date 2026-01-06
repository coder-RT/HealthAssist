/**
 * HealthAssist Type Definitions
 */

// ============================================
// Intent Classification
// ============================================

export type Intent = 
  | 'FACT_LOOKUP'
  | 'EXPLANATION'
  | 'REMINDER'
  | 'SYMPTOM_LOG'
  | 'SAFETY'
  | 'OUT_OF_SCOPE'
  | 'GREETING'
  | 'UNKNOWN';

export interface IntentClassification {
  intent: Intent;
  confidence: number;
  entities?: {
    medicineName?: string;
    time?: string;
    frequency?: string;
    symptomType?: string;
    symptomValue?: number;
    symptomValue2?: number;
  };
}

// ============================================
// LLM I/O Schemas
// ============================================

export interface LLMInputPayload {
  userId: string;
  message: string;
  intent: Intent;
  medicineMetadata?: MedicineMetadata;
  ragContext?: RagChunk[];
  conversationHistory?: ConversationMessage[];
}

export interface LLMOutputSchema {
  responseText: string;
  disclaimerIncluded: boolean;
  followUpSuggested: boolean;
  suggestedActions?: string[];
}

export interface MedicineMetadata {
  id: string;
  name: string;
  category?: string;
  marketer?: string;
  saltComposition?: string;
  storage?: string;
  prescriptionRequired?: boolean;
  price?: number;
  imageUrl?: string;
}

export interface RagChunk {
  source: string;
  text: string;
  score?: number;
}

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

// ============================================
// WhatsApp
// ============================================

export interface WhatsAppIncomingMessage {
  messageSid: string;
  from: string;        // whatsapp:+91XXXXXXXXXX
  to: string;
  body: string;
  numMedia?: number;
  profileName?: string;
}

export interface WhatsAppOutgoingMessage {
  to: string;
  body: string;
  mediaUrl?: string;
}

// ============================================
// Medicine (from MedIntel - READ ONLY)
// ============================================

export interface MedIntelMedicine {
  id: string;
  name: string;
  marketer?: string | null;
  saltComposition?: string | null;
  storage?: string | null;
  prescriptionRequired: boolean;
  discontinued: boolean;
  price?: number | null;
  mrp?: number | null;
  imageUrl?: string | null;
  introduction?: string | null;
  uses?: string | null;
  benefits?: string | null;
  sideEffects?: string | null;
  howToUse?: string | null;
  howItWorks?: string | null;
  safetyAdvice?: any;
  faqs?: any;
  patientConcerns?: any;
}

// ============================================
// Reminder
// ============================================

export interface ReminderCreate {
  userId: string;
  medicineName: string;
  medicineId?: string;
  reminderTime: string;  // HH:MM
  frequency: 'ONCE' | 'DAILY' | 'WEEKLY' | 'CUSTOM';
  daysOfWeek?: number[];
}

export interface ReminderUpdate {
  reminderTime?: string;
  frequency?: 'ONCE' | 'DAILY' | 'WEEKLY' | 'CUSTOM';
  status?: 'ACTIVE' | 'PAUSED' | 'CANCELLED';
}

// ============================================
// API Responses
// ============================================

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// ============================================
// Constants
// ============================================

export const MEDICAL_DISCLAIMER = 
  "This information is for educational purposes only and is not a substitute for professional medical advice. Please consult a qualified healthcare provider for personalized guidance.";

export const SAFETY_REFUSAL = 
  "I can't help with dosage or treatment decisions. A doctor or pharmacist can give you accurate guidance based on your condition.";

export const OUT_OF_SCOPE_RESPONSE = 
  "I'm not able to provide medical diagnosis, prescriptions, or dosage recommendations. Please consult a qualified healthcare professional.";

// Fields that are safe for RAG
export const RAG_SAFE_FIELDS = [
  'introduction',
  'howItWorks',
  'uses',
  'benefits',
  'faqs',
  'patientConcerns',
] as const;

// Fields that should NEVER be used in RAG
export const RAG_FORBIDDEN_FIELDS = [
  'sideEffects',     // Could be misinterpreted
  'drugInteractions', // Clinical decision
  'safetyAdvice',    // Use structured display only
] as const;
