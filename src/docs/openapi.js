export const CHAT_EXAMPLES = {
  greeting: {
    summary: '1. أول رسالة',
    value: { phone: '01012345678', message: 'السلام عليكم، محتاجة عاملة نظافة' },
  },
  details: {
    summary: '2. تفاصيل الطلب',
    value: { phone: '01012345678', message: 'بدون مبيت، في مدينة نصر، والميزانية لحد 10 آلاف في الشهر' },
  },
  choose: {
    summary: '3. اختيار 3 عاملات',
    value: { phone: '01012345678', message: 'هختار أول 3 بالترتيب اللي عرضتهم' },
  },
  payment: {
    summary: '4. سؤال عن الدفع (بيتحوّل لموظف)',
    value: { phone: '01012345678', message: 'طب الدفع هيبقى إزاي؟' },
  },
  whatsapp: {
    summary: 'رسالة جاية من الواتساب',
    value: { phone: '01198765432', channel: 'whatsapp', message: 'محتاج حد يرعى والدتي، إقامة كاملة في الشيخ زايد' },
  },
};

const errorSchema = {
  type: 'object',
  properties: {
    error: { type: 'string' },
    message: { type: 'string' },
    details: { type: 'array', items: { type: 'object', properties: { field: { type: 'string' }, message: { type: 'string' } } } },
  },
  required: ['error'],
};

export function buildOpenApiSpec({ serverUrl = 'http://localhost:3000' } = {}) {
  return {
    openapi: '3.0.3',
    info: {
      title: 'Maid in Egypt AI',
      version: '0.1.0',
      description:
        'مساعد مبيعات ذكي لـ Maid in Egypt. استخدم نفس رقم التليفون في كل الرسايل عشان تفضل في نفس المحادثة، وجرّب الأمثلة بالترتيب من 1 لـ 4.',
    },
    servers: [{ url: serverUrl }],
    components: {
      securitySchemes: { ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'x-api-key' } },
      schemas: {
        ChatMessage: {
          type: 'object',
          required: ['phone', 'message'],
          properties: {
            phone: { type: 'string', pattern: '^01[0125]\\d{8}$', description: 'رقم موبايل مصري، وهو اللي بيحدد المحادثة', example: '01012345678' },
            channel: { type: 'string', enum: ['app', 'whatsapp'], default: 'app' },
            message: { type: 'string', minLength: 1, maxLength: 2000, example: 'السلام عليكم، محتاجة عاملة نظافة' },
          },
        },
        ChatReply: {
          type: 'object',
          required: ['conversationId', 'reply', 'handedOff'],
          properties: {
            conversationId: { type: 'string', format: 'uuid' },
            reply: { type: 'string', description: 'رد المساعد' },
            handedOff: { type: 'boolean', description: 'true لو المحادثة اتحولت لموظف، والبوت مش هيرد فيها تاني' },
          },
        },
        Error: errorSchema,
      },
    },
    paths: {
      '/health': {
        get: {
          summary: 'فحص إن السيرفر شغال',
          tags: ['System'],
          responses: { 200: { description: 'OK', content: { 'application/json': { example: { status: 'ok' } } } } },
        },
      },
      '/api/chat/messages': {
        post: {
          summary: 'رسالة من العميل للمساعد',
          tags: ['Chat'],
          security: [{ ApiKeyAuth: [] }],
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { $ref: '#/components/schemas/ChatMessage' }, examples: CHAT_EXAMPLES } },
          },
          responses: {
            200: {
              description: 'رد المساعد',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ChatReply' },
                  example: {
                    conversationId: '7b1d3c2e-5f4a-4c8e-9a6b-2d1e0f9c8b7a',
                    reply: 'أهلًا بحضرتك، معاك علي من ميداس مصر. حضرتك محتاجة العاملة بمبيت ولا من غير مبيت؟ وفي أي منطقة؟',
                    handedOff: false,
                  },
                },
              },
            },
            400: {
              description: 'بيانات غلط',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/Error' },
                  example: { error: 'validation_error', message: 'Invalid request body', details: [{ field: 'phone', message: 'Egyptian mobile number, e.g. 01012345678' }] },
                },
              },
            },
            401: { description: 'مفتاح الـ API ناقص أو غلط', content: { 'application/json': { example: { error: 'unauthorized', message: 'Missing or invalid API key' } } } },
            429: { description: 'أكتر من 20 رسالة في الدقيقة من نفس الرقم', content: { 'application/json': { example: { error: 'too_many_requests' } } } },
            503: { description: 'Gemini مش متاح حاليًا', content: { 'application/json': { example: { error: 'assistant_unavailable', message: 'الخدمة مشغولة حاليًا، جرّب تاني بعد شوية.' } } } },
          },
        },
      },
    },
  };
}
