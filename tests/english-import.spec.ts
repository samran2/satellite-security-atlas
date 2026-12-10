import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { emptyWorkspace } from '../src/domain/workspace.ts'

const dataUrl = '?nakym%C3%A4=data&lang=en'
const workbook = fileURLToPath(new URL('./fixtures/kiertorata-v0.2-testi.xlsx', import.meta.url))
const duplicateWorkbook = fileURLToPath(new URL('./fixtures/kiertorata-kahdentunut-tunnus.xlsx', import.meta.url))

test('English data tools localize dynamic workbook errors and keep user rationale verbatim', async ({ page }) => {
  await page.goto(dataUrl)
  const input = page.locator('input[type="file"]')
  await expect(input).toBeEnabled()
  await input.setInputFiles(duplicateWorkbook)
  await expect(page.getByText('Assessment, row 35 · Duplicate identifier SAT-01.', { exact: true })).toBeVisible()

  await input.setInputFiles(workbook)
  await page.getByText('Items to review (1)', { exact: true }).click()
  await expect(page.getByText('SAT-10 · source reference TESTI-LAHDE needs review.', { exact: true })).toBeVisible()

  const risk = {
    id: 'preview-risk', missionId: 'kiertorata-01', scenarioId: 'space-interference',
    type: 'Jäännösriski', likelihood: 3, impact: 4, reason: 'Valmis', reviewer: 'User',
    assessedOn: '2026-12-11', createdAt: '2026-12-11T00:00:00.000Z',
  }
  const backup = { format: 'kiertorata.workspace', version: 1, workspace: { ...emptyWorkspace(), risks: [risk] } }
  await input.setInputFiles({ name: 'risk-preview.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) })
  await page.getByText('Risk assessment · space-interference', { exact: true }).click()
  await expect(page.getByRole('cell', { name: 'Residual risk', exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Valmis', exact: true })).toBeVisible()

  const invalidEnum = { ...backup, workspace: { ...backup.workspace, risks: [{ ...risk, type: 'Residual risk' }] } }
  await input.setInputFiles({ name: 'invalid-enum.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(invalidEnum)) })
  await expect(page.getByRole('alert')).toContainText('risks.0.type — Invalid option')
  await expect(page.getByRole('alert')).toContainText('Jäännösriski')

  risk.scenarioId = 'missing-scenario'
  await input.setInputFiles({ name: 'invalid-risk.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) })
  await expect(page.getByRole('alert').getByText('Risk assessment preview-risk is missing a threat scenario.', { exact: true })).toBeVisible()
  const [exported] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export JSON backup', exact: true }).click(),
  ])
  expect(exported.suggestedFilename()).toMatch(/^orbit-atlas-backup-\d{4}-\d{2}-\d{2}\.json$/)
})

test('English data page remains usable when local storage is unavailable', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(globalThis, 'indexedDB', { value: undefined }))
  await page.goto(dataUrl)
  await expect(page.getByRole('alert').getByText('Local storage · Local storage is unavailable.', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export JSON backup', exact: true })).toBeDisabled()
})
