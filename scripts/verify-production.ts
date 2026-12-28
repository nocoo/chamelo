import { readFile } from 'node:fs/promises';

import manifest from '../package.json' with { type: 'json' };
import { assertLegacyLiveRedirect, assertLiveJsonResponse } from './lib/health.ts';

const origin = 'https://chamelo.hexly.ai';

function request(pathname: string, redirect: RequestRedirect = 'error'): Promise<Response> {
  return fetch(new URL(pathname, origin), {
    headers: { 'Cache-Control': 'no-cache' },
    redirect,
    signal: AbortSignal.timeout(15_000),
  });
}

async function main() {
  const expectedIndex = await readFile(
    new URL('../.cloudflare/output/v1/workers/default/assets/index.html', import.meta.url),
    'utf8',
  );
  const [liveJson, legacyLive, page] = await Promise.all([
    request('/live.json'),
    request('/api/live', 'manual'),
    request('/'),
  ]);
  const liveJsonRaw = await liveJson.text();
  if (Buffer.byteLength(liveJsonRaw, 'utf8') > 4096) {
    throw new Error('/live.json response exceeds 4096 bytes.');
  }
  assertLiveJsonResponse(liveJson, JSON.parse(liveJsonRaw), manifest.version);
  assertLegacyLiveRedirect(legacyLive);
  if (page.status !== 200 || !page.headers.get('content-type')?.includes('text/html')) {
    throw new Error('The production page did not return HTML with HTTP 200.');
  }
  if ((await page.text()).trim() !== expectedIndex.trim()) {
    throw new Error('The deployed page differs from the proven local build.');
  }
  const entry = expectedIndex.match(/src="(\/assets\/[^"<>]+\.js)"/)?.[1];
  if (!entry) throw new Error('The build has no same-origin JavaScript entry.');
  const asset = await request(entry);
  if (asset.status !== 200) throw new Error('The production JavaScript entry is unavailable.');
  const expectedScript = await readFile(
    new URL(`../.cloudflare/output/v1/workers/default/assets${entry}`, import.meta.url),
  );
  if (!expectedScript.equals(Buffer.from(await asset.arrayBuffer()))) {
    throw new Error('The deployed JavaScript differs from the proven local build.');
  }
  console.log(`线上核验通过：Chamelo v${manifest.version}，健康接口、页面与脚本均匹配本次构建。`);
}

try {
  await main();
} catch (error) {
  console.error(`线上核验失败：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
