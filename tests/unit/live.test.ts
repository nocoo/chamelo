import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';

import { version } from '../../package.json';
import { liveMiddleware, siteMetadata } from '../../scripts/site-metadata';

const payload = { status: 'ok', version, name: 'chamelo' };
const liveJsonPayload = { status: 'ok', version };
const apiMiddleware = liveMiddleware(JSON.stringify(payload), '/api/live');
const liveJsonMiddleware = liveMiddleware(JSON.stringify(liveJsonPayload), '/live.json', {
  'X-Robots-Tag': 'noindex',
});
const server = createServer((request, response) =>
  apiMiddleware(request, response, () =>
    liveJsonMiddleware(request, response, () => {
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
  it('returns anonymous uncached JSON with the manifest version', async () => {
    const response = await fetch(`${origin}/api/live?probe=1`);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(await response.json()).toEqual(payload);
  });
  it('serves /live.json with strict headers and exact static payload', async () => {
    const response = await fetch(`${origin}/live.json?probe=1`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-robots-tag')).toBe('noindex');
    expect(await response.json()).toEqual(liveJsonPayload);
  });
  it('supports HEAD without a body', async () => {
    const response = await fetch(`${origin}/api/live`, { method: 'HEAD' });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('');
  });
  it('rejects writes and does not intercept other paths', async () => {
    const response = await fetch(`${origin}/api/live`, { method: 'POST' });
    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('GET, HEAD');
    expect(await response.json()).toMatchObject({ status: 'error' });
    expect((await fetch(`${origin}/api/live-extra`)).status).toBe(404);
  });
});

describe('static /live.json build artifact and headers', () => {
  it('emits both api/live and live.json matching package.json version', () => {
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
    expect(apiLive).toBeDefined();
    expect(Buffer.byteLength(liveJson!.source, 'utf8')).toBeLessThanOrEqual(4096);
    expect(JSON.parse(liveJson!.source)).toEqual({ status: 'ok', version });
    expect(JSON.parse(apiLive!.source)).toEqual({ status: 'ok', version, name: 'chamelo' });
  });

  it('declares /live.json static asset headers in public/_headers', () => {
    const headersFile = readFileSync(resolve(import.meta.dirname, '../../public/_headers'), 'utf8');
    expect(headersFile).toMatch(
      /\/live\.json\n\s+Content-Type: application\/json; charset=utf-8\n\s+Cache-Control: no-store\n\s+X-Robots-Tag: noindex/,
    );
  });
});
