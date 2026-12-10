import { defineConfig } from '@playwright/test'
import shared from './playwright.config.ts'

const port = 4176
const mount = '/satellite-security-atlas/'
const baseURL = `http://127.0.0.1:${port}${mount}`

export default defineConfig({
  ...shared,
  testMatch: ['**/pages.smoke.ts', '**/english.spec.ts', '**/english-import.spec.ts'],
  outputDir: './test-results/pages',
  use: { ...shared.use, baseURL },
  webServer: {
    command: `npm run preview -- --base ${mount} --outDir dist-pages --port ${port} --strictPort --bypass-lock`,
    url: baseURL,
    reuseExistingServer: false,
  },
})
