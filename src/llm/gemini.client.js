import { LlmError } from '../utils/errors.js';
import { withRetry } from '../utils/retry.js';

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

const isRetryable = (err) => err.name === 'TimeoutError' || (err instanceof LlmError && err.retryable);

export function createGeminiClient({
  apiKey,
  model,
  fallbackModels = [],
  fetchImpl = fetch,
  timeoutMs = 30_000,
  maxAttempts = 3,
  retryBaseDelayMs = 500,
  logger = console,
}) {
  const models = [model, ...fallbackModels.filter((m) => m !== model)];
  // Which model produced each parts array this client returned. Gemini 3 validates thought signatures on the
  // current turn's function calls, and a signature from one model is meaningless to another.
  const producedBy = new WeakMap();

  const forModel = (contents, modelName) =>
    contents.map((content) => {
      const origin = producedBy.get(content.parts);
      if (!origin || origin === modelName) return content;
      return { ...content, parts: content.parts.map(({ thoughtSignature, ...part }) => part) };
    });

  async function callOnce(modelName, body) {
    const res = await fetchImpl(`${BASE_URL}/models/${encodeURIComponent(modelName)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    if (!res.ok) throw new LlmError(res.status, text);

    const candidate = JSON.parse(text).candidates?.[0];
    if (!candidate?.content?.parts?.length) {
      throw new LlmError(502, `No content, finishReason=${candidate?.finishReason ?? 'unknown'}`, { retryable: false });
    }
    return candidate.content;
  }

  return {
    /**
     * `session` is one object per agent turn: once a fallback model answers, the rest of the turn stays on it,
     * so every function call in the turn carries a signature from the model that reads it.
     */
    async generate({ systemInstruction, contents, functionDeclarations, session = {} }) {
      const base = {
        systemInstruction: { parts: [{ text: systemInstruction }] },
        tools: [{ functionDeclarations }],
        generationConfig: { temperature: 0.3 },
      };

      let lastError;
      for (let index = session.modelIndex ?? 0; index < models.length; index++) {
        const modelName = models.at(index);
        const body = { ...base, contents: forModel(contents, modelName) };
        try {
          const content = await withRetry(() => callOnce(modelName, body), { maxAttempts, isRetryable, baseDelayMs: retryBaseDelayMs });
          producedBy.set(content.parts, modelName);
          session.modelIndex = index;
          return content;
        } catch (err) {
          if (!isRetryable(err)) throw err;
          lastError = err;
          const next = models.at(index + 1);
          if (next) logger.warn?.(`Gemini model ${modelName} unavailable (${err.status ?? err.name}), falling back to ${next}`);
        }
      }
      throw lastError;
    },
  };
}
