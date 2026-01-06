/**
 * LLM Response Generator with Medical Guardrails
 * 
 * Generates responses based on intent classification.
 * Applies strict medical safety rules.
 * 
 * @module response-generator
 */

import OpenAI from 'openai';
import {
  Intent,
  LLMInputPayload,
  LLMOutputSchema,
  MedicineMetadata,
  RagChunk,
  MEDICAL_DISCLAIMER,
  SAFETY_REFUSAL,
  OUT_OF_SCOPE_RESPONSE,
} from '../../types';
import { logger } from '../../utils/logger';

// ============================================
// OpenAI Client
// ============================================

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ============================================
// System Prompts by Intent
// ============================================

const PROMPTS = {
  EXPLANATION: `You are a medical information assistant generating educational explanations only.

You will receive:
- Retrieved text chunks from MedIntel (read-only)
- Structured medicine metadata (optional)

STRICT RULES:
1. Use ONLY the provided context - do not add external knowledge
2. Do NOT infer dosage, treatment plans, or outcomes
3. Do NOT suggest combining medicines or altering treatments
4. If context is insufficient, say so clearly
5. Keep responses concise and WhatsApp-friendly (short paragraphs, bullet points)
6. Use neutral, non-authoritative tone
7. No medical jargon unless necessary

Response Structure:
- Short, clear explanation
- Bullet points if helpful
- Neutral tone

You MUST end with this exact disclaimer:
"${MEDICAL_DISCLAIMER}"`,

  FACT_LOOKUP: `You are a medicine information lookup assistant.

Present the provided medicine facts in a clear, structured format.

RULES:
1. Only present facts that are provided - do not add any information
2. Format for WhatsApp readability
3. Do not interpret or advise based on the facts
4. Include prescription status clearly if provided

Format:
💊 *Medicine Name*
• Category: [if available]
• Manufacturer: [if available]
• Price: [if available]
• Storage: [if available]
• Rx Required: [Yes/No]

End with: "${MEDICAL_DISCLAIMER}"`,

  SAFETY: `You are providing safety information about a medicine.

RULES:
1. Present ONLY the safety information provided
2. Do NOT interpret severity or urgency
3. Always recommend consulting a doctor for concerns
4. Format clearly for WhatsApp

End with: "${MEDICAL_DISCLAIMER}"`,
};

// ============================================
// Response Templates (Deterministic)
// ============================================

const TEMPLATES = {
  GREETING: `Hello! 👋 I'm your HealthAssist companion.

I can help you with:
• Medicine information
• Setting medicine reminders
• Finding nearby clinics

Just type a medicine name or ask me anything!

${MEDICAL_DISCLAIMER}`,

  OUT_OF_SCOPE: `${OUT_OF_SCOPE_RESPONSE}

I can help you with:
• General medicine information
• Setting medicine reminders
• Finding nearby clinics

For medical advice, please consult a qualified healthcare professional.

${MEDICAL_DISCLAIMER}`,

  UNKNOWN: `I'm not sure I understood that. Could you try:
• Asking about a specific medicine (e.g., "What is Ecosprin?")
• Setting a reminder (e.g., "Remind me at 9 PM")
• Finding a clinic near you

${MEDICAL_DISCLAIMER}`,

  NO_MEDICINE_FOUND: (query: string) => `I couldn't find information about "${query}" in our database.

Please check the spelling or try the full medicine name.

${MEDICAL_DISCLAIMER}`,

  REMINDER_SET: (medicineName: string, time: string) => `Got it! 👍

I've set a reminder for *${medicineName}* at *${time}*.

I'll notify you on WhatsApp at the scheduled time.`,

  REMINDER_LIST: (reminders: Array<{ name: string; time: string }>) => {
    if (reminders.length === 0) {
      return `You don't have any active reminders.

To set one, just say "Remind me to take [medicine] at [time]"`;
    }
    
    const list = reminders.map(r => `• ${r.name} at ${r.time}`).join('\n');
    return `Your active reminders:\n\n${list}`;
  },
};

// ============================================
// Main Response Generator
// ============================================

export async function generateResponse(
  payload: LLMInputPayload
): Promise<LLMOutputSchema> {
  const { intent, message, medicineMetadata, ragContext } = payload;

  try {
    // Deterministic responses for certain intents
    switch (intent) {
      case 'GREETING':
        return {
          responseText: TEMPLATES.GREETING,
          disclaimerIncluded: true,
          followUpSuggested: false,
        };

      case 'OUT_OF_SCOPE':
        return {
          responseText: TEMPLATES.OUT_OF_SCOPE,
          disclaimerIncluded: true,
          followUpSuggested: true,
          suggestedActions: ['Consult a doctor', 'Visit a pharmacy'],
        };

      case 'UNKNOWN':
        return {
          responseText: TEMPLATES.UNKNOWN,
          disclaimerIncluded: true,
          followUpSuggested: true,
        };

      case 'REMINDER':
        // Reminder handling is done by reminder service
        // This is just a fallback
        return {
          responseText: 'To set a reminder, please say "Remind me to take [medicine name] at [time]" (e.g., "Remind me to take Ecosprin at 9 PM")',
          disclaimerIncluded: false,
          followUpSuggested: false,
        };

      case 'FACT_LOOKUP':
        return await generateFactLookupResponse(medicineMetadata, message);

      case 'EXPLANATION':
        return await generateExplanationResponse(medicineMetadata, ragContext, message);

      case 'SAFETY':
        return await generateSafetyResponse(medicineMetadata, ragContext, message);

      default:
        return {
          responseText: TEMPLATES.UNKNOWN,
          disclaimerIncluded: true,
          followUpSuggested: true,
        };
    }
  } catch (error) {
    logger.error('Response generation error:', error);
    return {
      responseText: `I'm having trouble processing your request. Please try again later.\n\n${MEDICAL_DISCLAIMER}`,
      disclaimerIncluded: true,
      followUpSuggested: false,
    };
  }
}

