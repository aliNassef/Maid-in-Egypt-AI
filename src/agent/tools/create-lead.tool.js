import { z } from 'zod';
import { SERVICES, STAY_TYPES, serviceParam, stayTypeParam } from './catalog.js';

export function createLeadTool({ leadsRepository }) {
  return {
    name: 'create_lead',
    description: 'يسجّل طلب العميل في نظام إدارة العملاء. استخدمه مرة واحدة لما تعرف الخدمة والمبيت والمنطقة.',
    parameters: {
      type: 'object',
      properties: {
        client_name: { type: 'string', description: 'اسم العميل لو قاله' },
        service: serviceParam,
        stay_type: stayTypeParam,
        area: { type: 'string' },
        budget_egp: { type: 'integer', description: 'الميزانية الشهرية بالجنيه لو قالها' },
        notes: { type: 'string', description: 'أي تفاصيل مهمة تانية من كلام العميل، في سطر أو اتنين' },
      },
      required: ['service', 'stay_type', 'area'],
    },
    schema: z.object({
      client_name: z.string().trim().max(80).nullish(),
      service: z.enum(SERVICES),
      stay_type: z.enum(STAY_TYPES),
      area: z.string().trim().min(2).max(80),
      budget_egp: z.number().int().positive().nullish(),
      notes: z.string().trim().max(500).nullish(),
    }),
    async handler(args, context) {
      const lead = await leadsRepository.create({
        conversationId: context.conversationId,
        clientId: context.clientId,
        clientName: args.client_name,
        serviceCode: args.service,
        stayType: args.stay_type,
        area: args.area,
        budgetEgp: args.budget_egp,
        notes: args.notes,
      });
      return { lead_id: lead.id, status: lead.status };
    },
  };
}
