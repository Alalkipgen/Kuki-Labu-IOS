// App offline check (docs/PLAN.md Phase 2 exit) on the built app, in WebKit.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  // CI also reports failures as GitHub annotations, so a WebKit-only failure is readable from the check run.
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { browserName: 'webkit', baseURL: 'http://127.0.0.1:4173' },
  webServer: {
    command: 'npx --no-install vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
  },
});
