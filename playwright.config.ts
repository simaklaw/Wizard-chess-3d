import { defineConfig } from '@playwright/test';

// E2E smoke suite. Chromium only: WebGL (SwiftShader) is the critical path.
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 360000,
  retries: 1,
  workers: 1,
  fullyParallel: false,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 1280, height: 800 },
    actionTimeout: 15000,
    navigationTimeout: 30000,
    launchOptions: {
      args: ['--enable-unsafe-swiftshader']
    },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120000
  },
  projects: [{ name: 'chromium' }]
});
