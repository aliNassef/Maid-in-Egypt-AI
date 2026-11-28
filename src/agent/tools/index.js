import { createLeadTool } from './create-lead.tool.js';
import { createPendingOrderTool } from './create-pending-order.tool.js';
import { handoffTool } from './handoff.tool.js';
import { searchMaidsTool } from './search-maids.tool.js';

export function createTools(repositories) {
  return [
    searchMaidsTool(repositories),
    createLeadTool(repositories),
    createPendingOrderTool(repositories),
    handoffTool(repositories),
  ];
}
