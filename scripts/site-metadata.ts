import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import type { Connect, Plugin } from 'vite';

import { parseVersion } from './lib/versioning.ts';

export function liveMiddleware(
  body: string,
  pathname = '/live.json',
  extraHeaders: Record<string, string> = { 'X-Robots-Tag': 'noindex' },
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

export function legacyLiveRedirectMiddleware(): Connect.NextHandleFunction {
  return (request, response, next) => {
    if (request.url?.split('?')[0] !== '/api/live') return next();
    response.statusCode = 301;
    response.setHeader('Location', '/live.json');
    response.end();
  };
}

export function siteMetadata(version: string): Plugin {
  parseVersion(version);
  const liveJsonBody = `${JSON.stringify({ status: 'ok', version })}\n`;
  return {
    name: 'chamelo-site-metadata',
    config: () => ({ define: { __APP_VERSION__: JSON.stringify(version) } }),
    configureServer(server) {
      server.middlewares.use(liveMiddleware(liveJsonBody));
      server.middlewares.use(legacyLiveRedirectMiddleware());
    },
    configurePreviewServer(server) {
      const assetsDir = resolve(server.config.root, '.cloudflare/output/v1/workers/default/assets');
      const liveJsonArtifact = readFileSync(resolve(assetsDir, 'live.json'), 'utf8');
      server.middlewares.use(liveMiddleware(liveJsonArtifact));
      server.middlewares.use(legacyLiveRedirectMiddleware());
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'live.json', source: liveJsonBody });
    },
  };
}
