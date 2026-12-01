// E2E tests run against a production build in demo mode (no keys needed).
// First run on a machine: `npx playwright install chromium`.
// To use an existing Chrome instead, set PW_CHROMIUM_PATH=/path/to/chrome.
import { defineConfig } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 420, height: 900 },
    launchOptions: process.env.PW_CHROMIUM_PATH
      ? { executablePath: process.env.PW_CHROMIUM_PATH, args: ['--no-sandbox'] }
      : {},
  },
  webServer: {
    // Blank Firebase vars force demo mode even if a local .env exists.
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    env: { VITE_FIREBASE_API_KEY: '', VITE_FIREBASE_PROJECT_ID: '' },
    port: PORT,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
