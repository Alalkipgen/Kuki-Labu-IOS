// Gate-owned Playwright run for the production screen gates, against the built app in WebKit.
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: /audit-.*\.spec\.mjs$/,
  use: { browserName: 'webkit', baseURL: 'http://127.0.0.1:4173' },
  webServer: {
    command: 'npx --no-install vite preview --host 127.0.0.1 --port 4173 --strictPort',
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
  },
});
