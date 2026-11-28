// End-to-end check against the running server (npm run dev) and the real database.
import { PrismaClient } from '@prisma/client';

const BASE_URL = process.env.SMOKE_BASE_URL ?? `http://localhost:${process.env.PORT ?? 3000}`;
const API_KEY = process.env.API_KEY;
const phone = `010${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

const conversation = [
  'السلام عليكم، محتاجة عاملة نظافة',
  'بدون مبيت، في مدينة نصر، والميزانية لحد 10 آلاف في الشهر',
  'تمام، اعرضلي المتاح',
  'هختار أول 3 بالترتيب اللي عرضتهم',
  'طب الدفع هيبقى إزاي؟',
];

let failures = 0;
const check = (ok, label) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (!ok) failures++;
};

async function post(body, key = API_KEY) {
  const res = await fetch(`${BASE_URL}/api/chat/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key && { 'x-api-key': key }) },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

async function main() {
  const health = await fetch(`${BASE_URL}/health`).catch(() => null);
  if (!health?.ok) {
    console.error(`Server is not reachable at ${BASE_URL}. Start it first with: npm run dev`);
    process.exit(1);
  }
  check(true, 'GET /health');
  check((await post({ phone, message: 'hi' }, 'wrong-key')).status === 401, 'wrong API key is rejected (401)');
  check((await post({ phone: '123', message: 'hi' })).status === 400, 'invalid phone is rejected (400)');

  console.log(`\nConversation as ${phone}\n`);
  for (const message of conversation) {
    const { status, body } = await post({ phone, message });
    console.log(`العميل: ${message}`);
    console.log(status === 200 ? `البوت: ${body.reply}${body.handedOff ? '   [handed off]' : ''}\n` : `HTTP ${status}: ${JSON.stringify(body)}\n`);
    if (status !== 200) {
      failures++;
      break;
    }
  }

  const prisma = new PrismaClient();
  try {
    const client = await prisma.client.findUnique({
      where: { phone },
      include: {
        leads: { include: { orders: { include: { choices: true } } } },
        conversations: { include: { _count: { select: { messages: true, handoffs: true } } } },
      },
    });
    const [conv] = client?.conversations ?? [];
    const order = client?.leads.flatMap((l) => l.orders)[0];

    console.log('Database:');
    check(Boolean(client), 'client row created');
    check((conv?._count.messages ?? 0) >= conversation.length * 2, `messages stored (${conv?._count.messages ?? 0})`);
    check((client?.leads.length ?? 0) >= 1, `lead created (${client?.leads.length ?? 0})`);
    check(order?.choices.length === 3, `pending order with 3 choices (${order?.choices.length ?? 0})`);
    check(conv?.status === 'handoff' && conv._count.handoffs >= 1, `payment question handed off to a human (status: ${conv?.status})`);
  } finally {
    await prisma.$disconnect();
  }

  console.log(failures ? `\n${failures} check(s) failed.` : '\nAll checks passed.');
  process.exit(failures ? 1 : 0);
}

await main();
