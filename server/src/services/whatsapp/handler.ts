/**
 * WhatsApp Message Handler
 * 
 * Orchestrates the flow from incoming WhatsApp message to response.
 * Uses Twilio for WhatsApp Business API.
 * 
 * @module whatsapp-handler
 */

import twilio from 'twilio';
import { v4 as uuidv4 } from 'uuid';
import { PrismaClient } from '@prisma/client';
import { WhatsAppIncomingMessage, WhatsAppOutgoingMessage, Intent } from '../../types';
import { classifyIntent } from '../intent/classifier';
import { generateResponse, formatReminderConfirmation } from '../llm/response-generator';
import { searchMedicinesByName, getMedicineByName, getRagContext } from '../medicine/medintel-client';
import { createReminder, parseReminderRequest } from '../reminder/service';
import { logger } from '../../utils/logger';

// ============================================
// Prisma Client (HealthAssist DB)
// ============================================

const prisma = new PrismaClient();

// ============================================
// Twilio Client (Lazy Loaded)
// ============================================

let twilioClient: ReturnType<typeof twilio> | null = null;

function getTwilioClient() {
  if (!twilioClient) {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    
    if (!accountSid || !authToken || !accountSid.startsWith('AC')) {
      throw new Error('Twilio credentials not configured. Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN.');
    }
    
    twilioClient = twilio(accountSid, authToken);
  }
  return twilioClient;
}

const TWILIO_WHATSAPP_NUMBER = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886';

// ============================================
// Main Message Handler
// ============================================

/**
 * Handle incoming WhatsApp message
 * 
 * Flow:
 * 1. Get or create user
 * 2. Create conversation/session
 * 3. Log incoming message
 * 4. Classify intent
 * 5. Process based on intent
 * 6. Generate response
 * 7. Send response
 * 8. Log outgoing message
 */
export async function handleIncomingMessage(
  message: WhatsAppIncomingMessage
): Promise<string> {
  const sessionId = uuidv4();
  const startTime = Date.now();

  logger.info('Incoming WhatsApp message', {
    sessionId,
    from: message.from,
    bodyLength: message.body.length,
  });

  try {
    // 1. Get or create user
    const user = await getOrCreateUser(message.from, message.profileName);

    // 2. Get or create conversation
    const conversation = await prisma.conversation.create({
      data: {
        userId: user.id,
        sessionId,
      },
    });

    // 3. Log incoming message
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        direction: 'INBOUND',
        content: message.body,
        twilioSid: message.messageSid,
      },
    });

    // 4. Classify intent
    const classification = await classifyIntent(message.body);
    logger.info('Intent classified', {
      sessionId,
      intent: classification.intent,
      confidence: classification.confidence,
    });

    // 5. Process based on intent
    let responseText: string;
    let medicineMetadata = undefined;
    let ragContext = undefined;

    // Handle reminder intent specially
    if (classification.intent === 'REMINDER') {
      responseText = await handleReminderIntent(
        user.id,
        message.body,
        classification.entities
      );
    } else {
      // For medicine-related intents, look up medicine
      if (classification.entities?.medicineName) {
        const medicine = await getMedicineByName(classification.entities.medicineName);
        
        if (medicine) {
          medicineMetadata = {
            id: medicine.id,
            name: medicine.name,
            marketer: medicine.marketer || undefined,
            saltComposition: medicine.saltComposition || undefined,
            storage: medicine.storage || undefined,
            prescriptionRequired: medicine.prescriptionRequired,
            price: medicine.price || undefined,
            imageUrl: medicine.imageUrl || undefined,
          };

          // Get RAG context for explanation intent
          if (classification.intent === 'EXPLANATION') {
            ragContext = await getRagContext(medicine.id);
          }
        }
      }

      // 6. Generate response
      const result = await generateResponse({
        userId: user.id,
        message: message.body,
        intent: classification.intent,
        medicineMetadata,
        ragContext,
      });

      responseText = result.responseText;
    }

    // 7. Log outgoing message
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        direction: 'OUTBOUND',
        content: responseText,
        intent: classification.intent as Intent,
        intentConfidence: classification.confidence,
        medicineId: medicineMetadata?.id,
      },
    });

    // 8. Log to audit
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: `whatsapp_${classification.intent.toLowerCase()}`,
        resource: 'message',
        resourceId: conversation.id,
        metadata: {
          sessionId,
          duration: Date.now() - startTime,
          intent: classification.intent,
          confidence: classification.confidence,
        },
      },
    });

    // Update user last active
    await prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    });

    logger.info('Response generated', {
      sessionId,
      duration: Date.now() - startTime,
      responseLength: responseText.length,
    });

    return responseText;
  } catch (error) {
    logger.error('Error handling WhatsApp message', {
      sessionId,
      error: (error as Error).message,
    });

    return `I'm having trouble processing your request. Please try again later.

This information is for educational purposes only and is not a substitute for professional medical advice.`;
  }
}

// ============================================
// Send WhatsApp Message
// ============================================

export async function sendWhatsAppMessage(
  to: string,
  body: string
): Promise<{ success: boolean; sid?: string; error?: string }> {
  try {
    const client = getTwilioClient();
    const message = await client.messages.create({
      from: TWILIO_WHATSAPP_NUMBER,
      to: to.startsWith('whatsapp:') ? to : `whatsapp:${to}`,
      body,
    });

    logger.info('WhatsApp message sent', {
      to,
      sid: message.sid,
      status: message.status,
    });

    return { success: true, sid: message.sid };
  } catch (error) {
    logger.error('Failed to send WhatsApp message', {
      to,
      error: (error as Error).message,
    });

    return { success: false, error: (error as Error).message };
  }
}

// ============================================
// User Management
// ============================================

async function getOrCreateUser(
  whatsappId: string,
  profileName?: string
): Promise<{ id: string; whatsappId: string }> {
  const existing = await prisma.user.findUnique({
    where: { whatsappId },
    select: { id: true, whatsappId: true },
  });

  if (existing) {
    return existing;
  }

  // Create new user
  const newUser = await prisma.user.create({
    data: {
      whatsappId,
      name: profileName,
      phone: whatsappId.replace('whatsapp:', ''),
    },
    select: { id: true, whatsappId: true },
  });

  logger.info('New user created', { userId: newUser.id, whatsappId });

  return newUser;
}

// ============================================
// Reminder Intent Handler
// ============================================

async function handleReminderIntent(
  userId: string,
  message: string,
  entities?: { time?: string; medicineName?: string; frequency?: string }
): Promise<string> {
  try {
    // Parse the reminder request
    const parsed = parseReminderRequest(message, entities);

    if (!parsed.medicineName || !parsed.time) {
      return `To set a reminder, please include:
• Medicine name
• Time (e.g., "9 PM", "21:00")

Example: "Remind me to take Ecosprin at 9 PM daily"`;
    }

    // Create the reminder
    const reminder = await createReminder({
      userId,
      medicineName: parsed.medicineName,
      reminderTime: parsed.time,
      frequency: parsed.frequency || 'DAILY',
    });

    return formatReminderConfirmation(
      reminder.medicineName,
      reminder.reminderTime
    );
  } catch (error) {
    logger.error('Error creating reminder', { error: (error as Error).message });
    return `I couldn't set your reminder. Please try again with format:
"Remind me to take [medicine name] at [time]"`;
  }
}

// ============================================
// Webhook Response Generator (for Twilio)
// ============================================

export function generateTwiMLResponse(body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>${escapeXml(body)}</Message>
</Response>`;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
