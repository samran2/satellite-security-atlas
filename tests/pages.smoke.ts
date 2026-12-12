import { readdir, readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import type { Response } from '@playwright/test'

const earthDetailTile = /\/media\/earth-detail-\d+-\d+\.webp$/

test('Ground stations opens a 3D risk from a public link and connects to the control', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 390, height: 720 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('?view=stations&station=coast&part=operations&lang=en')
  await expect(page.getByRole('heading', { name: 'Atlantic Cape' })).toBeVisible()
  await expect(page.locator('.station-view canvas')).toHaveAttribute('data-ground-draws', /^[1-9]\d+$/, { timeout: 35_000 })
  await expect(page.locator('.ground-pass')).toHaveAttribute('data-playing', 'false')
  await expect(page.getByRole('heading', { name: 'Unconfirmed operator access' })).toBeVisible()
  await page.getByRole('button', { name: /SAT-02/ }).click()
  await expect(page).toHaveURL(url => url.searchParams.get('suojaus') === 'SAT-02' && !url.searchParams.has('view'))
  await expect(page.getByText('Acceptance criteria', { exact: true })).toBeVisible()
})

test('Cinema follows Echo-01 on the orbit clock, hands off to the viewer and restores the atlas', async ({ page }) => {
  // Keep the entire interaction affordable on the hosted software GPU. Ultra
  // still exercises the same shader, shadows, supersampling and detail tiles.
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 432, height: 270 })
  await page.goto('?view=cinema&quality=ultra&lang=en')
  const stage = page.locator('.stage.cinema')
  const canvas = stage.locator('canvas')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(canvas).toHaveAttribute('data-camera-motion', 'tracking')
  await expect(page.locator('.scene-pin:visible')).toHaveCount(0)
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await expect(canvas).toHaveAttribute('data-earth-refinement', 'ready')
  const orbitTime = () => canvas.evaluate(surface => Number(surface.dataset.orbitSeconds))
  const start = await orbitTime()
  await expect.poll(orbitTime).toBeGreaterThan(start)
  await canvas.focus()
  await page.keyboard.press('ArrowRight')
  await expect(canvas).toHaveAttribute('data-camera-motion', 'idle')
  await button('Track satellite').press('Enter')
  await expect(canvas).toHaveAttribute('data-camera-motion', 'tracking')
  await button('Pause motion').press('Enter')
  await expect(canvas).toHaveAttribute('data-camera-motion', 'idle')
  const paused = await orbitTime()
  await page.keyboard.press('Escape')
  await expect(button('Cinema view')).toBeFocused()
  await expect(button('Start guided demo')).toBeVisible()
  await expect(page).toHaveURL(url => !url.searchParams.has('view') && url.searchParams.get('quality') === 'ultra')
  await button('Cinema view').click()
  await expect(canvas).toBeVisible()
  expect(await orbitTime()).toBe(paused)
  await button('Resume motion').press('Enter')
  await expect.poll(orbitTime).toBeGreaterThan(paused)
  await button('Exit cinema view').press('Enter')
  await expect(button('Cinema view')).toBeFocused()
})

test('Cinema respects reduced motion and Light quality on narrow displays', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('?view=cinema&quality=light')
  const canvas = page.locator('.stage.cinema canvas')
  await expect(canvas).toHaveAttribute('data-earth-refinement', 'ready')
  await expect(canvas).toHaveAttribute('data-orbit-seconds', '0.000')
  await expect(canvas).toHaveAttribute('data-camera-motion', 'idle')
  await expect(canvas).toHaveAttribute('data-earth-detail-tiles', '0')
  expect(await canvas.boundingBox()).toMatchObject({ x: 0, y: 0, width: 390, height: 844 })
  const save = page.getByRole('button', { name: 'Save frame', exact: true })
  await save.press('Enter')
  await expect(page.getByRole('button', { name: '8K', exact: true })).toBeInViewport()
  await expect(page.getByRole('button', { name: '16K', exact: true })).toBeInViewport()
  await save.press('Enter')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Cinema view', exact: true })).toBeInViewport()
})

