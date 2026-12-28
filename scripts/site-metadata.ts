import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { Connect, Plugin } from 'vite';

import { parseVersion } from './lib/versioning.ts';

export function liveMiddleware(
  body: string,
  pathname = '/api/live',
  extraHeaders: Record<string, string> = {},
): Connect.NextHandleFunction {
  return (request, response, next) => {
    if (request.url?.split('?')[0] !== pathname) return next();
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    for (const [header, value] of Object.entries(extraHeaders)) {
      response.setHeader(header, value);
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.statusCode = 405;
      response.setHeader('Allow', 'GET, HEAD');
      response.end(JSON.stringify({ status: 'error', error: 'method_not_allowed' }));
      return;
    }
    response.end(request.method === 'HEAD' ? undefined : body);
  };
}

export function siteMetadata(version: string): Plugin {
  parseVersion(version);
  const apiLiveBody = `${JSON.stringify({ status: 'ok', version, name: 'chamelo' })}\n`;
  const liveJsonBody = `${JSON.stringify({ status: 'ok', version })}\n`;
  const liveJsonHeaders = { 'X-Robots-Tag': 'noindex' };
  return {
    name: 'chamelo-site-metadata',
    config: () => ({ define: { __APP_VERSION__: JSON.stringify(version) } }),
    configureServer(server) {
      server.middlewares.use(liveMiddleware(apiLiveBody, '/api/live'));
      server.middlewares.use(liveMiddleware(liveJsonBody, '/live.json', liveJsonHeaders));
    },
    configurePreviewServer(server) {
      const assetsDir = resolve(server.config.root, '.cloudflare/output/v1/workers/default/assets');
      const apiArtifact = readFileSync(resolve(assetsDir, 'api/live'), 'utf8');
      const liveJsonArtifact = readFileSync(resolve(assetsDir, 'live.json'), 'utf8');
      server.middlewares.use(liveMiddleware(apiArtifact, '/api/live'));
      server.middlewares.use(liveMiddleware(liveJsonArtifact, '/live.json', liveJsonHeaders));
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'api/live', source: apiLiveBody });
      this.emitFile({ type: 'asset', fileName: 'live.json', source: liveJsonBody });
    },
  };
}
