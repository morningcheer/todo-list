import { defineConfig, devices } from '@playwright/test';

/**
 * Browser-level tests only; the native window shell is checked by hand. Two projects because the
 * app really runs on two different engines: WKWebView on macOS, WebView2 (Chromium) on Windows.
 * Write only what both support.
 */
export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './test-results',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
  },
});
