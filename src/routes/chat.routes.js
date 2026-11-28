import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createChatController } from '../controllers/chat.controller.js';
import { validateBody } from '../middleware/validate-body.js';
import { chatMessageSchema } from '../validation/chat.schemas.js';

export function createChatRouter({ chatService, messagesPerMinute = 20 }) {
  const controller = createChatController({ chatService });
  const perPhoneLimit = rateLimit({
    windowMs: 60_000,
    limit: messagesPerMinute,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => req.body.phone,
    message: { error: 'too_many_requests' },
  });

  const router = Router();
  router.post('/messages', validateBody(chatMessageSchema), perPhoneLimit, controller.postMessage);
  return router;
}
