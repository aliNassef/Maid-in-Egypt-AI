import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { createPendingOrderTool } from '../src/agent/tools/create-pending-order.tool.js';
import { searchMaidsTool } from '../src/agent/tools/search-maids.tool.js';
import { ToolError } from '../src/utils/errors.js';
import { MAIDS, createInMemoryRepositories } from './helpers/fakes.js';

const context = { conversationId: 'conv-1', clientId: 'client-1', state: { handedOff: false } };
const [mona, sara, hana, joy] = MAIDS;

describe('search_maids', () => {
  it('maps tool arguments to the repository query', async () => {
    const repos = createInMemoryRepositories();
    const tool = searchMaidsTool(repos);
    const args = tool.schema.parse({ service: 'cleaning', stay_type: 'stay_out', area: 'مدينة نصر', max_salary_egp: 10000 });

    const result = await tool.handler(args, context);

    assert.equal(result.count, 3);
    assert.deepEqual(repos.store.searches[0], {
      service: 'cleaning', stayType: 'stay_out', area: 'مدينة نصر', languages: [], maxSalaryEgp: 10000, nationality: null,
    });
  });

  it('rejects services and nationalities outside the catalog', () => {
    const { schema } = searchMaidsTool(createInMemoryRepositories());
    assert.equal(schema.safeParse({ service: 'gardening', stay_type: 'stay_in', area: 'المعادي' }).success, false);
    assert.equal(schema.safeParse({ service: 'cleaning', stay_type: 'stay_in', area: 'المعادي', nationality: 'XX' }).success, false);
  });
});

describe('create_pending_order', () => {
  it('requires exactly 3 unique maid ids', () => {
    const { schema } = createPendingOrderTool(createInMemoryRepositories());
    assert.equal(schema.safeParse({ maid_ids: [mona.id, sara.id] }).success, false);
    assert.equal(schema.safeParse({ maid_ids: [mona.id, mona.id, sara.id] }).success, false);
    assert.equal(schema.safeParse({ maid_ids: ['not-a-uuid', sara.id, hana.id] }).success, false);
    assert.equal(schema.safeParse({ maid_ids: [mona.id, sara.id, hana.id] }).success, true);
  });

  it('fails when no lead exists for the conversation', async () => {
    const tool = createPendingOrderTool(createInMemoryRepositories());
    await assert.rejects(tool.handler({ maid_ids: [mona.id, sara.id, hana.id] }, context), ToolError);
  });

  it('fails when a chosen maid is no longer available', async () => {
    const repos = createInMemoryRepositories();
    await repos.leadsRepository.create({ conversationId: context.conversationId });
    const tool = createPendingOrderTool(repos);

    await assert.rejects(tool.handler({ maid_ids: [mona.id, sara.id, joy.id] }, context), (err) => {
      assert.ok(err instanceof ToolError);
      assert.match(err.message, new RegExp(joy.id));
      return true;
    });
    assert.equal(repos.store.orders.length, 0);
  });

  it('creates the order with the choices in the client’s order', async () => {
    const repos = createInMemoryRepositories();
    const lead = await repos.leadsRepository.create({ conversationId: context.conversationId });
    const tool = createPendingOrderTool(repos);

    const result = await tool.handler({ maid_ids: [hana.id, mona.id, sara.id] }, context);

    assert.equal(result.status, 'pending_confirmation');
    assert.deepEqual(repos.store.orders[0].maidIds, [hana.id, mona.id, sara.id]);
    assert.equal(repos.store.orders[0].leadId, lead.id);
  });

  it('ignores a lead from another conversation', async () => {
    const repos = createInMemoryRepositories();
    await repos.leadsRepository.create({ conversationId: randomUUID() });
    const tool = createPendingOrderTool(repos);
    await assert.rejects(tool.handler({ maid_ids: [mona.id, sara.id, hana.id] }, context), ToolError);
  });
});
