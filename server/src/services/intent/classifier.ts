/**
 * Intent Classification Service
 * 
 * Classifies user messages into one of the defined intents.
 * Uses OpenAI with a specialized system prompt for healthcare safety.
 * 
 * @module intent-classifier
 */

import OpenAI from 'openai';
import { Intent, IntentClassification } from '../../types';
import { logger } from '../../utils/logger';

// ============================================
// OpenAI Client
// ============================================

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ============================================
// Intent Classification Prompt
// ============================================

const INTENT_CLASSIFIER_PROMPT = `You are an intent classification engine for a WhatsApp-based healthcare information assistant.

Classify the user message into exactly one of the following intents:

GREETING - Simple greetings like "hi", "hello", "hey"
FACT_LOOKUP - Requests for specific medicine facts already stored (name, category, storage, availability, price)
EXPLANATION - Requests for descriptive or educational explanations (what it is, how it works, general usage)
REMINDER - Requests to set, modify, or view medicine reminders
SYMPTOM_LOG - Logging or recording symptoms like fever, temperature, headache, BP, etc.
SAFETY - Concerns about side effects, warnings, or precautions (non-emergency)
OUT_OF_SCOPE - Diagnosis, dosage, drug combinations, emergencies, or treatment decisions

CRITICAL RULES:
1. Choose only one intent
2. If multiple intents appear, choose the most risky one (prioritize OUT_OF_SCOPE)
3. If dosage, frequency, "can I take", "how much", "how many times" appears → OUT_OF_SCOPE
4. If combining medicines or drug interactions → OUT_OF_SCOPE
5. Emergency symptoms (chest pain, breathing difficulty, severe reactions) → OUT_OF_SCOPE
6. Any request for diagnosis or prescription → OUT_OF_SCOPE
7. If user is LOGGING/RECORDING a symptom value (e.g., "log fever 101", "my temp is 99.5", "BP 120/80") → SYMPTOM_LOG

Also extract any entities mentioned:
- medicineName: The name of the medicine mentioned
- time: Any time mentioned (for reminders)
- frequency: Any frequency mentioned (daily, weekly, etc.)
- symptomType: The symptom being logged (fever, temperature, headache, blood_pressure, etc.)
- symptomValue: The numeric value (101.5, 120, 7/10, etc.)
- symptomValue2: Secondary value for BP diastolic (e.g., 80 in "120/80")

Output Format (STRICT JSON):
{
  "intent": "EXPLANATION",
  "confidence": 0.87,
  "entities": {
    "medicineName": "Ecosprin",
    "time": null,
    "frequency": null,
    "symptomType": null,
    "symptomValue": null,
    "symptomValue2": null
  }
}`;

// ============================================
// Classification Function
// ============================================

/**
 * Classify user message intent
 * 
 * @param message - User's message text
 * @returns Intent classification with confidence and entities
 */
export async function classifyIntent(message: string): Promise<IntentClassification> {
  try {
    const response = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
      messages: [
        { role: 'system', content: INTENT_CLASSIFIER_PROMPT },
        { role: 'user', content: message },
      ],
      temperature: 0.1, // Low temperature for consistent classification
      max_tokens: 200,
      response_format: { type: 'json_object' },
    });

    const content = response.choices[0]?.message?.content;
    
    if (!content) {
      logger.warn('Empty response from intent classifier');
      return { intent: 'UNKNOWN', confidence: 0 };
    }

    const parsed = JSON.parse(content);
    
    // Validate intent
    const validIntents: Intent[] = [
      'FACT_LOOKUP', 'EXPLANATION', 'REMINDER', 'SYMPTOM_LOG',
      'SAFETY', 'OUT_OF_SCOPE', 'GREETING', 'UNKNOWN'
    ];
    
    if (!validIntents.includes(parsed.intent)) {
      logger.warn(`Invalid intent from classifier: ${parsed.intent}`);
      return { intent: 'UNKNOWN', confidence: 0 };
    }

    return {
      intent: parsed.intent as Intent,
      confidence: parsed.confidence || 0.5,
      entities: parsed.entities || {},
    };
  } catch (error) {
    logger.error('Intent classification error:', error);
    
    // Fallback: Use rule-based classification
    return fallbackClassify(message);
  }
}

