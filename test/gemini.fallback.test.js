import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGeminiClient } from '../src/llm/gemini.client.js';
import { LlmError } from '../src/utils/errors.js';
import { silentLogger } from './helpers/fakes.js';

const ok = (content) => () => new Response(JSON.stringify({ candidates: [{ content }] }), { status: 200 });
const fail = (status) => () => new Response('{"error":{"status":"UNAVAILABLE"}}', { status });

/** byModel maps a model name to a list of response factories, used in order. */
function routedFetch(byModel) {
  const calls = [];
  return {
    calls,
    fetchImpl: async (url, init) => {
      const model = decodeURIComponent(url.match(/models\/([^:]+):/)[1]);
      calls.push({ model, body: JSON.parse(init.body) });
      return byModel[model].shift()();
    },
  };
}

const userTurn = { role: 'user', parts: [{ text: 'hi' }] };
const signedCall = { role: 'model', parts: [{ functionCall: { name: 'search_maids', args: {} }, thoughtSignature: 'sig' }] };
const toolResult = { role: 'user', parts: [{ functionResponse: { name: 'search_maids', response: {} } }] };
const client = (fetchImpl, extra = {}) =>
  createGeminiClient({ apiKey: 'k', model: 'primary', fallbackModels: ['backup'], fetchImpl, retryBaseDelayMs: 1, logger: silentLogger, ...extra });

describe('gemini model fallback', () => {
  it('moves to the fallback model when the main one stays overloaded', async () => {
    const reply = { role: 'model', parts: [{ text: 'أهلًا' }] };
    const { calls, fetchImpl } = routedFetch({ primary: [fail(503), fail(503), fail(503)], backup: [ok(reply)] });

    assert.deepEqual(await client(fetchImpl).generate({ systemInstruction: 'sp', contents: [userTurn], functionDeclarations: [] }), reply);
    assert.deepEqual(calls.map((c) => c.model), ['primary', 'primary', 'primary', 'backup']);
  });

  it('stays on the fallback model for the rest of the turn and keeps its own signatures', async () => {
    const { calls, fetchImpl } = routedFetch({
      primary: [fail(503)],
      backup: [ok(signedCall), ok({ role: 'model', parts: [{ text: 'done' }] })],
    });
    const llm = client(fetchImpl, { maxAttempts: 1 });
    const session = {};

    const first = await llm.generate({ systemInstruction: 'sp', contents: [userTurn], functionDeclarations: [], session });
    await llm.generate({ systemInstruction: 'sp', contents: [userTurn, first, toolResult], functionDeclarations: [], session });

    assert.deepEqual(calls.map((c) => c.model), ['primary', 'backup', 'backup']);
    assert.equal(calls[2].body.contents[1].parts[0].thoughtSignature, 'sig');
  });

  it('removes signatures that another model produced', async () => {
    const { calls, fetchImpl } = routedFetch({
      primary: [ok(signedCall), fail(429)],
      backup: [ok({ role: 'model', parts: [{ text: 'done' }] })],
    });
    const llm = client(fetchImpl, { maxAttempts: 1 });

    const fromPrimary = await llm.generate({ systemInstruction: 'sp', contents: [userTurn], functionDeclarations: [] });
    await llm.generate({ systemInstruction: 'sp', contents: [userTurn, fromPrimary, toolResult], functionDeclarations: [] });

    assert.equal(calls[1].body.contents[1].parts[0].thoughtSignature, 'sig');
    assert.equal('thoughtSignature' in calls[2].body.contents[1].parts[0], false);
    assert.equal(fromPrimary.parts[0].thoughtSignature, 'sig');
  });

  it('does not fall back on client errors', async () => {
    const { calls, fetchImpl } = routedFetch({ primary: [fail(400)], backup: [ok(userTurn)] });

    await assert.rejects(client(fetchImpl).generate({ systemInstruction: 'sp', contents: [userTurn], functionDeclarations: [] }), LlmError);
    assert.deepEqual(calls.map((c) => c.model), ['primary']);
  });

  it('throws the last error when every model is unavailable', async () => {
    const { fetchImpl } = routedFetch({ primary: [fail(503)], backup: [fail(503)] });

    await assert.rejects(
      client(fetchImpl, { maxAttempts: 1 }).generate({ systemInstruction: 'sp', contents: [userTurn], functionDeclarations: [] }),
      (err) => err instanceof LlmError && err.status === 503,
    );
  });
});
