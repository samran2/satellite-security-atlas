import { expect, test } from '@playwright/test'
import { demoMission } from '../src/data/mission.ts'

test('guided demo follows the 3D parts, H2 decision, and SAT-04 with keyboard and history', async ({ page }) => {
  await page.goto('/?lang=en')
  const guide = page.getByRole('region', { name: 'Guided demo' })
  const sky = page.locator('.sky')
  await expect(guide).toHaveCount(0)
  await page.getByRole('button', { name: 'Pause background motion' }).click()
  await page.getByRole('button', { name: 'Start guided demo' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Command link antenna', exact: true })).toBeVisible()
  await guide.getByRole('button', { name: 'Open receiver cutaway' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Command receiver', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cutaway', exact: true })).toHaveAttribute('aria-pressed', 'true')

  await page.goBack()
  await expect(guide.getByRole('button', { name: 'Open receiver cutaway' })).toBeVisible()
  await page.goForward()
  await guide.getByRole('button', { name: 'Start H2 exercise' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Incomplete key rotation', exact: true })).toBeVisible()
  await guide.getByRole('button', { name: 'Go to decision point' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'What evidence do you need before resuming command operations?' })).toBeFocused()
  await expect(sky).toHaveCSS('animation-play-state', 'paused')

  await guide.getByRole('button', { name: 'Show SAT-04 acceptance criteria' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Acceptance criteria', exact: true })).toBeVisible()
  await guide.getByRole('button', { name: 'Finish guided demo' }).press('Enter')
  await expect(guide).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Start guided demo' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Exterior', exact: true })).toHaveAttribute('aria-pressed', 'true')

  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Incomplete key rotation', exact: true })).toBeVisible()
  await page.goForward()
  await expect(page.getByRole('button', { name: 'Start guided demo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Exterior', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => history.state?.pose)).toBeUndefined()
})

test('Finnish guided demo exits to free orbit from every step on a phone with reduced motion', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  })
  try {
    const page = await context.newPage()
    await page.goto('http://127.0.0.1:4173/?lang=fi')
    const start = page.getByRole('button', { name: 'Aloita ohjattu demo' })
    const guide = page.getByRole('region', { name: 'Ohjattu demo' })
    const exit = guide.getByRole('button', { name: 'Poistu ohjatusta demosta' })
    const receiver = guide.getByRole('button', { name: 'Avaa vastaanottimen leikkaus' })
    const exercise = guide.getByRole('button', { name: 'Aloita H2-harjoitus' })

    await expect(page.locator('.sky')).toHaveCSS('animation-play-state', 'paused')
    await start.tap()
    await exit.tap()
    await expect(start).toBeFocused()
    await start.tap()
    await receiver.tap()
    await exit.tap()
    await expect(start).toBeFocused()
    await start.tap()
    await receiver.tap()
    await exercise.tap()
    await exit.tap()
    await expect(start).toBeFocused()
    await expect(guide).toHaveCount(0)
    await expect(page.locator('.sky')).toHaveCSS('animation-play-state', 'paused')
  } finally { await context.close() }
})

test('a revised demo mission without H2 has no unusable guided route', async ({ page }) => {
  const mission = { ...demoMission, name: 'Kiertorata-testiprofiili', exercises: demoMission.exercises.filter(item => item.id !== 'H2') }
  await page.goto('/?nakym%C3%A4=data&lang=fi')
  await page.getByLabel('Valitse XLSX- tai JSON-tiedosto').setInputFiles({
    name: 'missio.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'kiertorata.mission', version: 1, mission })),
  })
  await page.getByText(/Missio · Kiertorata-testiprofiili · Ristiriita/).click()
  await page.getByLabel('Hyväksy tuotu muutos', { exact: true }).check()
  await page.getByRole('button', { name: 'Hyväksy tuonti' }).click()
  await expect(page.getByText('Valitut tiedot tuotu paikalliseen työtilaan.')).toBeVisible()
  await page.goto('/?lang=fi')
  await expect(page.getByRole('heading', { name: mission.name })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Aloita ohjattu demo' })).toHaveCount(0)
  await page.goto('/?kohde=antenna&opastus=1&lang=fi')
  await expect(page.getByRole('heading', { name: mission.name })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Ohjattu demo' })).toHaveCount(0)
})