test('Whole Earth uses a separate camera and returns to the paused spacecraft', async ({ page }) => {
  await page.setViewportSize({ width: 520, height: 360 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('?view=earth&lang=en&quality=ultra')
  const canvas = page.locator('.cinema canvas')
  await expect(canvas).toHaveAttribute('data-camera-subject', 'earth')
  await expect(canvas).toHaveAttribute('data-earth-refinement', 'ready')
  await expect(canvas).toHaveAttribute('data-draw-calls', '1')
  await canvas.press('ArrowLeft')
  await canvas.press('+')
  await page.getByRole('button', { name: 'Reset Earth view' }).press('Enter')
  await page.getByRole('button', { name: 'Return to satellite', exact: true }).click()
  await expect(canvas).toHaveAttribute('data-camera-subject', 'spacecraft')
  await expect(canvas).toHaveAttribute('data-orbit-seconds', '0.000')
  await expect.poll(() => canvas.evaluate(surface => Number(surface.dataset.drawCalls))).toBeGreaterThan(1)
  await page.getByRole('button', { name: 'Whole Earth', exact: true }).press('Enter')
  await expect(page).toHaveURL(url => url.searchParams.get('view') === 'earth')
  await expect(canvas).toHaveAttribute('data-draw-calls', '1')
  await page.keyboard.press('Escape')
  await expect(page.locator('.stage canvas')).toHaveAttribute('data-camera-subject', 'spacecraft')
})

test('the orbital star field loads in eclipse and fades out in daylight', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 400 })
  await page.clock.install({ time: new Date('2026-12-12T13:00:00Z') })
  const stars = /\/assets\/orbitalStars-[\w-]+\.js$/
  const requests: string[] = []
  const errors: string[] = []
  page.on('request', request => { if (stars.test(request.url())) requests.push(request.url()) })
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('?view=cinema&quality=light')
  const canvas = page.locator('.cinema canvas')
  await expect(canvas).toHaveAttribute('data-earth-refinement', 'ready')
  const calls = () => canvas.evaluate(surface => Number(surface.dataset.drawCalls))
  const daytime = await calls()
  expect(requests).toHaveLength(0)
  await page.clock.fastForward(1_300_000)
  await expect.poll(calls).toBe(daytime + 1)
  expect(requests).toHaveLength(1)
  await page.clock.fastForward(3_100_000)
  await expect.poll(calls).toBe(daytime)
  expect(errors).toEqual([])
})

test('English production build serves the 3D view and deep links at the Pages path', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error' && /shader/i.test(message.text())) errors.push(message.text())
  })
  const earthMap = page.waitForResponse(response => response.url().endsWith('/media/earth-blue-marble.webp'))
  const nightLights = page.waitForResponse(response => response.url().endsWith('/media/earth-night-lights.webp'))
  const waterMask = page.waitForResponse('**/media/earth-water-mask.webp')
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
  await expect(canvas).toHaveAttribute('data-earth-refinement', 'ready')
  const map = await earthMap
  expect(map.ok()).toBe(true)
  expect(map.url()).toBe(new URL('media/earth-blue-marble.webp', landing).href)
  const lights = await nightLights
  expect(lights.ok()).toBe(true)
  expect(lights.url()).toBe(new URL('media/earth-night-lights.webp', landing).href)
  expect(lights.headers()['content-type']).toMatch(/^image\/webp\b/)
  expect(await lights.finished()).toBeNull()
  const water = await waterMask
  expect(water.ok()).toBe(true)
  expect(water.url()).toBe(new URL('media/earth-water-mask.webp', landing).href)
  expect(water.headers()['content-type']).toMatch(/^image\/webp\b/)
  expect(await water.finished()).toBeNull()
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

