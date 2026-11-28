const { defineConfig } = require('@playwright/test');

const port = Number(process.env.PLAYWRIGHT_PORT ?? 4173);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('PLAYWRIGHT_PORT must be between 1024 and 65535.');
const baseURL = `http://127.0.0.1:${port}/games-preview/`;

module.exports = defineConfig({
  testDir: './scripts/browser',
  fullyParallel: Boolean(process.env.CI),
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  globalSetup: './scripts/browser/setup.cjs',
});
