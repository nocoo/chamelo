import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';

import { version } from '../../package.json';
import {
  legacyLiveRedirectMiddleware,
  liveMiddleware,
  siteMetadata,
} from '../../scripts/site-metadata';

const liveJsonPayload = { status: 'ok', version };
const liveJsonMiddleware = liveMiddleware(JSON.stringify(liveJsonPayload));
const redirectMiddleware = legacyLiveRedirectMiddleware();
const server = createServer((request, response) =>
  liveJsonMiddleware(request, response, () =>
    redirectMiddleware(request, response, () => {
      response.statusCode = 404;
      response.end();
    }),
  ),
);
let origin: string;

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});

describe('local health middleware', () => {
  it('serves /live.json with strict headers and exact static payload', async () => {
    const response = await fetch(`${origin}/live.json?probe=1`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-robots-tag')).toBe('noindex');
    expect(await response.json()).toEqual(liveJsonPayload);
  });
  it('redirects legacy /api/live to /live.json with HTTP 301', async () => {
    const response = await fetch(`${origin}/api/live`, { redirect: 'manual' });
    expect(response.status).toBe(301);
    expect(response.headers.get('location')).toBe('/live.json');
  });
  it('supports HEAD without a body', async () => {
    const response = await fetch(`${origin}/live.json`, { method: 'HEAD' });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('');
  });
  it('rejects writes and does not intercept other paths', async () => {
    const response = await fetch(`${origin}/live.json`, { method: 'POST' });
    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('GET, HEAD');
    expect(await response.json()).toMatchObject({ status: 'error' });
    expect((await fetch(`${origin}/api/live-extra`)).status).toBe(404);
  });
});

describe('static /live.json build artifact, headers, and redirects', () => {
  it('emits live.json matching package.json version without legacy api/live', () => {
    const plugin = siteMetadata(version);
    const emitted: Array<{ fileName: string; source: string }> = [];
    const generateBundle = plugin.generateBundle as unknown as (this: {
      emitFile: (file: { type: string; fileName: string; source: string }) => void;
    }) => void;
    generateBundle.call({
      emitFile(file) {
        emitted.push({ fileName: file.fileName, source: file.source });
      },
    });
    const liveJson = emitted.find((file) => file.fileName === 'live.json');
    const apiLive = emitted.find((file) => file.fileName === 'api/live');
    expect(liveJson).toBeDefined();
    expect(apiLive).toBeUndefined();
    expect(Buffer.byteLength(liveJson!.source, 'utf8')).toBeLessThanOrEqual(4096);
    expect(JSON.parse(liveJson!.source)).toEqual({ status: 'ok', version });
  });

  it('declares /live.json static asset headers and /api/live 301 redirect', () => {
    const headersFile = readFileSync(resolve(import.meta.dirname, '../../public/_headers'), 'utf8');
    expect(headersFile).toMatch(
      /\/live\.json\n\s+Content-Type: application\/json; charset=utf-8\n\s+Cache-Control: no-store\n\s+X-Robots-Tag: noindex/,
    );
    expect(headersFile).not.toContain('/api/live');
    const redirectsFile = readFileSync(
      resolve(import.meta.dirname, '../../public/_redirects'),
      'utf8',
    );
    expect(redirectsFile).toMatch(/^\/api\/live\s+\/live\.json\s+301$/m);
  });
});
