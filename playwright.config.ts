import { defineConfig, devices } from '@playwright/test';

// Browser tests run against production builds. The standard build serves the seller
// journey and the campaign workspace from the server root. The Pages build is mounted
// under a project-style subpath, the way GitHub Pages serves a repository site.
const pagesURL = 'http://localhost:4174/switchyard/';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'off',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
      grepInvert: /@narrow/,
      testIgnore: /platform-scene/,
    },
    { name: 'narrow', use: { ...devices['Pixel 7'] }, grep: /@narrow/, testIgnore: /platform-scene/ },
    {
      name: 'pages',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, baseURL: pagesURL },
      testMatch: /platform-scene/,
    },
  ],
  webServer: [
    {
      command: 'npm run build && npm run preview',
      url: 'http://localhost:4173',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      // The build script skips the typecheck that the first server has already run.
      command: 'node scripts/build-pages.mjs && vite preview --outDir dist-pages --base /switchyard/ --port 4174 --strictPort',
      url: pagesURL,
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
