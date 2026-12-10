import { expect, test } from '@playwright/test'
import type { Response } from '@playwright/test'

test('English production build serves the 3D view and deep links at the Pages path', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error' && /shader/i.test(message.text())) errors.push(message.text())
  })
  const earthMap = page.waitForResponse(response => response.url().endsWith('/media/earth-blue-marble.webp'))
  await page.goto('./')
  const landing = new URL(page.url())
  expect(landing.pathname).toBe('/satellite-security-atlas/')
  expect(landing.search).toBe('')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page).toHaveTitle('Orbit Atlas — Satellite Security Atlas')
  const stage = page.getByRole('region', { name: 'Mission 3D view' })
  await expect(stage).toHaveAttribute('data-render-state', 'ready')
  await expect(stage.getByRole('heading', { name: 'Echo-01', exact: true })).toBeVisible()

  const layers = stage.getByRole('group', { name: 'Layers', exact: true })
  const structure = layers.getByRole('button', { name: 'Structure', exact: true })
  const connections = layers.getByRole('button', { name: 'Connections', exact: true })
  await expect(structure).toHaveAttribute('aria-pressed', 'true')
  await connections.click()
  await expect(connections).toHaveAttribute('aria-pressed', 'true')

  const sky = stage.locator('.sky')
  const canvas = stage.locator('canvas')
  const orbitTime = () => canvas.evaluate(surface => Number(surface.getAttribute('data-orbit-seconds')))
  await expect(canvas).toHaveAttribute('data-earth-state', 'ready')
  const map = await earthMap
  expect(map.ok()).toBe(true)
  expect(map.url()).toBe(new URL('media/earth-blue-marble.webp', landing).href)
  await expect(canvas).toHaveAttribute('data-orbit-seconds', /^\d/)
  await expect(sky).toHaveAttribute('data-playing', 'true')
  await stage.getByRole('button', { name: 'Pause background motion', exact: true }).click()
  await expect(sky).toHaveAttribute('data-playing', 'false')
  const paused = await orbitTime()
  await stage.getByRole('button', { name: 'Play background motion', exact: true }).click()
  await expect(sky).toHaveAttribute('data-playing', 'true')
  await expect.poll(orbitTime).toBeGreaterThan(paused)

  const interior = page.waitForResponse(response => /\/assets\/interior-[\w-]+\.js$/.test(response.url()))
  await page.goto('?kuva=cutaway&kohde=receiver')
  await expect(page.getByRole('heading', { name: 'Command receiver', exact: true })).toBeVisible()
  await expect(stage).toHaveAttribute('data-render-state', 'ready')
  await expect(stage.getByRole('button', { name: 'Cutaway', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const chunk = await interior
  expect(chunk.ok()).toBe(true)
  expect(new URL(chunk.url()).pathname).toMatch(/^\/satellite-security-atlas\/assets\//)
  await expect(stage.getByRole('button', { name: 'Select Command receiver in 3D', exact: true })).toBeVisible()
  expect(errors).toEqual([])
})

test('the SOC overview deep link keeps English navigation, pins and controls on desktop and phone', async ({ browser, baseURL }) => {
  for (const mobile of [false, true]) {
    const context = await browser.newContext({
      baseURL,
      locale: 'fi-FI',
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: 'reduce',
    })
    try {
      const page = await context.newPage()
      await page.goto('?kuva=overview&kohde=soc&harjoitus=H2')
      await expect(page.locator('html')).toHaveAttribute('lang', 'en')
      const nav = page.getByRole('navigation', { name: 'Main navigation', exact: true })
      await expect(nav.getByRole('button')).toHaveText(['Atlas', 'Matrix', 'Exercises', 'Assessments', 'Data'])
      await expect(page.getByRole('combobox', { name: 'Search assets, threats, and controls', exact: true })).toHaveAttribute('placeholder', 'Search the atlas…')
      await expect(page.getByRole('combobox', { name: 'Select mission', exact: true }).getByRole('option')).toHaveText('Echo-01')

      const stage = page.getByRole('region', { name: 'Mission 3D view', exact: true })
      await expect(stage).toHaveAttribute('data-render-state', 'ready')
      await expect(stage.locator('canvas')).toHaveAttribute('aria-description', /^Use the arrow keys to orbit/)
      await expect(stage.getByRole('button', { name: 'Select SOC in 3D', exact: true })).toHaveText('SOC')
      await expect(stage.getByRole('button', { name: 'Close-up', exact: true })).toHaveAttribute('title', 'Close-up')
      await expect(stage.getByRole('combobox', { name: 'Rendering quality', exact: true }).getByRole('option')).toHaveText(['Automatic', 'Light', 'Detailed'])
      const inspector = page.getByRole('complementary', { name: 'Asset details', exact: true })
      await expect(inspector.getByRole('heading', { name: 'SOC', exact: true })).toBeVisible()

      if (mobile) {
        await inspector.getByRole('button', { name: 'Expand card', exact: true }).tap()
        await expect(inspector.getByRole('button', { name: 'Collapse card', exact: true })).toHaveAttribute('aria-expanded', 'true')
      } else {
        await nav.getByRole('button', { name: 'Exercises', exact: true }).click()
        await expect(page.getByRole('heading', { name: 'Incomplete key rotation', exact: true })).toBeVisible()
        await page.getByRole('slider', { name: 'Exercise event', exact: true }).press('End')
        await expect(page.getByRole('heading', { name: 'What evidence do you need before resuming command operations?', exact: true })).toBeVisible()
      }
    } finally { await context.close() }
  }
})

test('the device test loads its controls at the Pages path', async ({ page }) => {
  await page.goto('?device-test=1')
  const stage = page.getByRole('region', { name: 'Mission 3D view' })
  await expect(stage).toHaveAttribute('data-render-state', 'ready')
  const panel = page.getByRole('complementary', { name: 'Device test', exact: true })
  await panel.getByRole('button', { name: 'Prepare measurement', exact: true }).click()
  await expect(panel.getByRole('status')).toHaveText('Ready. Start dragging on the satellite.')
})

test('guided Pages demo reaches the H2 decision and the SAT-04 acceptance criteria', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Start guided demo', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Command link antenna', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Open receiver cutaway', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Command receiver', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Start H2 exercise', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Incomplete key rotation', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Go to decision point', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'What evidence do you need before resuming command operations?', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Show SAT-04 acceptance criteria', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Acceptance criteria', exact: true })).toBeVisible()
  await expect(page.getByText('A fresh test command executes once in the simulator.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Finish guided demo', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Start guided demo', exact: true })).toBeVisible()
})

test('the ground view opens directly at the Pages path and returns to the atlas', async ({ page }) => {
  await page.goto('?view=sky')
  expect(new URL(page.url()).pathname).toBe('/satellite-security-atlas/')
  await expect(page.getByRole('heading', { name: 'Twilight pass', exact: true })).toBeVisible()
  await expect(page.locator('[data-sky-pass] [data-sky-satellite]')).toHaveAttribute('data-elapsed-seconds', /^\d/)
  await page.getByRole('button', { name: 'Return to 3D atlas', exact: true }).click()
  await expect(page).toHaveURL(url => url.pathname === '/satellite-security-atlas/' && !url.searchParams.has('view'))
  await expect(page.getByRole('link', { name: 'View from the ground', exact: true })).toBeVisible()
})

test('the Pages solar system view can aim at Earth and restore the spacecraft', async ({ page }) => {
  await page.goto('./')
  const stage = page.getByRole('region', { name: 'Mission 3D view' })
  const canvas = stage.locator('canvas')
  const triangles = () => canvas.evaluate(surface => Number(surface.getAttribute('data-triangles')))
  await expect(canvas).toHaveAttribute('data-earth-state', 'ready')
  const exteriorTriangles = await triangles()
  expect(exteriorTriangles).toBeGreaterThan(1000)

  const solarButton = stage.getByRole('button', { name: 'Solar system', exact: true })
  await solarButton.click()
  const solar = page.getByRole('region', { name: 'Solar system', exact: true })
  await expect(solar).toBeVisible()
  await solar.getByRole('button', { name: 'Aim at Earth', exact: true }).click()
  await expect.poll(triangles).toBeLessThan(exteriorTriangles / 2)
  await solarButton.click()
  await solar.getByRole('button', { name: 'Restore view', exact: true }).click()
  await expect.poll(triangles).toBeGreaterThan(exteriorTriangles / 2)
  await solarButton.click()
  await solar.getByRole('button', { name: 'Close solar system', exact: true }).click()
  await expect(solar).toHaveCount(0)
})

test('Starlink archive is opt-in and returns to a current sky', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const archiveRequests: string[] = []
  const scripts: Response[] = []
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (/starlink|\.omm(?:\.|$)/i.test(path)) archiveRequests.push(path)
  })
  page.on('response', response => {
    if (response.ok() && response.request().resourceType() === 'script') scripts.push(response)
  })

  const stage = page.getByRole('region', { name: 'Mission 3D view' })
  const canvas = stage.locator('canvas')
  const replay = page.getByRole('complementary', { name: 'Starlink launch replay', exact: true })
  const orbitTime = () => canvas.evaluate(surface => Number(surface.getAttribute('data-orbit-seconds')))
  async function checkCurrentSky() {
    await expect(canvas).toHaveAttribute('data-earth-state', 'ready')
    await expect(replay).toHaveCount(0)
    await stage.getByRole('button', { name: 'Solar system', exact: true }).click()
    const time = page.getByRole('region', { name: 'Solar system', exact: true }).locator('time')
    await expect(time).toBeVisible()
    const timestamp = Date.parse(await time.getAttribute('datetime') ?? '')
    expect(Math.abs(timestamp - Date.now())).toBeLessThan(60_000)
  }

  await page.goto('./')
  await checkCurrentSky()
  expect(archiveRequests).toEqual([])
  const liveCode = await Promise.all(scripts.splice(0).map(script => script.text()))
  expect(liveCode.join('\n')).not.toContain('STARLINK-38458')

  const archive = page.waitForResponse(response => /\/assets\/starlink-?overlay-[\w-]+\.js$/i.test(new URL(response.url()).pathname))
  await page.goto('?event=starlink&lang=en')
  await expect(page).toHaveURL(url => url.pathname === '/satellite-security-atlas/' && url.searchParams.get('event') === 'starlink')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  const response = await archive
  expect(response.ok()).toBe(true)
  expect(new URL(response.url()).pathname).toMatch(/^\/satellite-security-atlas\/assets\//)
  await expect(replay).toBeVisible()
  await expect(replay).toContainText('15-18')
  await expect(replay).toContainText('2026-10-31')
  const visible = replay.locator('[data-replay-visible]')
  await expect(visible).toHaveText(/\b16\b/)
  await expect(canvas).toHaveAttribute('data-orbit-seconds', '0.000')
  const archiveCode = await Promise.all(scripts
    .filter(script => /starlink/i.test(new URL(script.url()).pathname))
    .map(script => script.text()))
  expect(archiveCode.join('\n')).toContain('STARLINK-38458')

  await replay.getByRole('button', { name: 'Play replay', exact: true }).click()
  await expect.poll(orbitTime).toBeGreaterThan(0.1)
  await replay.getByRole('button', { name: 'Pause replay', exact: true }).click()
  await replay.getByRole('button', { name: 'Restart replay', exact: true }).click()
  await expect(replay.getByRole('button', { name: 'Play replay', exact: true })).toBeVisible()
  await expect(canvas).toHaveAttribute('data-orbit-seconds', '0.000')
  await expect(visible).toHaveText(/\b16\b/)

  archiveRequests.length = 0
  await replay.getByRole('link', { name: 'Return to the current sky', exact: true }).click()
  await expect(page).toHaveURL(url => url.pathname === '/satellite-security-atlas/' && !url.searchParams.has('event'))
  await checkCurrentSky()
  expect(archiveRequests).toEqual([])
})

test('an orbital risk deep link opens the evidence and a linked control at the Pages path', async ({ page }) => {
  await page.goto('?tilanne=debris-conjunction')
  expect(new URL(page.url()).pathname).toBe('/satellite-security-atlas/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { name: 'Space debris conjunction alert', exact: true })).toBeVisible()
  const timeline = page.getByRole('region', { name: 'Evidence timeline', exact: true })
  const evidence = timeline.getByRole('group', { name: 'Evidence stages', exact: true })
  const update = evidence.getByRole('button', { name: 'Tracking update', exact: true })
  await update.click()
  await expect(update).toHaveAttribute('aria-pressed', 'true')
  await expect(timeline.getByRole('heading', { name: 'Position estimate refined', exact: true })).toBeVisible()
  const suspectedImpact = timeline.getByText('If an impact is suspected', { exact: true })
  await expect(suspectedImpact).toHaveCount(0)
  await evidence.getByRole('button', { name: 'Safety review', exact: true }).click()
  await suspectedImpact.click()
  await expect(timeline.getByText(/a solar panel’s power output changes/)).toBeVisible()
  await expect(timeline.getByText(/An impact may remain unconfirmed\./)).toBeVisible()
  await page.getByRole('button', { name: /^SAT-32\b/ }).click()
  await expect(page.getByRole('heading', { name: 'Conjunction uncertainty assessment', exact: true })).toBeVisible()
})
