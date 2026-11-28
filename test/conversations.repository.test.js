import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createConversationsRepository } from '../src/repositories/conversations.repository.js';

const userText = (t) => ({ role: 'user', parts: [{ text: t }] });
const modelText = (t) => ({ role: 'model', parts: [{ text: t }] });
const modelCall = { role: 'model', parts: [{ functionCall: { name: 'search_maids', args: {} } }] };
const toolResult = { role: 'user', parts: [{ functionResponse: { name: 'search_maids', response: {} } }] };

function fakePrisma(contentsOldestFirst) {
  return {
    message: {
      async findMany({ take }) {
        return contentsOldestFirst.slice(-take).reverse().map((content) => ({ content }));
      },
    },
  };
}

describe('loadRecentContents', () => {
  it('returns contents oldest first', async () => {
    const all = [userText('a'), modelText('b'), userText('c'), modelText('d')];
    const repo = createConversationsRepository(fakePrisma(all));
    assert.deepEqual(await repo.loadRecentContents('c1', 10), all);
  });

  it('never starts the window on a tool result', async () => {
    const all = [userText('a'), modelCall, toolResult, modelText('b'), userText('c'), modelText('d')];
    const repo = createConversationsRepository(fakePrisma(all));

    const window = await repo.loadRecentContents('c1', 4);

    assert.deepEqual(window, [userText('c'), modelText('d')]);
  });
});
