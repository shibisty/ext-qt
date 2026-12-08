import { defineConfig } from '@playwright/test';

// e2e tests drive the built extension: run `npm run build:chrome` first (`npm run e2e` does both).
export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  timeout: 60_000,
  workers: 1,
  reporter: 'list',
});
