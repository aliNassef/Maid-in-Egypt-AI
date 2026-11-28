// Pushes the OpenAPI spec into an Apidog project: npm run apidog:push
// Needs in .env:
//   APIDOG_ACCESS_TOKEN  Apidog → avatar → Account Settings → API Access Token (the whole token, APS- prefix included)
//   APIDOG_PROJECT_ID    Apidog → Project Settings → Basic Settings → Project ID
// Optional: APIDOG_BASE_URL=https://api.eu.apidog.com for EU accounts.
import { pathToFileURL } from 'node:url';
import { buildOpenApiSpec } from '../src/docs/openapi.js';

export function buildImportRequest({ spec, projectId, token, baseUrl = 'https://api.apidog.com' }) {
  return {
    url: `${baseUrl}/v1/projects/${encodeURIComponent(projectId)}/import-openapi`,
    init: {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Apidog-Api-Version': '2024-03-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        input: JSON.stringify(spec),
        // Merge into what is already in Apidog; never delete endpoints that are missing from the spec.
        options: { endpointOverwriteBehavior: 'AUTO_MERGE', schemaOverwriteBehavior: 'AUTO_MERGE', deleteUnmatchedResources: false },
      }),
    },
  };
}

async function main() {
  const { APIDOG_ACCESS_TOKEN: token, APIDOG_PROJECT_ID: projectId, APIDOG_BASE_URL: baseUrl, PORT = '3000' } = process.env;
  if (!token || !projectId) {
    console.error('Set APIDOG_ACCESS_TOKEN and APIDOG_PROJECT_ID in .env first (see the top of scripts/apidog-push.js).');
    process.exit(1);
  }

  const spec = buildOpenApiSpec({ serverUrl: `http://localhost:${PORT}` });
  const { url, init } = buildImportRequest({ spec, projectId, token, baseUrl });
  const res = await fetch(url, init);
  const body = await res.json().catch(() => null);

  if (!res.ok || !body?.data) {
    console.error(`Apidog import failed (HTTP ${res.status}):`, JSON.stringify(body));
    process.exit(1);
  }

  const { counters = {}, errors = [] } = body.data;
  console.log(
    `Apidog project ${projectId}: endpoints ${counters.endpointCreated ?? 0} created, ${counters.endpointUpdated ?? 0} updated, ` +
      `${counters.endpointFailed ?? 0} failed; schemas ${counters.schemaCreated ?? 0} created, ${counters.schemaUpdated ?? 0} updated, ${counters.schemaFailed ?? 0} failed.`,
  );
  if (errors.length) {
    console.error('Apidog reported errors:', JSON.stringify(errors, null, 2));
    process.exit(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
