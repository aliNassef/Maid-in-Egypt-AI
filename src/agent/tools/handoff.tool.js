import { z } from 'zod';
import { HANDOFF_REASONS } from './catalog.js';

export function handoffTool({ conversationsRepository }) {
  return {
    name: 'handoff_to_agent',
    description: 'يحوّل المحادثة لموظف بشري. بعده البوت مش هيرد على العميل تاني في المحادثة دي.',
    parameters: {
      type: 'object',
      properties: {
        reason: { type: 'string', enum: HANDOFF_REASONS },
        details: { type: 'string', description: 'ملخص في سطر للموظف اللي هيستلم' },
      },
      required: ['reason', 'details'],
    },
    schema: z.object({
      reason: z.enum(HANDOFF_REASONS),
      details: z.string().trim().min(3).max(300),
    }),
    async handler(args, context) {
      await conversationsRepository.markHandoff(context.conversationId, `${args.reason}: ${args.details}`);
      context.state.handedOff = true;
      return { ok: true, instruction: 'Tell the client politely that a team member will contact them soon.' };
    },
  };
}
