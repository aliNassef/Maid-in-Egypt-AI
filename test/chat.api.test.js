import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import request from 'supertest';
import { createAgent } from '../src/agent/agent.js';
import { SYSTEM_PROMPT } from '../src/agent/system-prompt.js';
import { createTools } from '../src/agent/tools/index.js';
import { createApp } from '../src/app.js';
import { HANDOFF_REPLY, createChatService } from '../src/services/chat.service.js';
import { LlmError } from '../src/utils/errors.js';
import { call, createInMemoryRepositories, createScriptedLlm, silentLogger, text } from './helpers/fakes.js';

const API_KEY = 'k'.repeat(64);
const PHONE = '01012345678';

function setup(script) {
  const repos = createInMemoryRepositories();
  const llm = createScriptedLlm(script);
  const agent = createAgent({ llm, systemPrompt: SYSTEM_PROMPT, tools: createTools(repos), logger: silentLogger });
  const chatService = createChatService({ agent, conversationsRepository: repos.conversationsRepository });
  const app = createApp({ chatService, apiKey: API_KEY, logger: silentLogger });
  const send = (body) => request(app).post('/api/chat/messages').set('x-api-key', API_KEY).send(body);
  return { app, repos, llm, send };
}

describe('POST /api/chat/messages', () => {
  it('rejects requests without a valid API key', async () => {
    const { app } = setup([]);
    await request(app).post('/api/chat/messages').send({ phone: PHONE, message: 'hi' }).expect(401);
    await request(app).post('/api/chat/messages').set('x-api-key', 'wrong').send({ phone: PHONE, message: 'hi' }).expect(401);
  });

  it('validates the body', async () => {
    const { send } = setup([]);
    const res = await send({ phone: '12345', message: '' }).expect(400);
    assert.equal(res.body.error, 'validation_error');
    assert.deepEqual(res.body.details.map((d) => d.field).sort(), ['message', 'phone']);
  });

  it('runs the agent, records the lead and stores the whole exchange', async () => {
    const { send, repos } = setup([
      call('create_lead', { service: 'cleaning', stay_type: 'stay_out', area: 'مدينة نصر', client_name: 'أحمد' }),
      text('تمام يا فندم، سجلت طلب حضرتك.'),
    ]);

    const res = await send({ phone: PHONE, message: 'عايز عاملة نظافة بدون مبيت في مدينة نصر، أنا أحمد' }).expect(200);

    assert.equal(res.body.reply, 'تمام يا فندم، سجلت طلب حضرتك.');
    assert.equal(res.body.handedOff, false);
    assert.equal(repos.store.leads.length, 1);
    assert.equal(repos.store.leads[0].clientName, 'أحمد');
    assert.equal(repos.store.leads[0].clientId, repos.store.clients.get(PHONE).id);
    assert.deepEqual(repos.store.messages.map((m) => m.content.role), ['user', 'model', 'user', 'model']);
  });

  it('sends earlier turns as history on the next message', async () => {
    const { send, llm } = setup([text('أهلًا بحضرتك'), text('تحت أمرك')]);

    await send({ phone: PHONE, message: 'السلام عليكم' }).expect(200);
    await send({ phone: PHONE, message: 'محتاج عاملة' }).expect(200);

    const contents = llm.requests[1].contents;
    assert.deepEqual(contents.map((c) => c.parts[0].text), ['السلام عليكم', 'أهلًا بحضرتك', 'محتاج عاملة']);
  });

  it('stops calling the LLM after a handoff', async () => {
    const { send, repos, llm } = setup([
      call('handoff_to_agent', { reason: 'payment', details: 'العميل بيسأل عن طرق الدفع' }),
      text('هحوّل حضرتك لزميلي.'),
    ]);

    const first = await send({ phone: PHONE, message: 'أدفع إزاي؟' }).expect(200);
    assert.equal(first.body.handedOff, true);
    assert.equal(repos.store.handoffs.length, 1);

    const second = await send({ phone: PHONE, message: 'فيه حد هيكلمني؟' }).expect(200);
    assert.equal(second.body.reply, HANDOFF_REPLY);
    assert.equal(llm.requests.length, 2);
  });

  it('returns 503 when the LLM is unavailable', async () => {
    const { send, repos } = setup([new LlmError(429, 'quota')]);

    const res = await send({ phone: PHONE, message: 'hi' }).expect(503);

    assert.equal(res.body.error, 'assistant_unavailable');
    assert.equal(repos.store.messages.length, 0);
  });

  it('rate-limits per phone number', async () => {
    const script = Array.from({ length: 25 }, () => text('ok'));
    const { send } = setup(script);
    const statuses = [];
    for (let i = 0; i < 21; i++) statuses.push((await send({ phone: PHONE, message: `m${i}` })).status);
    assert.equal(statuses.at(-1), 429);
    await send({ phone: '01198765432', message: 'hi' }).expect(200);
  });
});
