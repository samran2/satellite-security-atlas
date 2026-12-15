import { defineConfig } from '@playwright/test'
import shared from './playwright.config.ts'

const port = 4176
const mount = '/satellite-security-atlas/'
const baseURL = `http://127.0.0.1:${port}${mount}`

export default defineConfig({
  ...shared,
  // Software WebGL on hosted runners can take longer to draw the first frame.
  ...(process.env.CI ? { reporter: 'list' as const, timeout: 90_000, expect: { timeout: 25_000 } } : {}),
  testMatch: ['**/pages.smoke.ts', '**/english.spec.ts', '**/english-import.spec.ts'],
  outputDir: './test-results/pages',
  use: { ...shared.use, baseURL },
  webServer: {
    command: `npm run preview -- --base ${mount} --outDir dist-pages --port ${port} --strictPort --bypass-lock`,
    url: baseURL,
    reuseExistingServer: false,
  },
})
