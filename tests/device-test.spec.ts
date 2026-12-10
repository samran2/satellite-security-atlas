import { readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { expect, test } from '@playwright/test'

test('the opt-in device test discards a short drag and exports a complete run', async ({ page }) => {
  const canvas = page.locator('.stage[data-render-state="ready"] canvas')
  const panel = page.getByRole('complementary', { name: 'Device test', exact: true })
  const prepare = panel.getByRole('button', { name: 'Prepare measurement', exact: true })
  const status = panel.getByRole('status')
  const reportButton = panel.getByRole('button', { name: 'Download measurement report', exact: true })

  await page.goto('/?lang=en')
  await expect(canvas).toBeVisible()
  await expect(panel).toHaveCount(0)

  await page.goto('/?device-test=1&lang=en')
  await expect(panel).toBeVisible()
  await expect(canvas).toHaveAttribute('data-camera-motion', 'idle')
  await page.getByRole('combobox', { name: 'Rendering quality', exact: true }).selectOption('light')
  const bounds = await canvas.boundingBox()
  if (!bounds) throw new Error('The rendered satellite canvas has no bounds.')
  const x = bounds.x + bounds.width * 0.52
  const y = bounds.y + bounds.height * 0.42

  await prepare.click()
  await expect(status).toHaveText('Ready. Start dragging on the satellite.')
  expect(await canvas.evaluate((node, point) => document.elementFromPoint(point.x, point.y) === node, { x, y })).toBe(true)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await expect(status).toContainText('Measuring.')
  await page.mouse.move(x + 24, y)
  await page.mouse.up()
  await expect(status).toContainText('Measurement interrupted.')
  await expect(reportButton).toHaveCount(0)

  await panel.getByRole('button', { name: 'Reset satellite view', exact: true }).click()
  await expect(canvas).toHaveAttribute('data-camera-motion', 'idle')
  await prepare.click()
  await expect(status).toHaveText('Ready. Start dragging on the satellite.')
  await page.mouse.move(x, y)
  await page.mouse.down()
  const started = performance.now()
  while (performance.now() - started < 10_400) {
    const offset = Math.sin((performance.now() - started) / 500) * bounds.width * 0.12
    await page.mouse.move(x + offset, y)
    await delay(65)
  }
  await page.mouse.up()
  await expect(status).toHaveText('Measurement complete.')

  const [download] = await Promise.all([page.waitForEvent('download'), reportButton.click()])
  expect(download.suggestedFilename()).toMatch(/^orbit-atlas-device-test-.*\.json$/)
  const report = JSON.parse(await readFile(await download.path(), 'utf8'))
  expect(report).toMatchObject({
    version: 1,
    environment: { quality: 'light', view: 'exterior', viewport: { width: 1440, height: 900 } },
    initialLoad: { rendererAsset: expect.stringMatching(/^renderer-.*\.js$/) },
  })
  expect(report.measurement.durationMs).toBeGreaterThanOrEqual(10_000)
  expect(report.measurement.framesObserved).toBeGreaterThan(0)
  for (const value of [report.measurement.medianFps, report.measurement.frameP95Ms, report.measurement.dragP95Ms]) {
    expect(Number.isFinite(value)).toBe(true)
    expect(value).toBeGreaterThan(0)
  }

  await panel.getByRole('link', { name: 'Exit device test', exact: true }).click()
  await expect(page).toHaveURL(url => !url.searchParams.has('device-test'))
  await expect(panel).toHaveCount(0)
})