test('the Pages day map and sky clock work when the night mask is missing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error' && /shader/i.test(message.text())) errors.push(message.text())
  })
  await page.route('**/media/earth-night-lights.webp', route => route.fulfill({ status: 404 }))
  const missingMask = page.waitForResponse(response => response.url().endsWith('/media/earth-night-lights.webp'))
  const dayMap = page.waitForResponse(response => response.url().endsWith('/media/earth-blue-marble.webp'))
  await page.goto('./')
  expect((await missingMask).status()).toBe(404)
  expect((await dayMap).ok()).toBe(true)

  const stage = page.getByRole('region', { name: 'Mission 3D view', exact: true })
  const canvas = stage.locator('canvas')
  const orbitTime = () => canvas.evaluate(surface => Number(surface.getAttribute('data-orbit-seconds')))
  const frameCount = () => canvas.evaluate(surface => Number(surface.getAttribute('data-frame-count')))
  await expect(stage).toHaveAttribute('data-render-state', 'ready')
  await expect(canvas).toHaveAttribute('data-earth-state', 'ready')
  await expect(canvas).toHaveAttribute('data-earth-refinement', 'degraded')
  await expect.poll(orbitTime).toBeGreaterThan(0)

  const solarButton = stage.getByRole('button', { name: 'Solar system', exact: true })
  const skyMenu = page.getByRole('region', { name: 'Solar system', exact: true })
  const clock = skyMenu.locator('time')
  const closeSky = skyMenu.getByRole('button', { name: 'Close solar system', exact: true })
  await solarButton.click()
  await expect(clock).toHaveText(/^\d{2}:\d{2}:\d{2} UTC$/)
  await closeSky.click()
  await stage.getByRole('button', { name: 'Pause background motion', exact: true }).click()
  await expect(stage.locator('.sky')).toHaveAttribute('data-playing', 'false')
  await solarButton.click()
  await expect(clock).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}T/)
  const paused = await orbitTime()
  const pausedClock = await clock.getAttribute('datetime') ?? ''
  const previousFrame = await frameCount()
  await canvas.press('ArrowRight')
  await expect.poll(frameCount).toBeGreaterThan(previousFrame)
  await expect.poll(orbitTime).toBe(paused)
  await expect(clock).toHaveAttribute('datetime', pausedClock)

  await closeSky.click()
  await stage.getByRole('button', { name: 'Play background motion', exact: true }).click()
  await expect.poll(orbitTime).toBeGreaterThan(paused)
  await solarButton.click()
  await expect(clock).toHaveText(/^\d{2}:\d{2}:\d{2} UTC$/)
  await expect(clock).not.toHaveAttribute('datetime', pausedClock)
  expect(errors).toEqual([])
})

test('a missing ocean mask keeps the daylit Earth in motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.route('**/media/earth-water-mask.webp', route => route.fulfill({ status: 404 }))
  const missingWater = page.waitForResponse('**/media/earth-water-mask.webp')
  const dayMap = page.waitForResponse('**/media/earth-blue-marble.webp')
  await page.goto('./')
  expect((await missingWater).status()).toBe(404)
  expect((await dayMap).ok()).toBe(true)
  const canvas = page.locator('.stage canvas')
  await expect(canvas).toHaveAttribute('data-earth-refinement', 'degraded')
  await expect(canvas).toHaveAttribute('data-earth-state', 'ready')
  const orbitTime = () => canvas.evaluate(surface => Number(surface.getAttribute('data-orbit-seconds')))
  const start = await orbitTime()
  await expect.poll(orbitTime).toBeGreaterThan(start)
})

test('Earth orbits on the preview while the 4K map is pending and after a download failure', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  let releaseMap!: () => void
  const heldMap = new Promise<void>(resolve => { releaseMap = resolve })
  await page.route('**/media/earth-blue-marble.webp', async route => {
    await heldMap
    await route.fulfill({ status: 404 })
  })
  try {
    const previewResponse = page.waitForResponse('**/media/earth-preview.webp')
    const requestedMap = page.waitForRequest('**/media/earth-blue-marble.webp')
    const nightResponse = page.waitForResponse('**/media/earth-night-lights.webp')
    await page.goto('?quality=light', { waitUntil: 'domcontentloaded' })
    const preview = await previewResponse
    expect(preview.url()).toBe(new URL('media/earth-preview.webp', page.url()).href)
    expect(preview.ok()).toBe(true)
    expect(preview.headers()['content-type']).toMatch(/^image\/webp\b/)
    await requestedMap
    expect((await nightResponse).ok()).toBe(true)
    const canvas = page.locator('.stage canvas')
    const orbitTime = () => canvas.evaluate(surface => Number(surface.getAttribute('data-orbit-seconds')))
    await expect(canvas).toHaveAttribute('data-earth-state', 'ready')
    await expect(canvas).toHaveAttribute('data-earth-refinement', 'loading')
    await expect(canvas).toHaveAttribute('data-earth-detail-tiles', '0')
    await expect.poll(orbitTime).toBeGreaterThan(0)

    const missingMap = page.waitForResponse('**/media/earth-blue-marble.webp')
    releaseMap()
    expect((await missingMap).status()).toBe(404)
    await expect(canvas).toHaveAttribute('data-earth-refinement', 'degraded')
    await expect(canvas).toHaveAttribute('data-earth-state', 'ready')
    const afterFailure = await orbitTime()
    await expect.poll(orbitTime).toBeGreaterThan(afterFailure)
  } finally { releaseMap() }
})

