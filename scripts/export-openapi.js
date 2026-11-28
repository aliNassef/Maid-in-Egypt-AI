// Writes openapi.json for manual import into Apidog, Postman, etc.: npm run docs:export
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { buildOpenApiSpec } from '../src/docs/openapi.js';

const out = new URL('../openapi.json', import.meta.url);
const spec = buildOpenApiSpec({ serverUrl: `http://localhost:${process.env.PORT ?? 3000}` });
await writeFile(out, `${JSON.stringify(spec, null, 2)}\n`, 'utf8');
console.log(`Wrote ${fileURLToPath(out)}`);
