import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { z } from 'zod';
import { FALLBACK_REPLY, createAgent } from '../src/agent/agent.js';
import { ToolError } from '../src/utils/errors.js';
import { call, createScriptedLlm, silentLogger, text } from './helpers/fakes.js';

const echoTool = (handler = async (args) => ({ echoed: args.value })) => ({
  name: 'echo',
  description: 'echo',
  parameters: { type: 'object', properties: { value: { type: 'string' } }, required: ['value'] },
  schema: z.object({ value: z.string() }),
  handler,
});

const context = () => ({ conversationId: 'c1', clientId: 'k1', clientPhone: '01012345678', state: { handedOff: false } });

describe('agent', () => {
  it('returns the model text when there is no tool call', async () => {
    const llm = createScriptedLlm([text('أهلًا بحضرتك')]);
    const agent = createAgent({ llm, systemPrompt: 'sp', tools: [echoTool()], logger: silentLogger });

    const result = await agent.run({ history: [], userText: 'السلام عليكم', context: context() });

    assert.equal(result.reply, 'أهلًا بحضرتك');
    assert.equal(result.exhausted, false);
    assert.deepEqual(result.newContents.map((c) => c.role), ['user', 'model']);
    assert.equal(llm.requests[0].systemInstruction, 'sp');
    assert.deepEqual(llm.requests[0].functionDeclarations.map((d) => d.name), ['echo']);
  });

  it('runs a tool, sends the result back with the call id, then returns the final text', async () => {
    const llm = createScriptedLlm([call('echo', { value: 'hi' }, 'call-1'), text('done')]);
    const agent = createAgent({ llm, systemPrompt: 'sp', tools: [echoTool()], logger: silentLogger });

    const result = await agent.run({ history: [], userText: 'x', context: context() });

    assert.equal(result.reply, 'done');
    const toolTurn = result.newContents[2];
    assert.equal(toolTurn.role, 'user');
    assert.deepEqual(toolTurn.parts[0].functionResponse, { id: 'call-1', name: 'echo', response: { echoed: 'hi' } });
    assert.equal(llm.requests[1].contents.length, 3);
  });

  it('rejects invalid arguments without calling the handler', async () => {
    let called = false;
    const tool = echoTool(async () => { called = true; return {}; });
    const llm = createScriptedLlm([call('echo', { value: 42 }), text('ok')]);
    const agent = createAgent({ llm, systemPrompt: 'sp', tools: [tool], logger: silentLogger });

    const result = await agent.run({ history: [], userText: 'x', context: context() });

    assert.equal(called, false);
    assert.equal(result.newContents[2].parts[0].functionResponse.response.error, 'Invalid arguments');
  });

  it('reports unknown tools back to the model', async () => {
    const llm = createScriptedLlm([call('drop_tables', {}), text('ok')]);
    const agent = createAgent({ llm, systemPrompt: 'sp', tools: [echoTool()], logger: silentLogger });

    const result = await agent.run({ history: [], userText: 'x', context: context() });

    assert.match(result.newContents[2].parts[0].functionResponse.response.error, /Unknown tool/);
  });

  it('passes ToolError messages through but hides unexpected errors', async () => {
    const failing = (err) => echoTool(async () => { throw err; });
    for (const [err, expected] of [[new ToolError('No lead yet'), 'No lead yet'], [new Error('db password=secret'), /hand the conversation/]]) {
      const llm = createScriptedLlm([call('echo', { value: 'x' }), text('ok')]);
      const agent = createAgent({ llm, systemPrompt: 'sp', tools: [failing(err)], logger: silentLogger });
      const result = await agent.run({ history: [], userText: 'x', context: context() });
      const { error } = result.newContents[2].parts[0].functionResponse.response;
      if (typeof expected === 'string') assert.equal(error, expected);
      else assert.match(error, expected);
      assert.doesNotMatch(error, /secret/);
    }
  });

  it('stops after maxSteps and ends the turn with a model message', async () => {
    const llm = createScriptedLlm([call('echo', { value: '1' }), call('echo', { value: '2' })]);
    const agent = createAgent({ llm, systemPrompt: 'sp', tools: [echoTool()], maxSteps: 2, logger: silentLogger });

    const result = await agent.run({ history: [], userText: 'x', context: context() });

    assert.equal(result.exhausted, true);
    assert.equal(result.reply, FALLBACK_REPLY);
    assert.equal(result.newContents.at(-1).role, 'model');
  });

  it('ignores thought parts when building the reply', async () => {
    const llm = createScriptedLlm([{ role: 'model', parts: [{ text: 'thinking...', thought: true }, { text: 'الرد' }] }]);
    const agent = createAgent({ llm, systemPrompt: 'sp', tools: [], logger: silentLogger });

    const result = await agent.run({ history: [], userText: 'x', context: context() });

    assert.equal(result.reply, 'الرد');
  });
});
