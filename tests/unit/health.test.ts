import { describe, expect, it } from 'bun:test';

import { assertLiveJsonResponse, assertLiveResponse } from '../../scripts/lib/health';

const version = '0.2.2';
const payload = { status: 'ok', name: 'chamelo', version };
const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const liveJsonPayload = { status: 'ok', version };
const liveJsonHeaders = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex',
};

describe('production health contract', () => {
  it('accepts the exact release version and uncached JSON', () => {
    expect(() =>
      assertLiveResponse(new Response(null, { headers }), payload, version),
    ).not.toThrow();
  });

  it('accepts case-insensitive content type and multiple cache directives', () => {
    const response = new Response(null, {
      headers: { 'Content-Type': 'Application/JSON', 'Cache-Control': 'max-age=0, No-Store' },
    });
    expect(() => assertLiveResponse(response, payload, version)).not.toThrow();
  });

  it('rejects unsuccessful HTTP responses', () => {
    expect(() =>
      assertLiveResponse(new Response(null, { status: 503, headers }), payload, version),
    ).toThrow('HTTP 200');
  });

  it.each(['text/html', 'application/jsonp', ''])('rejects incorrect content types: %s', (type) => {
    const response = new Response(null, { headers: { ...headers, 'Content-Type': type } });
    expect(() => assertLiveResponse(response, payload, version)).toThrow('application/json');
  });

  it('rejects a missing content type', () => {
    expect(() => assertLiveResponse(new Response(null), payload, version)).toThrow(
      'application/json',
    );
  });

  it.each(['max-age=3600', 'no-cache', ''])('rejects cacheable health responses: %s', (cache) => {
    const response = new Response(null, { headers: { ...headers, 'Cache-Control': cache } });
    expect(() => assertLiveResponse(response, payload, version)).toThrow('no-store');
  });

  it('rejects a missing cache policy', () => {
    const response = new Response(null, { headers: { 'Content-Type': 'application/json' } });
    expect(() => assertLiveResponse(response, payload, version)).toThrow('no-store');
  });

  for (const body of [null, [], 'ok', 1]) {
    it(`rejects non-object payloads: ${JSON.stringify(body)}`, () => {
      expect(() => assertLiveResponse(new Response(null, { headers }), body, version)).toThrow(
        'JSON object',
      );
    });
  }

  it.each([
    {},
    { ...payload, status: 'error' },
    { ...payload, name: 'another-app' },
    { ...payload, version: '0.1.0' },
  ])('rejects incorrect product or version metadata: %j', (body) => {
    expect(() => assertLiveResponse(new Response(null, { headers }), body, version)).toThrow(
      'Chamelo v0.2.2',
    );
  });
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
    ).toThrow('v0.2.2');
  });
});
