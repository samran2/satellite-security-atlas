import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

test('English view localizes the 3D demo, evidence, exercises, and assessment controls', async ({ page }) => {
  // This route crosses two 3D views, the matrix, a decision, a save and a reload.
  // Stop continuous redraws on the software GPU. Keep each assertion's timeout.
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('?lang=en')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page).toHaveTitle('Orbit Atlas — Satellite Security Atlas')
  await expect(page.locator('.stage')).toHaveAttribute('data-render-state', 'ready')
  await expect(page.getByText('SAR Earth observation', { exact: false }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Select SAR antenna in 3D', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Select Command link antenna in 3D', exact: true }).click()
  await page.getByRole('button', { name: 'Open command receiver' }).click()
  await expect(page.getByRole('heading', { name: 'Command receiver', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Earlier command repeats SAT-04' }).click()
  await page.getByRole('button', { name: 'SAT-04 Command authenticity and freshness' }).click()
  await expect(page.getByText('A fresh test command executes once in the simulator.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Show in matrix' }).click()
  await expect(page.getByRole('heading', { name: 'Control matrix', exact: true })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Prevent', exact: true })).toBeVisible()
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Exercises', exact: true }).click()
  await page.getByRole('button', { name: /H2 Incomplete key rotation/ }).click()
  await page.getByRole('slider', { name: 'Exercise event' }).press('End')
  await expect(page.getByRole('heading', { name: 'What evidence do you need before resuming command operations?' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Assessments', exact: true }).click()
  await page.getByRole('combobox', { name: 'Control', exact: true }).selectOption('SAT-04')
  await page.getByLabel('Implementation status').selectOption({ label: 'Gap' })
  await page.getByLabel('Assessor name').fill('Test assessor')
  await page.getByRole('button', { name: 'Save assessment' }).click()
  await expect(page.getByText('Assessment saved.', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByLabel('Implementation status')).toHaveValue('Puute')
})

test('English asset cards localize interface explanations and control titles', async ({ page }) => {
  await page.goto('?lang=en&kuva=close&kohde=wings')
  await expect(page.getByRole('heading', { name: 'Solar arrays', exact: true })).toBeVisible()
  await expect.soft(page.getByText('Power generation determines the platform and payload energy margins.', { exact: true })).toBeVisible()

  await page.goto('?lang=en&kuva=cutaway&kohde=receiver&kerros=controls')
  await expect(page.getByRole('heading', { name: 'Command receiver', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /SAT-04 · Command authenticity and freshness/ })).toBeVisible()
})

test('English workbook preview and assessment localize the generated baseline note', async ({ page }) => {
  const workbook = fileURLToPath(new URL('./fixtures/kiertorata-v0.2-testi.xlsx', import.meta.url))
  const baseline = 'Baseline imported from a workbook.'
  await page.goto('?nakym%C3%A4=data&lang=en')
  await page.getByLabel('Choose an XLSX or JSON file', { exact: true }).setInputFiles(workbook)
  const preview = page.getByRole('region', { name: 'Import preview', exact: true })
  await preview.getByText('SAT-04 · Imported assessment', { exact: true }).click()
  await expect(preview.getByRole('cell', { name: baseline, exact: true })).toBeVisible()
  await preview.getByRole('button', { name: 'Apply import', exact: true }).click()
  await expect(page.getByText('Selected data imported into the local workspace.', { exact: true })).toBeVisible()

  await page.goto('?nakym%C3%A4=worklog&suojaus=SAT-04&lang=en')
  const assessment = page.getByRole('complementary', { name: 'Assessments and remediation', exact: true })
  await expect(assessment.locator('.assessment-details').getByText(baseline, { exact: true })).toBeVisible()
  const rationale = assessment.getByLabel('Rationale or observed gap', { exact: true })
  await expect(rationale).toHaveAttribute('placeholder', baseline)
  await expect(rationale).toHaveValue('')
  const history = assessment.locator('details.saved-item').filter({ hasText: /2026-12-09 · .* · XLSX/ })
  await history.locator('summary').click()
  await expect(history.getByText(baseline, { exact: true })).toBeVisible()
})