test('a missing preview recovers to the 4K Earth at the Pages path', async ({ page }) => {
  await page.route('**/media/earth-preview.webp', route => route.fulfill({ status: 404 }))
  const missingPreview = page.waitForResponse('**/media/earth-preview.webp')
  const dayMap = page.waitForResponse('**/media/earth-blue-marble.webp')
  await page.goto('?quality=light')
  expect((await missingPreview).status()).toBe(404)
  expect((await dayMap).ok()).toBe(true)
  const canvas = page.locator('.stage canvas')
  await expect(canvas).toHaveAttribute('data-earth-state', 'ready')
  await expect(canvas).toHaveAttribute('data-earth-refinement', 'ready')
})

test('the Pages atlas shows its static Earth background if both day maps are missing', async ({ page }) => {
  await page.route('**/media/earth-preview.webp', route => route.fulfill({ status: 404 }))
  await page.route('**/media/earth-blue-marble.webp', route => route.fulfill({ status: 404 }))
  const missingPreview = page.waitForResponse('**/media/earth-preview.webp')
  const missingMap = page.waitForResponse(response => response.url().endsWith('/media/earth-blue-marble.webp'))
  const fallbackImage = page.waitForResponse(response => response.url().endsWith('/media/orbit-dawn.jpg'))
  await page.goto('./')
  expect((await missingPreview).status()).toBe(404)
  expect((await missingMap).status()).toBe(404)
  const fallback = await fallbackImage
  expect(fallback.ok()).toBe(true)
  expect(fallback.url()).toBe(new URL('media/orbit-dawn.jpg', page.url()).href)

  const stage = page.getByRole('region', { name: 'Mission 3D view', exact: true })
  await expect(stage).toHaveAttribute('data-render-state', 'ready')
  await expect(stage.locator('canvas')).toHaveAttribute('data-earth-state', 'fallback')
  await expect(stage.locator('.sky')).toHaveCSS('background-image', /orbit-dawn\.jpg/)
  await expect(stage.getByRole('heading', { name: 'Echo-01', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'View from the ground', exact: true })).toBeVisible()
})

test('desktop Automatic loads a visible subset of the 8K Earth tiles at the Pages path', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const shipped = new Set((await readdir(new URL('../public/media/', import.meta.url)))
    .map(file => `/satellite-security-atlas/media/${file}`)
    .filter(path => earthDetailTile.test(path)))
  expect(shipped.size).toBeGreaterThan(1)

  const requested = new Set<string>()
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (earthDetailTile.test(path)) requested.add(path)
  })
  let releaseTiles!: () => void
  const heldTiles = new Promise<void>(resolve => { releaseTiles = resolve })
  await page.route(earthDetailTile, async route => {
    await heldTiles
    await route.continue()
  })

  try {
    await page.goto('./', { waitUntil: 'domcontentloaded' })
    const stage = page.getByRole('region', { name: 'Mission 3D view', exact: true })
    const canvas = stage.locator('canvas')
    const quality = stage.getByRole('combobox', { name: 'Rendering quality', exact: true })
    await expect(quality).toHaveValue('auto')
    await expect(canvas).toHaveAttribute('data-earth-state', 'ready')
    await expect(canvas).toHaveAttribute('data-earth-detail-tiles', '0')
    await expect(canvas).toHaveAttribute('data-earth-refinement', 'loading')
    await expect(stage.locator('.sky')).toHaveAttribute('data-playing', 'false')
    const paused = await canvas.getAttribute('data-orbit-seconds') ?? ''

    const firstTile = page.waitForResponse(response => earthDetailTile.test(response.url()))
    releaseTiles()
    const tile = await firstTile
    expect(tile.ok()).toBe(true)
    expect(tile.headers()['content-type']).toMatch(/^image\/webp\b/)
    expect(await tile.finished()).toBeNull()
    await expect(canvas).toHaveAttribute('data-earth-detail-tiles', /^[1-9]\d*$/)
    await expect(canvas).toHaveAttribute('data-earth-refinement', 'ready')
    await page.waitForLoadState('networkidle')
    expect([...requested].every(path => shipped.has(path))).toBe(true)
    expect(requested.size).toBeLessThan(shipped.size)

    const box = await canvas.boundingBox()
    if (!box) throw new Error('The atlas canvas is not visible.')
    const x = box.x + box.width * 0.62
    const y = box.y + box.height * 0.40
    const frames = () => canvas.evaluate(surface => Number(surface.getAttribute('data-frame-count')))
    const previousFrame = await frames()
    await page.mouse.move(x, y)
    await page.mouse.down()
    try {
      await page.mouse.move(x + 24, y, { steps: 4 })
      await expect.poll(frames).toBeGreaterThan(previousFrame)
      await expect(canvas).toHaveAttribute('data-earth-state', 'ready')
    } finally { await page.mouse.up() }
    await expect(canvas).toHaveAttribute('data-orbit-seconds', paused)
  } finally { releaseTiles() }
})

