import { z } from 'zod';
import { ToolError } from '../../utils/errors.js';

export function createPendingOrderTool({ leadsRepository, maidsRepository, ordersRepository }) {
  return {
    name: 'create_pending_order',
    description: 'يعمل طلب مبدئي بالـ 3 عاملات اللي العميل اختارهم، بالترتيب. مدير الحساب بيأكد الطلب بعد كده.',
    parameters: {
      type: 'object',
      properties: {
        maid_ids: {
          type: 'array',
          items: { type: 'string' },
          description: 'بالظبط 3 ids من نتيجة search_maids، الأول هو اختيار العميل الأول',
        },
      },
      required: ['maid_ids'],
    },
    schema: z.object({
      maid_ids: z
        .array(z.uuid())
        .length(3)
        .refine((ids) => new Set(ids).size === ids.length, 'maid_ids must be unique'),
    }),
    async handler(args, context) {
      const lead = await leadsRepository.findLatestByConversation(context.conversationId);
      if (!lead) throw new ToolError('No lead yet. Call create_lead first.');

      const available = await maidsRepository.findAvailableIds(args.maid_ids);
      const unavailable = args.maid_ids.filter((id) => !available.has(id));
      if (unavailable.length > 0) {
        throw new ToolError(`These maids are not available anymore: ${unavailable.join(', ')}. Ask the client to pick others.`);
      }

      const order = await ordersRepository.createPending({ leadId: lead.id, maidIds: args.maid_ids });
      return {
        order_id: order.id,
        status: order.status,
        next_step: 'An account manager will call the client to confirm the order and the contract.',
      };
    },
  };
}