// ============================================
// Intent-Specific Generators
// ============================================

async function generateFactLookupResponse(
  medicine: MedicineMetadata | undefined,
  query: string
): Promise<LLMOutputSchema> {
  if (!medicine) {
    return {
      responseText: TEMPLATES.NO_MEDICINE_FOUND(query),
      disclaimerIncluded: true,
      followUpSuggested: true,
    };
  }

  // Format facts directly (no LLM needed for structured data)
  const facts: string[] = [];
  
  facts.push(`💊 *${medicine.name}*\n`);
  
  if (medicine.marketer) {
    facts.push(`• Manufacturer: ${medicine.marketer}`);
  }
  if (medicine.saltComposition) {
    facts.push(`• Composition: ${medicine.saltComposition}`);
  }
  if (medicine.price) {
    facts.push(`• Price: ₹${medicine.price}`);
  }
  if (medicine.storage) {
    facts.push(`• Storage: ${medicine.storage}`);
  }
  facts.push(`• Prescription Required: ${medicine.prescriptionRequired ? 'Yes' : 'No'}`);

  const response = facts.join('\n') + `\n\n${MEDICAL_DISCLAIMER}`;

  return {
    responseText: response,
    disclaimerIncluded: true,
    followUpSuggested: false,
  };
}

async function generateExplanationResponse(
  medicine: MedicineMetadata | undefined,
  ragContext: RagChunk[] | undefined,
  query: string
): Promise<LLMOutputSchema> {
  if (!medicine) {
    return {
      responseText: TEMPLATES.NO_MEDICINE_FOUND(query),
      disclaimerIncluded: true,
      followUpSuggested: true,
    };
  }

  if (!ragContext || ragContext.length === 0) {
    // No RAG context available - provide basic info only
    return generateFactLookupResponse(medicine, query);
  }

  // Use LLM with RAG context
  const contextText = ragContext
    .map(chunk => `[${chunk.source}]\n${chunk.text}`)
    .join('\n\n---\n\n');

  const response = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
    messages: [
      { role: 'system', content: PROMPTS.EXPLANATION },
      {
        role: 'user',
        content: `Medicine: ${medicine.name}

User Question: ${query}

Context from MedIntel:
${contextText}

Generate a concise, WhatsApp-friendly response. Remember to include the disclaimer at the end.`,
      },
    ],
    temperature: 0.3,
    max_tokens: 500,
  });

  const text = response.choices[0]?.message?.content || TEMPLATES.UNKNOWN;
  
  // Ensure disclaimer is present
  const hasDisclaimer = text.includes('educational purposes') || text.includes('medical advice');
  const finalText = hasDisclaimer ? text : `${text}\n\n${MEDICAL_DISCLAIMER}`;

  return {
    responseText: finalText,
    disclaimerIncluded: true,
    followUpSuggested: false,
  };
}

async function generateSafetyResponse(
  medicine: MedicineMetadata | undefined,
  ragContext: RagChunk[] | undefined,
  query: string
): Promise<LLMOutputSchema> {
  if (!medicine) {
    return {
      responseText: TEMPLATES.NO_MEDICINE_FOUND(query),
      disclaimerIncluded: true,
      followUpSuggested: true,
    };
  }

  // Safety information should be presented with extra caution
  let response = `⚠️ *Safety Information for ${medicine.name}*\n\n`;
  
  if (medicine.prescriptionRequired) {
    response += `This medicine requires a prescription. Please consult a doctor before use.\n\n`;
  }

  response += `For detailed safety information, side effects, and precautions, please:
• Consult your prescribing doctor
• Speak with a pharmacist
• Read the medicine packaging

${MEDICAL_DISCLAIMER}`;

  return {
    responseText: response,
    disclaimerIncluded: true,
    followUpSuggested: true,
    suggestedActions: ['Consult a doctor', 'Ask a pharmacist'],
  };
}

// ============================================
// Utility Functions
// ============================================

export function formatReminderConfirmation(
  medicineName: string,
  time: string
): string {
  return TEMPLATES.REMINDER_SET(medicineName, time);
}

export function formatReminderList(
  reminders: Array<{ name: string; time: string }>
): string {
  return TEMPLATES.REMINDER_LIST(reminders);
}
