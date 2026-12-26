// App offline check (docs/PLAN.md Phase 2 exit) on the built app, in WebKit.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  // Diagnostic only (never merged): failures as public check annotations, each test 3 times.
  reporter: [['github'], ['list']],
  repeatEach: 3,
  use: { browserName: 'webkit', baseURL: 'http://127.0.0.1:4173' },
  webServer: {
    command: 'npx --no-install vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
  },
});
