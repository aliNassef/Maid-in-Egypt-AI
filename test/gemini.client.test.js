import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGeminiClient } from '../src/llm/gemini.client.js';
import { LlmError } from '../src/utils/errors.js';

const ok = (content) => new Response(JSON.stringify({ candidates: [{ content }] }), { status: 200 });
const fail = (status) => new Response('{"error":{}}', { status });

function fakeFetch(responses) {
  const calls = [];
  return {
    calls,
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return responses.shift();
    },
  };
}

const request = { systemInstruction: 'sp', contents: [{ role: 'user', parts: [{ text: 'hi' }] }], functionDeclarations: [] };

describe('gemini client', () => {
  it('sends the key in a header, not the URL, and returns the candidate content', async () => {
    const content = { role: 'model', parts: [{ text: 'أهلًا' }] };
    const { calls, fetchImpl } = fakeFetch([ok(content)]);
    const llm = createGeminiClient({ apiKey: 'secret', model: 'gemini-2.5-flash', fetchImpl });

    assert.deepEqual(await llm.generate(request), content);
    assert.doesNotMatch(calls[0].url, /secret/);
    assert.equal(calls[0].init.headers['x-goog-api-key'], 'secret');
    const body = JSON.parse(calls[0].init.body);
    assert.equal(body.systemInstruction.parts[0].text, 'sp');
    assert.deepEqual(body.tools, [{ functionDeclarations: [] }]);
  });

  it('retries 429 and 5xx', async () => {
    const { calls, fetchImpl } = fakeFetch([fail(429), fail(503), ok({ role: 'model', parts: [{ text: 'ok' }] })]);
    const llm = createGeminiClient({ apiKey: 'k', model: 'm', fetchImpl, retryBaseDelayMs: 1 });

    await llm.generate(request);

    assert.equal(calls.length, 3);
  });

  it('does not retry client errors or empty candidates', async () => {
    for (const response of [fail(400), new Response(JSON.stringify({ candidates: [{ finishReason: 'SAFETY' }] }))]) {
      const { calls, fetchImpl } = fakeFetch([response]);
      const llm = createGeminiClient({ apiKey: 'k', model: 'm', fetchImpl, retryBaseDelayMs: 1 });
      await assert.rejects(llm.generate(request), LlmError);
      assert.equal(calls.length, 1);
    }
  });
});