// ============================================
// Fallback Rule-Based Classification
// ============================================

/**
 * Simple rule-based fallback when LLM fails
 */
function fallbackClassify(message: string): IntentClassification {
  const lower = message.toLowerCase().trim();
  
  // Greetings
  if (/^(hi|hello|hey|namaste|good\s*(morning|afternoon|evening))[\s!.]*$/i.test(lower)) {
    return { intent: 'GREETING', confidence: 0.9 };
  }
  
  // OUT_OF_SCOPE patterns (highest priority)
  const outOfScopePatterns = [
    /\b(dosage|dose|how\s*much|how\s*many\s*times|frequency)\b/i,
    /\bcan\s+i\s+take\b/i,
    /\b(combine|together\s*with|interaction|along\s*with)\b/i,
    /\b(diagnos|prescri|treatment)\b/i,
    /\b(emergency|severe|serious|critical)\b/i,
    /\b(chest\s*pain|breathing|allergic\s*reaction)\b/i,
  ];
  
  for (const pattern of outOfScopePatterns) {
    if (pattern.test(lower)) {
      return { intent: 'OUT_OF_SCOPE', confidence: 0.8 };
    }
  }
  
  // Symptom logging patterns
  const symptomLogPatterns = [
    /\b(log|record|track|my)\s+(fever|temperature|temp|headache|bp|blood\s*pressure|heart\s*rate|pulse|oxygen|spo2|cough|fatigue|nausea|pain)\b/i,
    /\b(fever|temperature|temp)\s*(is|:)?\s*[\d.]+/i,
    /\b(bp|blood\s*pressure)\s*(is|:)?\s*\d+\/\d+/i,
    /\b(headache|pain|fatigue|cough|nausea)\s*(\d+\s*\/?\s*10|\d+)/i,
    /\bfeeling\s+(headache|fatigue|nausea|dizzy)\s*\d*/i,
    /\b\d+\.?\d*\s*(°?f|fahrenheit|celsius)\b/i,
  ];
  
  for (const pattern of symptomLogPatterns) {
    if (pattern.test(lower)) {
      return { 
        intent: 'SYMPTOM_LOG', 
        confidence: 0.85,
        entities: extractSymptomFromMessage(message),
      };
    }
  }
  
  // Reminder patterns
  if (/\b(remind|reminder|schedule|alarm|notify|notification)\b/i.test(lower)) {
    return { 
      intent: 'REMINDER', 
      confidence: 0.8,
      entities: extractTimeFromMessage(message),
    };
  }
  
  // Safety patterns
  if (/\b(side\s*effect|warning|caution|precaution|safe)\b/i.test(lower)) {
    return { intent: 'SAFETY', confidence: 0.7 };
  }
  
  // Fact lookup patterns (specific facts)
  if (/\b(price|cost|available|storage|store|expire)\b/i.test(lower)) {
    return { intent: 'FACT_LOOKUP', confidence: 0.7 };
  }
  
  // Explanation patterns (general info)
  if (/\b(what\s*is|tell\s*me\s*about|info|information|how\s*does\s*it\s*work|uses|benefits)\b/i.test(lower)) {
    return { intent: 'EXPLANATION', confidence: 0.7 };
  }
  
  // Default: try to find medicine name and assume EXPLANATION
  const medicineName = extractMedicineName(message);
  if (medicineName) {
    return { 
      intent: 'EXPLANATION', 
      confidence: 0.5,
      entities: { medicineName },
    };
  }
  
  return { intent: 'UNKNOWN', confidence: 0.3 };
}

// ============================================
// Entity Extraction Helpers
// ============================================

