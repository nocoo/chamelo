export function assertLiveResponse(response: Response, payload: unknown, version: string): void {
  if (response.status !== 200) throw new Error('Health endpoint did not return HTTP 200.');
  if (!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')) {
    throw new Error('Health endpoint did not return application/json.');
  }
  const directives = (response.headers.get('cache-control') ?? '')
    .toLowerCase()
    .split(',')
    .map((directive) => directive.trim());
  if (!directives.includes('no-store')) throw new Error('Health endpoint must use no-store.');
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    throw new Error('Health payload must be a JSON object.');
  }
  const health = payload as Record<string, unknown>;
  if (health.status !== 'ok' || health.name !== 'chamelo' || health.version !== version) {
    throw new Error(`Health payload does not identify Chamelo v${version}.`);
  }
}

export function assertLiveJsonResponse(
  response: Response,
  payload: unknown,
  version: string,
): void {
  if (response.status !== 200) throw new Error('Live endpoint did not return HTTP 200.');
  if (
    !/^application\/json\s*;\s*charset=utf-8$/i.test(
      (response.headers.get('content-type') ?? '').trim(),
    )
  ) {
    throw new Error('Live endpoint must return application/json; charset=utf-8.');
  }
  const cacheDirectives = (response.headers.get('cache-control') ?? '')
    .toLowerCase()
    .split(',')
    .map((directive) => directive.trim());
  if (!cacheDirectives.includes('no-store')) throw new Error('Live endpoint must use no-store.');
  const robotsDirectives = (response.headers.get('x-robots-tag') ?? '')
    .toLowerCase()
    .split(',')
    .map((directive) => directive.trim());
  if (!robotsDirectives.includes('noindex')) throw new Error('Live endpoint must use noindex.');
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    throw new Error('Live payload must be a JSON object.');
  }
  const health = payload as Record<string, unknown>;
  const keys = Object.keys(health);
  if (keys.length !== 2 || health.status !== 'ok' || health.version !== version) {
    throw new Error(`Live payload does not match v${version}.`);
  }
}
