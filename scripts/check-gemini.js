// Finds out why Gemini calls fail: key, model name, quota, or the tool definitions.
import { createTools } from '../src/agent/tools/index.js';

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const apiKey = process.env.GEMINI_API_KEY?.trim();
const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

const unusedRepository = new Proxy({}, { get: () => async () => { throw new Error('not used'); } });
const functionDeclarations = createTools({
  maidsRepository: unusedRepository,
  leadsRepository: unusedRepository,
  ordersRepository: unusedRepository,
  conversationsRepository: unusedRepository,
}).map(({ name, description, parameters }) => ({ name, description, parameters }));

async function call(path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    ...(body && { body: JSON.stringify(body) }),
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { raw: text.slice(0, 300) }; }
  return { status: res.status, json };
}

const reason = ({ status, json }) => `HTTP ${status}: ${json.error?.status ?? ''} ${json.error?.message ?? JSON.stringify(json).slice(0, 300)}`;

function stop(message, hint) {
  console.log(`FAIL  ${message}`);
  if (hint) console.log(`      ${hint}`);
  process.exit(1);
}

if (!apiKey) stop('GEMINI_API_KEY is empty in .env', 'Paste the key from https://aistudio.google.com/apikey after GEMINI_API_KEY=');
console.log(`Key length ${apiKey.length}, model "${model}"\n`);

const list = await call('/models?pageSize=1000');
if (list.status !== 200) {
  stop(`the API key was rejected (${reason(list)})`, 'Create a new key in AI Studio (https://aistudio.google.com/apikey) and put it in .env.');
}
console.log('PASS  API key accepted');

const usable = list.json.models
  .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
  .map((m) => m.name.replace('models/', ''));
if (!usable.includes(model)) {
  const flash = usable.filter((name) => name.includes('flash')).slice(0, 8);
  stop(`model "${model}" is not available for this key`, `Set GEMINI_MODEL in .env to one of: ${flash.join(', ') || usable.slice(0, 8).join(', ')}`);
}
console.log(`PASS  model "${model}" is available`);

const ping = (name) => call(`/models/${name}:generateContent`, { contents: [{ role: 'user', parts: [{ text: 'قول أهلًا في كلمة واحدة' }] }] });

const plain = await ping(model);
if (plain.status === 503 || plain.status === 429) {
  console.log(`FAIL  "${model}" is busy or out of quota right now (${reason(plain)})`);
  console.log('      Trying other flash models with your key...\n');
  const candidates = usable.filter((name) => name !== model && name.includes('flash') && !/(image|tts|audio|live|embedding)/.test(name)).slice(0, 5);
  const working = [];
  for (const name of candidates) {
    const result = await ping(name);
    console.log(`      ${result.status === 200 ? 'works ' : 'fails '} ${name}${result.status === 200 ? '' : `  (${result.status})`}`);
    if (result.status === 200) working.push(name);
  }
  if (working.length === 0) stop('no alternative model answered', 'Google is overloaded or your daily quota is used up. Try again later.');
  console.log(`\nPut this in .env, then run this check again:\nGEMINI_MODEL=${working[0]}\nGEMINI_FALLBACK_MODELS=${[...working.slice(1), model].join(',')}`);
  process.exit(1);
}
if (plain.status !== 200) stop(`simple request failed (${reason(plain)})`, 'Google rejected a simple request; the message above says why.');
console.log(`PASS  simple request: "${plain.json.candidates?.[0]?.content?.parts?.[0]?.text?.trim()}"`);

const withTools = await call(`/models/${model}:generateContent`, {
  systemInstruction: { parts: [{ text: 'أنت مساعد مبيعات.' }] },
  contents: [{ role: 'user', parts: [{ text: 'عايزة عاملة نظافة بدون مبيت في مدينة نصر' }] }],
  tools: [{ functionDeclarations }],
});
if (withTools.status !== 200) {
  stop(`request with the agent's tools failed (${reason(withTools)})`, 'Send this message to Claude: the tool definitions need a fix.');
}
const part = withTools.json.candidates?.[0]?.content?.parts?.find((p) => p.functionCall || p.text);
console.log(`PASS  request with tools: ${part?.functionCall ? `model called ${part.functionCall.name}` : 'model answered with text'}`);
console.log('\nGemini works. If the server still returns 503, restart it so it reloads .env, and check its terminal for "LLM unavailable".');