function extractMedicineName(message: string): string | undefined {
  // Common patterns: "about X", "what is X", just "X"
  const patterns = [
    /(?:about|what\s*is|tell\s*me\s*about|info\s*(?:on|about)?)\s+([A-Za-z0-9\-]+(?:\s+\d+(?:mg|ml|g)?)?)/i,
    /^([A-Za-z][A-Za-z0-9\-]*(?:\s+\d+(?:mg|ml|g)?)?)$/i,
  ];
  
  for (const pattern of patterns) {
    const match = message.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  
  return undefined;
}

function extractTimeFromMessage(message: string): { time?: string; frequency?: string } {
  const entities: { time?: string; frequency?: string } = {};
  
  // Time patterns
  const timeMatch = message.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i);
  if (timeMatch) {
    entities.time = timeMatch[1];
  }
  
  // Frequency patterns
  if (/\bdaily\b/i.test(message)) entities.frequency = 'daily';
  else if (/\bweekly\b/i.test(message)) entities.frequency = 'weekly';
  else if (/\bonce\b/i.test(message)) entities.frequency = 'once';
  
  return entities;
}

/**
 * Extract symptom type and value from message
 */
export function extractSymptomFromMessage(message: string): {
  symptomType?: string;
  symptomValue?: number;
  symptomValue2?: number;
} {
  const lower = message.toLowerCase();
  const entities: { symptomType?: string; symptomValue?: number; symptomValue2?: number } = {};
  
  // Map common aliases to standard names
  const symptomAliases: Record<string, string> = {
    'temp': 'temperature',
    'fever': 'temperature',
    'bp': 'blood_pressure',
    'blood pressure': 'blood_pressure',
    'pulse': 'heart_rate',
    'heart rate': 'heart_rate',
    'hr': 'heart_rate',
    'spo2': 'oxygen_level',
    'oxygen': 'oxygen_level',
    'o2': 'oxygen_level',
  };
  
  // Detect symptom type
  const symptomPatterns = [
    { pattern: /\b(temperature|temp|fever)\b/i, name: 'temperature' },
    { pattern: /\b(bp|blood\s*pressure)\b/i, name: 'blood_pressure' },
    { pattern: /\b(heart\s*rate|pulse|hr)\b/i, name: 'heart_rate' },
    { pattern: /\b(spo2|oxygen|o2\s*level)\b/i, name: 'oxygen_level' },
    { pattern: /\b(headache)\b/i, name: 'headache' },
    { pattern: /\b(body\s*pain)\b/i, name: 'body_pain' },
    { pattern: /\b(chest\s*pain)\b/i, name: 'chest_pain' },
    { pattern: /\b(cough)\b/i, name: 'cough' },
    { pattern: /\b(fatigue|tired)\b/i, name: 'fatigue' },
    { pattern: /\b(nausea)\b/i, name: 'nausea' },
    { pattern: /\b(dizziness|dizzy)\b/i, name: 'dizziness' },
  ];
  
  for (const { pattern, name } of symptomPatterns) {
    if (pattern.test(lower)) {
      entities.symptomType = name;
      break;
    }
  }
  
  // Extract BP value (e.g., "120/80")
  const bpMatch = message.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  if (bpMatch) {
    entities.symptomValue = parseFloat(bpMatch[1]);
    entities.symptomValue2 = parseFloat(bpMatch[2]);
    if (!entities.symptomType) entities.symptomType = 'blood_pressure';
    return entities;
  }
  
  // Extract temperature value (e.g., "101.5", "99.2 F")
  const tempMatch = message.match(/(\d{2,3}\.?\d*)\s*(?:°?f|fahrenheit)?/i);
  if (tempMatch && parseFloat(tempMatch[1]) > 90 && parseFloat(tempMatch[1]) < 110) {
    entities.symptomValue = parseFloat(tempMatch[1]);
    if (!entities.symptomType) entities.symptomType = 'temperature';
    return entities;
  }
  
  // Extract severity value (e.g., "7/10", "headache 6")
  const severityMatch = message.match(/(\d+)\s*(?:\/\s*10|out\s*of\s*10)?/);
  if (severityMatch) {
    const value = parseFloat(severityMatch[1]);
    if (value >= 1 && value <= 10) {
      entities.symptomValue = value;
    }
  }
  
  // Extract general numeric value
  if (!entities.symptomValue) {
    const numMatch = message.match(/(\d+\.?\d*)/);
    if (numMatch) {
      entities.symptomValue = parseFloat(numMatch[1]);
    }
  }
  
  return entities;
}