test.describe('Earth detail on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })

  test('Automatic stays on 4K while a missing Ultra HQ tile leaves the Earth visible', async ({ page }) => {
    const requested: string[] = []
    await page.route(earthDetailTile, route => {
      requested.push(route.request().url())
      return route.fulfill({ status: 404 })
    })
    const dayMap = page.waitForResponse(response => response.url().endsWith('/media/earth-blue-marble.webp'))
    await page.goto('./')
    const stage = page.getByRole('region', { name: 'Mission 3D view', exact: true })
    const canvas = stage.locator('canvas')
    const quality = stage.getByRole('combobox', { name: 'Rendering quality', exact: true })
    await expect(quality).toHaveValue('auto')
    expect((await dayMap).ok()).toBe(true)
    await expect(canvas).toHaveAttribute('data-earth-state', 'ready')
    await page.waitForLoadState('networkidle')
    expect(requested).toEqual([])

    await expect(quality.getByRole('option', { name: /^Ultra HQ\b/ })).toHaveAttribute('value', 'high')
    const missingTile = page.waitForResponse(response => earthDetailTile.test(response.url()))
    await quality.selectOption('high')
    const tile = await missingTile
    expect(tile.status()).toBe(404)
    expect(new URL(tile.url()).pathname).toMatch(/^\/satellite-security-atlas\/media\/earth-detail-/)

    const frames = () => canvas.evaluate(surface => Number(surface.getAttribute('data-frame-count')))
    const previousFrame = await frames()
    await canvas.press('ArrowRight')
    await expect.poll(frames).toBeGreaterThan(previousFrame)
    await expect(stage).toHaveAttribute('data-render-state', 'ready')
    await expect(canvas).toHaveAttribute('data-earth-state', 'ready')
    await expect(canvas).toHaveAttribute('data-earth-detail-tiles', '0')
    await expect(canvas).toHaveAttribute('data-earth-refinement', 'degraded')
  })

  test('the Ultra HQ link loads detail on a phone and retains the quality after reload', async ({ page }) => {
    const stage = page.getByRole('region', { name: 'Mission 3D view', exact: true })
    const quality = stage.getByRole('combobox', { name: 'Rendering quality', exact: true })
    const canvas = stage.locator('canvas')
    const checkUltra = async () => {
      await expect(page).toHaveURL(url => url.searchParams.get('quality') === 'ultra')
      await expect(quality).toHaveValue('high')
      await expect(canvas).toHaveAttribute('data-earth-detail-tiles', /^[1-9]\d*$/)
    }

    await page.goto('?quality=ultra')
    await checkUltra()
    await page.reload()
    await checkUltra()
  })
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
      await expect(nav.getByRole('button')).toHaveText(['Atlas', 'Ground stations', 'Matrix', 'Exercises', 'Assessments', 'Data'])
      await expect(page.getByRole('combobox', { name: 'Search assets, threats, and controls', exact: true })).toHaveAttribute('placeholder', 'Search the atlas…')
      await expect(page.getByRole('combobox', { name: 'Select mission', exact: true }).getByRole('option')).toHaveText('Echo-01')

      const stage = page.getByRole('region', { name: 'Mission 3D view', exact: true })
      await expect(stage).toHaveAttribute('data-render-state', 'ready')
      await expect(stage.locator('canvas')).toHaveAttribute('aria-description', /^Use the arrow keys to orbit/)
      await expect(stage.getByRole('button', { name: 'Select SOC in 3D', exact: true })).toHaveText('SOC')
      await expect(stage.getByRole('button', { name: 'Close-up', exact: true })).toHaveAttribute('title', 'Close-up')
      await expect(stage.getByRole('combobox', { name: 'Rendering quality', exact: true }).getByRole('option')).toHaveText(['Automatic', 'Light', 'Ultra HQ'])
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
  await expect(stage.locator('canvas')).toHaveAttribute('data-earth-refinement', 'ready')
  await expect(stage.locator('canvas')).toHaveAttribute('data-camera-motion', 'idle')
  const panel = page.getByRole('complementary', { name: 'Device test', exact: true })
  await panel.getByRole('button', { name: 'Prepare measurement', exact: true }).click()
  await expect(panel.getByRole('status')).toHaveText('Ready. Start dragging on the satellite.')
})

