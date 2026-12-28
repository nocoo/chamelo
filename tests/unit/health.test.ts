import { describe, expect, it } from 'bun:test';

import { assertLegacyLiveRedirect, assertLiveJsonResponse } from '../../scripts/lib/health';

const version = '0.2.7';
const liveJsonPayload = { status: 'ok', version };
const liveJsonHeaders = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex',
};

describe('legacy /api/live redirect contract', () => {
  it('accepts HTTP 301 redirecting to /live.json', () => {
    expect(() =>
      assertLegacyLiveRedirect(
        new Response(null, { status: 301, headers: { Location: '/live.json' } }),
      ),
    ).not.toThrow();
    expect(() =>
      assertLegacyLiveRedirect(
        new Response(null, {
          status: 301,
          headers: { Location: 'https://chamelo.hexly.ai/live.json' },
        }),
      ),
    ).not.toThrow();
  });

  it('rejects non-301 status codes', () => {
    expect(() =>
      assertLegacyLiveRedirect(
        new Response(null, { status: 200, headers: { Location: '/live.json' } }),
      ),
    ).toThrow('HTTP 301');
  });

  it.each(['', '/index.html', 'https://chamelo.hexly.ai/api/live'])(
    'rejects invalid redirect location: %s',
    (location) => {
      const headers: Record<string, string> = location ? { Location: location } : {};
      expect(() => assertLegacyLiveRedirect(new Response(null, { status: 301, headers }))).toThrow(
        '/live.json',
      );
    },
  );
});

describe('static /live.json health contract', () => {
  it('accepts exact status, version, and required headers', () => {
    expect(() =>
      assertLiveJsonResponse(
        new Response(null, { headers: liveJsonHeaders }),
        liveJsonPayload,
        version,
      ),
    ).not.toThrow();
  });

  it('rejects non-200 responses', () => {
    expect(() =>
      assertLiveJsonResponse(
        new Response(null, { status: 503, headers: liveJsonHeaders }),
        liveJsonPayload,
        version,
      ),
    ).toThrow('HTTP 200');
  });

  it.each(['application/json', 'text/html', ''])(
    'rejects content type without utf-8 charset: %s',
    (type) => {
      const response = new Response(null, {
        headers: { ...liveJsonHeaders, 'Content-Type': type },
      });
      expect(() => assertLiveJsonResponse(response, liveJsonPayload, version)).toThrow(
        'charset=utf-8',
      );
    },
  );

  it('rejects missing no-store cache directive', () => {
    const response = new Response(null, {
      headers: { ...liveJsonHeaders, 'Cache-Control': 'no-cache' },
    });
    expect(() => assertLiveJsonResponse(response, liveJsonPayload, version)).toThrow('no-store');
  });

  it('rejects missing noindex robots directive', () => {
    const response = new Response(null, {
      headers: { 'Content-Type': liveJsonHeaders['Content-Type'], 'Cache-Control': 'no-store' },
    });
    expect(() => assertLiveJsonResponse(response, liveJsonPayload, version)).toThrow('noindex');
  });

  for (const body of [null, [], 'ok', 1]) {
    it(`rejects non-object /live.json payloads: ${JSON.stringify(body)}`, () => {
      expect(() =>
        assertLiveJsonResponse(new Response(null, { headers: liveJsonHeaders }), body, version),
      ).toThrow('JSON object');
    });
  }

  it.each([
    {},
    { status: 'degraded', version },
    { status: 'ok', version: '0.1.0' },
    { status: 'ok', version, name: 'chamelo' },
  ])('rejects invalid /live.json payloads: %j', (body) => {
    expect(() =>
      assertLiveJsonResponse(new Response(null, { headers: liveJsonHeaders }), body, version),
    ).toThrow(`v${version}`);
  });
});
