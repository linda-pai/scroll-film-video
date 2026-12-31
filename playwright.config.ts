import { defineConfig, devices } from '@playwright/test';

/* Chrome itself, not Playwright's Chromium: that build ships without H.264. */
export default defineConfig({
  testDir: 'tests/e2e',
  // Decoding competes for one GPU, and starved seeks look like slow ones.
  workers: 2,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: 'http://localhost:4174', viewport: { width: 1280, height: 720 } },
  projects: [
    {
      name: 'chrome',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1280, height: 720 } },
    },
    { name: 'webkit', testMatch: 'accuracy.spec.ts', use: { browserName: 'webkit' } },
    { name: 'firefox', testMatch: 'accuracy.spec.ts', use: { browserName: 'firefox' } },
  ],
  webServer: {
    command: 'npm run build && npx vite preview --port 4174 --strictPort',
    url: 'http://localhost:4174',
    reuseExistingServer: false,
  },
});