test('guided Pages demo keeps H2 evidence across SAT-04 review and exports the selected run', async ({ page }) => {
  // The hosted software GPU redraws the atlas on each return from SAT-04.
  // Allow for the entire round trip while retaining each assertion's timeout.
  test.setTimeout(90_000)
  await page.goto('./')
  await page.getByRole('button', { name: 'Start guided demo', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Command link antenna', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Open receiver cutaway', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Command receiver', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Start H2 exercise', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Incomplete key rotation', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Go to decision point', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'What evidence do you need before resuming command operations?', exact: true })).toBeVisible()
  const criteria = page.getByRole('button', { name: 'Show SAT-04 acceptance criteria', exact: true })
  const decision = page.getByRole('button', { name: 'Pause the affected command stream and verify recovery evidence' })
  const writeReport = page.getByRole('button', { name: 'Review results and write report' })
  await expect(writeReport).toHaveCount(0)
  await decision.click()
  await criteria.click()
  await expect(page.getByRole('heading', { name: 'Acceptance criteria', exact: true })).toBeInViewport()
  await expect(page.getByText('A fresh test command executes once in the simulator.', { exact: false })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('slider', { name: 'Exercise event' })).toHaveCount(0)
  await page.goBack()
  await expect(decision).toHaveAttribute('aria-pressed', 'true')
  await writeReport.click()
  const rationale = page.getByLabel('Decision rationale')
  const followUp = page.getByLabel('Open questions and follow-up')
  const ground = page.getByRole('checkbox', { name: /Ground station rotation log/ })
  const receiver = page.getByRole('checkbox', { name: /Command receiver status log/ })
  await rationale.fill('The two logs disagree about the active identifier.')
  await ground.check()
  await receiver.check()
  await followUp.fill('Confirm which contact the receiver log belongs to.')
  await criteria.click()
  await page.getByRole('button', { name: 'Return to H2 exercise' }).click()
  await expect(rationale).toHaveValue('The two logs disagree about the active identifier.')
  await expect(ground).toBeChecked()
  await expect(receiver).toBeChecked()
  await expect(followUp).toHaveValue('Confirm which contact the receiver log belongs to.')
  await page.getByRole('button', { name: 'Save exercise report' }).click()
  const download = page.getByRole('button', { name: 'Download exercise report' })
  await expect(download).toBeFocused()
  const saved = page.locator('.exercise-reports')
  await expect(saved).toContainText('Ground station rotation log')
  await expect(saved).toContainText('Command receiver status log')
  await expect(saved).not.toContainText('Link continuity test log')
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()])
  const report = await readFile(await file.path(), 'utf8')
  expect(report).toContain('**Mission** Echo-01')
  expect(report).toContain('The two logs disagree about the active identifier.')
  expect(report).toContain('### Ground station rotation log')
  expect(report).toContain('**Event ID** H2-2')
  expect(report).toContain('**Event ID** H2-3')
  expect(report).not.toContain('## Checks after the decision')
  expect(report).toContain('### Command receiver status log')
  expect(report).not.toContain('Link continuity test log')
  expect(report).toContain('Confirm which contact the receiver log belongs to.')
  expect(report).toContain('## Decision question\n\nWhat evidence do you need before resuming command operations?')
  expect(report).toContain('**SAT-04** Command authenticity and freshness')
  expect([...report.matchAll(/^- \*\*(SAT-\d+)\*\*/gm)].map(item => item[1])).toEqual(['SAT-04', 'SAT-19', 'SAT-20', 'SAT-21'])
  await criteria.click()
  await expect(page.getByRole('heading', { name: 'Acceptance criteria', exact: true })).toBeVisible()
  await expect(page.getByText('A fresh test command executes once in the simulator.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Finish guided demo', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Start guided demo', exact: true })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('slider', { name: 'Exercise event' })).toHaveValue('0')
  await expect(rationale).toHaveCount(0)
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
