import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('external interference opens from the atlas and evidence does not change a saved risk', async ({ page }) => {
  const title = 'Suspected external interference with satellite service'
  const rationale = 'Synthetic review of the available contact evidence.'
  const risks = page.getByRole('region', { name: 'Orbital risks', exact: true })
  const start = risks.getByRole('button', { name: title, exact: true })
  const card = page.getByRole('heading', { name: title, exact: true })
  const severity = page.locator('.risk-summary')

  await page.goto('/?lang=en')
  await expect(risks.getByRole('button', { name: 'Space debris conjunction alert', exact: true })).toBeVisible()
  await start.click()
  await expect(page).toHaveURL(url => url.searchParams.get('tilanne') === 'space-interference')
  await expect(card).toBeVisible()
  await page.goBack()
  await expect(start).toBeVisible()
  await expect(page).toHaveURL(url => !url.searchParams.has('tilanne'))
  await page.goForward()
  await expect(card).toBeVisible()

  await page.getByRole('button', { name: 'Assess risk', exact: true }).click()
  await expect(page).toHaveURL(url => url.searchParams.get('arviointi') === 'risk')
  await page.reload()
  const riskForm = page.getByRole('heading', { name: 'Record risk assessment', exact: true })
  await expect(riskForm).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Threat scenario', exact: true })).toHaveValue('space-interference')
  await page.goBack()
  await expect(card).toBeVisible()
  await page.goForward()
  await expect(riskForm).toBeVisible()
  const likelihood = page.getByLabel('Likelihood', { exact: true })
  const impact = page.getByLabel('Impact', { exact: true })
  await expect(likelihood).toHaveValue('')
  await expect(impact).toHaveValue('')
  await page.getByLabel('Assessment type', { exact: true }).selectOption({ label: 'Residual risk' })
  await page.getByLabel('Risk rationale', { exact: true }).fill(rationale)
  await page.getByLabel('Risk assessor', { exact: true }).fill('Test assessor')
  const save = page.getByRole('button', { name: 'Save risk assessment', exact: true })
  await save.click()
  await expect(likelihood).toBeFocused()
  await likelihood.selectOption('3')
  await save.click()
  await expect(impact).toBeFocused()
  await impact.selectOption('4')
  await save.click()
  await expect(page.getByText('Residual risk saved.', { exact: true })).toBeVisible()
  await page.goBack()
  await expect(card).toBeVisible()
  await expect(severity).toContainText('12 · Significant')
  await expect(severity).toContainText(rationale)

  const timeline = page.getByRole('region', { name: 'Evidence timeline', exact: true })
  const evidence = timeline.getByRole('group', { name: 'Evidence stages', exact: true })
  await expect(evidence.getByRole('button', { name: 'Disruption', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const check = evidence.getByRole('button', { name: 'Independent check', exact: true })
  await check.click()
  await expect(check).toHaveAttribute('aria-pressed', 'true')
  await expect(timeline.getByRole('heading', { name: 'A separate source corroborates the disruption', exact: true })).toBeVisible()
  await expect(severity).toContainText('12 · Significant')
  await expect(severity).toContainText(rationale)
  await page.reload()
  await expect(card).toBeVisible()
  await expect(severity).toContainText('12 · Significant')
  await expect(severity).toContainText(rationale)

  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Data', exact: true }).click()
  const [backup] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export JSON backup', exact: true }).click(),
  ])
  const data = JSON.parse(await readFile(await backup.path(), 'utf8'))
  expect(data.workspace.risks).toEqual([expect.objectContaining({
    scenarioId: 'space-interference',
    type: 'Jäännösriski',
    likelihood: 3,
    impact: 4,
    reason: rationale,
    reviewer: 'Test assessor',
  })])
})

test.describe('Finnish phone atlas', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })

  test('the debris card updates its evidence, selects a 3D part, and opens a control', async ({ page }) => {
    const title = 'Avaruusromun lähiohitusvaroitus'
    await page.goto('/?lang=fi')
    const risks = page.getByRole('region', { name: 'Kiertoradan riskit', exact: true })
    await risks.getByRole('button', { name: title, exact: true }).tap()
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
    await expect(page).toHaveURL(url => url.searchParams.get('tilanne') === 'debris-conjunction')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

    const timeline = page.getByRole('region', { name: 'Havaintojen eteneminen', exact: true })
    const evidence = timeline.getByRole('group', { name: 'Havaintovaiheet', exact: true })
    await expect(evidence.getByRole('button', { name: 'Varoitus', exact: true })).toHaveAttribute('aria-pressed', 'true')
    const observation = timeline.locator('[aria-live="polite"] > p').first()
    const before = await observation.innerText()
    const update = evidence.getByRole('button', { name: 'Seurantapäivitys', exact: true })
    await update.tap()
    await expect(update).toHaveAttribute('aria-pressed', 'true')
    await expect(observation).not.toHaveText(before)

    const inspector = page.getByRole('group', { name: 'Tarkastele 3D-mallissa', exact: true })
    const part = inspector.getByRole('button', { name: 'Aurinkopaneelit', exact: true })
    await part.tap()
    await expect(page).toHaveURL(url => url.searchParams.get('tilanne') === 'debris-conjunction' && url.searchParams.get('kohde') === 'wings')
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
    await expect(part).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: /^SAT-32\b/ }).tap()
    await expect(page.getByRole('heading', { name: 'Lähiohituksen epävarmuusarvio', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Hyväksymisehto', exact: true })).toBeVisible()
  })
})
