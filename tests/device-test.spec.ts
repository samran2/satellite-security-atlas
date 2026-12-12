import { readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { expect, test } from '@playwright/test'

test('the opt-in device test discards a short drag and exports a complete run', async ({ page }) => {
  const canvas = page.locator('.stage[data-render-state="ready"] canvas')
  const panel = page.getByRole('complementary', { name: 'Device test', exact: true })
  const prepare = panel.getByRole('button', { name: 'Prepare measurement', exact: true })
  const status = panel.getByRole('status')
  const reportButton = panel.getByRole('button', { name: 'Download measurement report', exact: true })

  // The Earth preview is already visible while the full map is still in flight.
  let releaseMap!: () => void
  const heldMap = new Promise<void>(resolve => { releaseMap = resolve })
  await page.route('**/media/earth-blue-marble.webp', async route => {
    await heldMap
    await route.continue()
  })
  await page.goto('/?device-test=1&lang=en&quality=light', { waitUntil: 'domcontentloaded' })
  try {
    await expect(panel).toBeVisible()
    await expect(canvas).toHaveAttribute('data-earth-state', 'ready')
    await expect(canvas).toHaveAttribute('data-camera-motion', 'idle')
    await expect(page.getByRole('combobox', { name: 'Rendering quality', exact: true })).toHaveValue('light')
    await prepare.click()
    await expect(status).toContainText('Earth detail is loading.')
    await expect(reportButton).toHaveCount(0)
  } finally { releaseMap() }
  await expect(canvas).toHaveAttribute('data-earth-refinement', 'ready')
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
  await page.evaluate(async () => { await document.fonts.ready })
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
  await expect(panel.getByText('Transferred by first Earth render')).toBeVisible()
  await expect(panel.getByText('Transferred by drag start')).toBeVisible()
  await expect(panel.getByText(/include downloads from earlier drags/)).toBeVisible()

  const [download] = await Promise.all([page.waitForEvent('download'), reportButton.click()])
  expect(download.suggestedFilename()).toMatch(/^orbit-atlas-device-test-.*\.json$/)
  const report = JSON.parse(await readFile(await download.path(), 'utf8'))
  expect(report).toMatchObject({
    version: 1,
    attempt: 2,
    environment: { quality: 'light', initialQuality: 'light', antialias: false, view: 'exterior', viewport: { width: 1440, height: 900 } },
    initialLoad: {
      rendererAsset: expect.stringMatching(/^renderer-.*\.js$/), initialAssetsLoaded: true,
      loadStages: { atDragStart: { refinement: 'ready', detailTiles: 0 } },
    },
  })
  const { firstRenderedEarth, atDragStart } = report.initialLoad.loadStages
  expect(firstRenderedEarth.atMs).toBeLessThan(atDragStart.sampledAtMs)
  expect(firstRenderedEarth.resourceCount).toBeLessThan(atDragStart.resourceCount)
  expect(report.initialLoad.transferredBytes).toBe(atDragStart.transferredBytes)
  const mapBytes = await page.evaluate(() => performance.getEntriesByType('resource')
    .map(entry => entry as PerformanceResourceTiming)
    .find(entry => entry.name.endsWith('/media/earth-blue-marble.webp'))?.transferSize)
  expect(mapBytes).toBeGreaterThan(0)
  expect(atDragStart.transferredBytes - firstRenderedEarth.transferredBytes).toBeGreaterThanOrEqual(mapBytes!)
  expect(report.measurement.durationMs).toBeGreaterThanOrEqual(10_000)
  expect(report.measurement.framesObserved).toBeGreaterThan(0)
  expect(report.measurement.sweepFraction).toBeGreaterThan(0.20)
  expect(report.measurement.maxDragGapMs).toBeLessThanOrEqual(1000)
  expect(report.measurement.dragSamples).toBeGreaterThan(10)
  for (const value of [report.measurement.medianFps, report.measurement.frameP95Ms, report.measurement.dragP95Ms]) {
    expect(Number.isFinite(value)).toBe(true)
    expect(value).toBeGreaterThan(0)
  }

  await panel.getByRole('link', { name: 'Exit device test', exact: true }).click()
  await expect(page).toHaveURL(url => !url.searchParams.has('device-test'))
  await expect(panel).toHaveCount(0)
})

test('a change to incomplete Earth imagery after arming cancels the device test', async ({ page }) => {
  await page.route('**/media/earth-detail-*.webp', route => route.fulfill({ status: 404 }))
  await page.goto('/?device-test=1&lang=en&quality=light')
  const canvas = page.locator('.stage canvas')
  const panel = page.getByRole('complementary', { name: 'Device test', exact: true })
  const prepare = panel.getByRole('button', { name: 'Prepare measurement', exact: true })
  const status = panel.getByRole('status')
  const quality = page.getByRole('combobox', { name: 'Rendering quality', exact: true })
  await expect(canvas).toHaveAttribute('data-earth-refinement', 'ready')
  await expect(canvas).toHaveAttribute('data-camera-motion', 'idle')
  await prepare.click()
  await expect(status).toHaveText('Ready. Start dragging on the satellite.')
  await quality.selectOption('high')
  await expect(canvas).toHaveAttribute('data-earth-refinement', 'degraded')
  const bounds = await canvas.boundingBox()
  if (!bounds) throw new Error('The rendered satellite canvas has no bounds.')
  await canvas.click({ position: { x: bounds.width * 0.52, y: bounds.height * 0.42 } })
  await expect(status).toContainText('Some Earth imagery failed to load.')
  await expect(panel.getByRole('button', { name: 'Download measurement report' })).toHaveCount(0)
  await expect(prepare).toBeEnabled()
  await prepare.click()
  await expect(status).toContainText('Some Earth imagery failed to load.')
  await quality.selectOption('light')
  await expect(canvas).toHaveAttribute('data-earth-refinement', 'ready')
  await prepare.click()
  await expect(status).toHaveText('Ready. Start dragging on the satellite.')
})
