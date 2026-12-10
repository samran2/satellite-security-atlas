import { setTimeout as delay } from 'node:timers/promises'
import { expect, test } from '@playwright/test'

test('ground view opens from the atlas and follows browser history', async ({ page }) => {
  await page.goto('/?lang=en')
  const atlas = page.getByRole('region', { name: 'Mission 3D view' })
  const groundLink = page.getByRole('link', { name: 'View from the ground', exact: true })
  const ground = page.getByRole('heading', { name: 'Twilight pass', exact: true })
  await expect(atlas).toHaveAttribute('data-render-state', 'ready')
  await groundLink.click()
  await expect(page).toHaveURL(url => url.searchParams.get('view') === 'sky' && url.searchParams.get('lang') === 'en')
  await expect(ground).toBeVisible()

  await page.goBack()
  await expect(groundLink).toBeVisible()
  await expect(ground).toHaveCount(0)
  await page.goForward()
  await expect(ground).toBeVisible()
  await page.getByRole('button', { name: 'Return to 3D atlas', exact: true }).click()
  await expect(page).toHaveURL(url => !url.searchParams.has('view') && url.searchParams.get('lang') === 'en')
  await expect(atlas).toHaveAttribute('data-render-state', 'ready')
})

test('a ground pass runs at real-time speed and can be paused and restarted', async ({ page }) => {
  await page.goto('/?view=sky&lang=en')
  const pass = page.locator('[data-sky-pass]')
  const satellite = pass.locator('[data-sky-satellite]')
  const sample = () => satellite.evaluate(point => ({
    elapsed: Number(point.getAttribute('data-elapsed-seconds')),
    wall: performance.now() / 1000,
    position: getComputedStyle(point).transform,
  }))
  await expect(pass).toHaveAttribute('data-playing', 'true')
  await expect(satellite).toHaveAttribute('data-elapsed-seconds', /^\d/)
  const start = await sample()
  await expect.poll(async () => (await sample()).elapsed).toBeGreaterThan(start.elapsed + 0.6)
  const end = await sample()
  expect(end.position).not.toBe(start.position)
  expect(Math.abs((end.elapsed - start.elapsed) - (end.wall - start.wall))).toBeLessThan(0.20)

  await pass.getByRole('button', { name: 'Pause pass', exact: true }).click()
  await expect(pass).toHaveAttribute('data-playing', 'false')
  const paused = await sample()
  await delay(240)
  expect(await sample()).toMatchObject({ elapsed: paused.elapsed, position: paused.position })
  await pass.getByRole('button', { name: 'Restart pass', exact: true }).click()
  await expect(pass).toHaveAttribute('data-playing', 'false')
  await expect.poll(async () => (await sample()).elapsed).toBe(0)
  await pass.getByRole('button', { name: 'Play pass', exact: true }).click()
  await expect(pass).toHaveAttribute('data-playing', 'true')
  await expect.poll(async () => (await sample()).elapsed).toBeGreaterThan(0)
})

test.describe('phone with reduced motion', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })

  test('the Finnish ground deep link fits the screen and stays paused until tapped', async ({ page }) => {
    await page.goto('/?view=sky&lang=fi')
    const pass = page.locator('[data-sky-pass]')
    await expect(pass.getByRole('heading', { name: 'Hämäräylilento', exact: true })).toBeVisible()
    await expect(pass).toHaveAttribute('data-playing', 'false')
    await expect(pass.locator('[data-sky-satellite]')).toHaveAttribute('data-elapsed-seconds', '0.00')
    const size = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: window.innerWidth }))
    expect(size.document).toBeLessThanOrEqual(size.viewport)

    await pass.getByRole('button', { name: 'Toista ylilento', exact: true }).tap()
    await expect(pass).toHaveAttribute('data-playing', 'true')
    await pass.getByRole('button', { name: 'Pysäytä ylilento', exact: true }).tap()
    await expect(pass).toHaveAttribute('data-playing', 'false')
    await pass.getByRole('button', { name: 'Palaa 3D-atlakseen', exact: true }).tap()
    await expect(page.getByRole('link', { name: 'Katso maanpinnalta', exact: true })).toBeVisible()
  })
})
