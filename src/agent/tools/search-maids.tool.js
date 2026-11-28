import { z } from 'zod';
import { LANGUAGES, NATIONALITIES, SERVICES, STAY_TYPES, serviceParam, stayTypeParam } from './catalog.js';

export function searchMaidsTool({ maidsRepository }) {
  return {
    name: 'search_maids',
    description: 'يبحث عن أنسب 10 عاملات متاحات حسب طلب العميل. استخدمه بعد ما تعرف نوع الخدمة والمبيت والمنطقة.',
    parameters: {
      type: 'object',
      properties: {
        service: serviceParam,
        stay_type: stayTypeParam,
        area: { type: 'string', description: 'منطقة العميل، زي: مدينة نصر' },
        languages: { type: 'array', items: { type: 'string', enum: LANGUAGES }, description: 'اللغات اللي العميل طلبها' },
        max_salary_egp: { type: 'integer', description: 'أقصى راتب شهري بالجنيه، لو العميل قال ميزانيته' },
        nationality: {
          type: 'string',
          enum: NATIONALITIES,
          description: 'ISO country code. استخدمه بس لو العميل طلب جنسية معينة بنفسه.',
        },
      },
      required: ['service', 'stay_type', 'area'],
    },
    schema: z.object({
      service: z.enum(SERVICES),
      stay_type: z.enum(STAY_TYPES),
      area: z.string().trim().min(2).max(80),
      languages: z.array(z.enum(LANGUAGES)).max(3).nullish(),
      max_salary_egp: z.number().int().positive().nullish(),
      nationality: z.enum(NATIONALITIES).nullish(),
    }),
    async handler(args) {
      const maids = await maidsRepository.searchPublicProfiles({
        service: args.service,
        stayType: args.stay_type,
        area: args.area,
        languages: args.languages ?? [],
        maxSalaryEgp: args.max_salary_egp ?? null,
        nationality: args.nationality ?? null,
      });
      return { count: maids.length, maids };
    },
  };
}
