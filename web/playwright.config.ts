import { defineConfig } from '@playwright/test'
import { NY_SPLASH_KEY } from './src/lib/newYear'

const port = Number(process.env.E2E_PORT || 5194)
const origin = `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: false,
  retries: 0,
  reporter: 'line',
  use: {
    baseURL: origin,
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    deviceScaleFactor: 1,
    storageState: {
      cookies: [],
      origins: [{ origin, localStorage: [{ name: NY_SPLASH_KEY, value: '1' }] }],
    },
  },
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
