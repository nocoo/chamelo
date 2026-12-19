import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import manifest from './package.json' with { type: 'json' };
import { siteMetadata } from './scripts/site-metadata.ts';

export default defineConfig({
  plugins: [react(), siteMetadata(manifest.version), cloudflare()],
  server: {
    host: '127.0.0.1',
    port: 7061,
    strictPort: true,
    allowedHosts: ['chamelo.dev.hexly.ai'],
  },
  preview: {
    host: '127.0.0.1',
    port: 7061,
    strictPort: true,
    allowedHosts: ['chamelo.dev.hexly.ai'],
  },
  build: { target: 'es2022' },
});
