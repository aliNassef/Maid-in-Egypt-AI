import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildImportRequest } from '../scripts/apidog-push.js';
import { buildOpenApiSpec } from '../src/docs/openapi.js';

describe('Apidog push', () => {
  it('sends the spec as a JSON string with the required Apidog headers', () => {
    const spec = buildOpenApiSpec();
    const { url, init } = buildImportRequest({ spec, projectId: '123456', token: 'APS-test' });

    assert.equal(url, 'https://api.apidog.com/v1/projects/123456/import-openapi');
    assert.equal(init.method, 'POST');
    assert.equal(init.headers.Authorization, 'Bearer APS-test');
    assert.equal(init.headers['X-Apidog-Api-Version'], '2024-03-28');

    const body = JSON.parse(init.body);
    assert.deepEqual(JSON.parse(body.input), spec);
    assert.equal(body.options.deleteUnmatchedResources, false);
  });
});
