import { ToolError } from '../utils/errors.js';

export const FALLBACK_REPLY = 'معلش يا فندم، هحوّل حضرتك لحد من زملائي يكمّل معاك.';

const extractText = (parts) =>
  parts
    .filter((p) => typeof p.text === 'string' && !p.thought)
    .map((p) => p.text)
    .join('')
    .trim();

export function createAgent({ llm, systemPrompt, tools, maxSteps = 6, logger = console }) {
  const registry = new Map(tools.map((tool) => [tool.name, tool]));
  const functionDeclarations = tools.map(({ name, description, parameters }) => ({ name, description, parameters }));

  async function execute(call, context) {
    const tool = registry.get(call.name);
    if (!tool) return { error: `Unknown tool: ${call.name}` };

    const parsed = tool.schema.safeParse(call.args ?? {});
    if (!parsed.success) {
      return { error: 'Invalid arguments', details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
    }
    try {
      return await tool.handler(parsed.data, context);
    } catch (err) {
      if (err instanceof ToolError) return { error: err.message };
      logger.error({ tool: call.name, err }, 'tool failed');
      return { error: 'Tool failed. Apologize and hand the conversation to a human agent.' };
    }
  }

  return {
    async run({ history, userText, context }) {
      const newContents = [{ role: 'user', parts: [{ text: userText }] }];
      const session = {};

      for (let step = 0; step < maxSteps; step++) {
        const modelContent = await llm.generate({
          systemInstruction: systemPrompt,
          contents: [...history, ...newContents],
          functionDeclarations,
          session,
        });
        newContents.push({ role: 'model', parts: modelContent.parts });

        const calls = modelContent.parts.filter((p) => p.functionCall).map((p) => p.functionCall);
        if (calls.length === 0) {
          return { reply: extractText(modelContent.parts) || FALLBACK_REPLY, newContents, exhausted: false };
        }

        const responses = [];
        for (const call of calls) {
          const response = await execute(call, context);
          responses.push({ functionResponse: { ...(call.id && { id: call.id }), name: call.name, response } });
        }
        newContents.push({ role: 'user', parts: responses });
      }

      newContents.push({ role: 'model', parts: [{ text: FALLBACK_REPLY }] });
      return { reply: FALLBACK_REPLY, newContents, exhausted: true };
    },
  };
}
