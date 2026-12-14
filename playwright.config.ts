import { defineConfig, devices } from '@playwright/test';

// Not the dev port: the tests never touch a dev server that is already running.
const PORT = 4173;

export default defineConfig({
  testDir: 'tests/e2e',
  // Not *.test.ts or *.spec.ts, which Vitest would pick up.
  testMatch: '**/*.e2e.ts',
  forbidOnly: Boolean(process.env.CI),
  // A flaky test must be fixed, not hidden by a retry.
  retries: 0,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}`,
    locale: 'en-US',
    timezoneId: 'UTC',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run build -w apps/web && npm run preview -w apps/web -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    // Dummy values. They override apps/web/.env, so no test can reach a real service.
    env: {
      VITE_API_URL: 'http://localhost:3999',
      VITE_PUSHER_KEY: 'e2e-dummy-key',
      VITE_PUSHER_CLUSTER: 'ap1',
      VITE_FIREBASE_API_KEY: 'e2e-dummy-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'e2e.invalid',
      VITE_FIREBASE_PROJECT_ID: 'e2e-dummy',
      VITE_FIREBASE_APP_ID: 'e2e-dummy',
    },
  },
});
