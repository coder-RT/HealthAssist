/**
 * WhatsApp Webhook Routes
 * 
 * Handles incoming WhatsApp messages from Twilio.
 * 
 * @module routes/whatsapp
 */

import { Router, Request, Response } from 'express';
import { handleIncomingMessage, generateTwiMLResponse } from '../services/whatsapp/handler';
import { logger } from '../utils/logger';

const router = Router();

/**
 * POST /whatsapp/webhook
 * 
 * Twilio webhook for incoming WhatsApp messages
 */
router.post('/webhook', async (req: Request, res: Response) => {
  try {
    const { Body, From, To, MessageSid, ProfileName, NumMedia } = req.body;

    logger.info('WhatsApp webhook received', {
      from: From,
      messageSid: MessageSid,
    });

    // Handle the message
    const response = await handleIncomingMessage({
      messageSid: MessageSid,
      from: From,
      to: To,
      body: Body || '',
      numMedia: parseInt(NumMedia || '0', 10),
      profileName: ProfileName,
    });

    // Send TwiML response
    res.set('Content-Type', 'text/xml');
    res.send(generateTwiMLResponse(response));
  } catch (error) {
    logger.error('WhatsApp webhook error', { error: (error as Error).message });
    
    res.set('Content-Type', 'text/xml');
    res.send(generateTwiMLResponse(
      'Sorry, something went wrong. Please try again later.'
    ));
  }
});

/**
 * GET /whatsapp/webhook
 * 
 * Twilio webhook verification (for setup)
 */
router.get('/webhook', (req: Request, res: Response) => {
  res.send('WhatsApp webhook is active');
});

/**
 * POST /whatsapp/status
 * 
 * Twilio status callback for message delivery status
 */
router.post('/status', async (req: Request, res: Response) => {
  const { MessageSid, MessageStatus, To } = req.body;

  logger.info('WhatsApp status update', {
    messageSid: MessageSid,
    status: MessageStatus,
    to: To,
  });

  // Update delivery status in database if needed
  // This can be used to update ReminderDispatch.deliveredAt

  res.sendStatus(200);
});

export default router;
