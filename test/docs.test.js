import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { CHAT_EXAMPLES } from '../src/docs/openapi.js';
import { chatMessageSchema } from '../src/validation/chat.schemas.js';

const chatService = { handleMessage: async () => ({}) };

describe('API docs', () => {
  it('every documented example passes the real validation', () => {
    for (const [name, { value }] of Object.entries(CHAT_EXAMPLES)) {
      assert.equal(chatMessageSchema.safeParse(value).success, true, `example "${name}" is invalid`);
    }
  });

  it('serves Swagger UI and the spec when enabled, without an API key', async () => {
    const app = createApp({ chatService, apiKey: 'k'.repeat(64), docs: true });
    const spec = await request(app).get('/docs/openapi.json').expect(200);
    assert.ok(spec.body.paths['/api/chat/messages'].post);
    const page = await request(app).get('/docs/').expect(200);
    assert.match(page.text, /swagger-ui/);
  });

  it('is not served when disabled', async () => {
    const app = createApp({ chatService, apiKey: 'k'.repeat(64), docs: false });
    await request(app).get('/docs/openapi.json').expect(404);
  });
});
