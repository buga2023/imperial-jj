import { defineConfig, devices } from '@playwright/test';

// O site é HTML estático (sem build). `npm run dev` sobe o mesmo `serve`
// usado no dia a dia — a spec falava em Vite, mas o repo não tem bundler.
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  reporter: 'list',
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
  use: {
    baseURL: 'http://localhost:5173',
    reducedMotion: 'reduce',
  },
  projects: [
    { name: 'mobile', use: { ...devices['iPhone 13'] } },
    { name: 'tablet', use: { viewport: { width: 820, height: 1180 }, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1370, height: 900 } } },
  ],
});
