import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  use: {
    browserName: process.env.FLOOR_BROWSER || 'webkit',
    baseURL: 'http://127.0.0.1:4173',
    launchOptions: process.env.FLOOR_CHROMIUM ? { executablePath: process.env.FLOOR_CHROMIUM } : {},
  },
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: false },
});
