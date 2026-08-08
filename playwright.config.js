// @ts-check
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  timeout: 30 * 1000,

  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Performance measurements are sensitive to CPU contention — running
  // fully parallel would make every measurement noisier and less
  // trustworthy, since tests would compete for the same CPU cores.
  workers: 1,
  fullyParallel: false,

  reporter: [
    ['html', { open: 'never' }],
    ['list'],
  ],

  use: {
    baseURL: 'https://www.saucedemo.com',
    trace: 'on-first-retry',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
