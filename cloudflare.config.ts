import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'chamelo',
    compatibilityDate: '2026-10-23',
    workersDev: false,
    assets: {
      notFoundHandling: 'single-page-application',
    },
    domains: ['chamelo.hexly.ai'],
  },
});
