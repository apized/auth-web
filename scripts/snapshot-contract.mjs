#!/usr/bin/env node
/*
 * Snapshots the OpenAPI document a running Apized server serves into the committed
 * contract artifact, so regeneration and CI drift checks do not depend on a live host.
 *
 * Usage: node scripts/snapshot-contract.mjs [server-url] [output-path]
 *   server-url   default: https://auth-server.mooglest.dev  (bootstrap is followed)
 *   output-path  default: contract/auth-openapi.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parse } from 'yaml';

const server = (process.argv[2] || process.env.APIZED_CONTRACT_URL || 'https://auth-server.mooglest.dev').replace(/\/+$/, '');
const output = process.argv[3] || 'contract/auth-openapi.json';

const load = async (url) => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${url} returned ${response.status} ${response.statusText}`);
  }
  return response.text();
};

// The Swagger UI bootstrap names the document it loads, e.g.
//   url: contextPath + '/swagger/auth-api-0.0.1.yml'
// Resolve it rather than guessing the file name, so a version bump does not break this script.
const documentUrl = async () => {
  const bootstrap = await load(`${server}/swagger-ui/`);
  const match = bootstrap.match(/url:\s*contextPath\s*\+\s*['"]([^'"]+)['"]/);
  if (!match) {
    throw new Error(`Could not find a document reference in ${server}/swagger-ui/`);
  }
  return `${server}${match[1]}`;
};

const url = await documentUrl();
const source = await load(url);

const document = url.endsWith('.json') ? JSON.parse(source) : parse(source);
if (!document || !document.paths) {
  throw new Error(`${url} does not look like an OpenAPI document`);
}

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, `${JSON.stringify(document, null, 2)}\n`);

console.log(`snapshot ${url} (${Object.keys(document.paths).length} paths) -> ${output}`);
