import { randomUUID } from 'node:crypto';

export const silentLogger = { error() {}, warn() {}, info() {} };

export const text = (value) => ({ role: 'model', parts: [{ text: value }] });
export const call = (name, args, id) => ({ role: 'model', parts: [{ functionCall: { name, args, ...(id && { id }) } }] });

/** An LLM that replays scripted model contents and records every request it received. */
export function createScriptedLlm(script) {
  const requests = [];
  return {
    requests,
    async generate(request) {
      requests.push(structuredClone(request));
      const next = script.shift();
      if (!next) throw new Error('Scripted LLM ran out of responses');
      if (next instanceof Error) throw next;
      return next;
    },
  };
}

export const MAIDS = [
  { id: randomUUID(), firstName: 'منى', available: true },
  { id: randomUUID(), firstName: 'سارة', available: true },
  { id: randomUUID(), firstName: 'Hana', available: true },
  { id: randomUUID(), firstName: 'Joy', available: false },
];

export function createInMemoryRepositories() {
  const clients = new Map();
  const conversations = new Map();
  const messages = [];
  const leads = [];
  const orders = [];
  const handoffs = [];
  const searches = [];

  return {
    store: { clients, conversations, messages, leads, orders, handoffs, searches },

    maidsRepository: {
      async searchPublicProfiles(query) {
        searches.push(query);
        return MAIDS.filter((m) => m.available).map(({ id, firstName }) => ({ id, firstName }));
      },
      async findAvailableIds(ids) {
        return new Set(MAIDS.filter((m) => m.available && ids.includes(m.id)).map((m) => m.id));
      },
    },

    leadsRepository: {
      async create(lead) {
        const row = { id: randomUUID(), status: 'open', ...lead };
        leads.push(row);
        return { id: row.id, status: row.status };
      },
      async findLatestByConversation(conversationId) {
        return leads.findLast((l) => l.conversationId === conversationId) ?? null;
      },
    },

    ordersRepository: {
      async createPending(order) {
        const row = { id: randomUUID(), status: 'pending_confirmation', ...order };
        orders.push(row);
        return { id: row.id, status: row.status };
      },
    },

    conversationsRepository: {
      async findOrCreateOpen(clientPhone, channel) {
        if (!clients.has(clientPhone)) clients.set(clientPhone, { id: randomUUID(), phone: clientPhone });
        const client = clients.get(clientPhone);
        const open = [...conversations.values()].find((c) => c.clientId === client.id && c.status !== 'closed');
        if (open) return open;
        const conversation = { id: randomUUID(), clientId: client.id, channel, status: 'bot' };
        conversations.set(conversation.id, conversation);
        return conversation;
      },
      async loadRecentContents(conversationId) {
        return messages.filter((m) => m.conversationId === conversationId).map((m) => m.content);
      },
      async appendContents(conversationId, contents) {
        for (const content of contents) messages.push({ conversationId, content: structuredClone(content) });
      },
      async markHandoff(conversationId, reason) {
        conversations.get(conversationId).status = 'handoff';
        handoffs.push({ conversationId, reason });
      },
    },
  };
}
