import { z } from 'zod';

export const chatMessageSchema = z.object({
  phone: z.string().trim().regex(/^01[0125]\d{8}$/, 'Egyptian mobile number, e.g. 01012345678'),
  channel: z.enum(['app', 'whatsapp']).default('app'),
  message: z.string().trim().min(1).max(2000),
});
