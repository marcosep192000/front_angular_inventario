import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:4200',
    channel: 'chrome',
    headless: true,
    storageState: process.env.PLAYWRIGHT_STORAGE_STATE || undefined,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
});
