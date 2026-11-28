import { createAgent } from './agent/agent.js';
import { SYSTEM_PROMPT } from './agent/system-prompt.js';
import { createTools } from './agent/tools/index.js';
import { createApp } from './app.js';
import { createPrismaClient } from './db/prisma.js';
import { createGeminiClient } from './llm/gemini.client.js';
import { createConversationsRepository } from './repositories/conversations.repository.js';
import { createLeadsRepository } from './repositories/leads.repository.js';
import { createMaidsRepository } from './repositories/maids.repository.js';
import { createOrdersRepository } from './repositories/orders.repository.js';
import { createChatService } from './services/chat.service.js';

export function buildContainer(env, { logger = console } = {}) {
  const prisma = createPrismaClient();
  const repositories = {
    maidsRepository: createMaidsRepository(prisma),
    leadsRepository: createLeadsRepository(prisma),
    ordersRepository: createOrdersRepository(prisma),
    conversationsRepository: createConversationsRepository(prisma),
  };

  const llm = createGeminiClient({
    apiKey: env.GEMINI_API_KEY,
    model: env.GEMINI_MODEL,
    fallbackModels: env.GEMINI_FALLBACK_MODELS,
    logger,
  });
  const agent = createAgent({ llm, systemPrompt: SYSTEM_PROMPT, tools: createTools(repositories), maxSteps: env.AGENT_MAX_STEPS, logger });
  const chatService = createChatService({ agent, conversationsRepository: repositories.conversationsRepository });
  const app = createApp({ chatService, apiKey: env.API_KEY, docs: env.NODE_ENV !== 'production', logger });

  return { app, prisma };
}
