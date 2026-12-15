import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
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
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    allowOnly: false,
    passWithNoTests: false,
    coverage: {
      provider: 'v8',
      include: ['src/services/**/*.ts', 'src/viewmodels/**/*.ts', 'scripts/lib/**/*.ts'],
      exclude: [
        '**/*.test.ts',
        '**/*.d.ts',
        '**/index.ts',
        '**/types.ts',
        'src/components/**',
        'src/views/**',
        'src/pages/**',
        'src/main.tsx',
        'src/App.tsx',
        'src/app.tsx',
      ],
      reporter: ['text', 'json-summary'],
      thresholds: { statements: 90, branches: 85, functions: 90, lines: 90 },
    },
  },
});
