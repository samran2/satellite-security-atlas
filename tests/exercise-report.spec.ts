import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { demoMission } from '../src/data/mission.ts'
import { makeTimeline } from '../src/domain/exercise.ts'
import { emptyWorkspace } from '../src/domain/workspace.ts'

async function downloadReport(page: Page, exerciseId: string, buttonName: string) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: buttonName, exact: true }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(new RegExp(`^orbit-atlas-${exerciseId}-.*\\.md$`))
  return readFile(await download.path(), 'utf8')
}

test('H2 exports the selected evidence in English after a reload', async ({ page }) => {
  await page.goto('/?nakym%C3%A4=exercises&harjoitus=H2&lang=en')
  const timeline = page.getByRole('slider', { name: 'Exercise event' })
  await timeline.press('End')
  await page.getByRole('button', { name: 'Pause the affected command stream and verify recovery evidence' }).click()
  await timeline.press('End')
  await page.getByLabel('Decision rationale').fill('Compare the receiver status with the continuity log.\n\n<Example> [note]')
  await page.getByRole('checkbox', { name: /Command receiver status log/ }).check()
  await page.getByRole('checkbox', { name: /Link continuity test log/ }).check()
  await page.getByLabel('Open questions and follow-up').fill('Confirm the timestamp during the next review.')
  await page.getByRole('button', { name: 'Save exercise report' }).click()
  await expect(page.getByText('Exercise report saved locally.', { exact: true })).toBeVisible()
  await page.reload()
  await page.locator('summary').filter({ hasText: 'H2 ·' }).click()

  const report = await downloadReport(page, 'H2', 'Download exercise report')
  expect(report).toContain('# Exercise report · H2 · Incomplete key rotation')
  expect(report).toContain('**Mission** Echo-01')
  expect(report).toMatch(/\*\*Run ID\*\* [\da-f-]{36}/)
  const [basis, checks] = report.split('## Checks after the decision')
  expect(basis).toContain('**Event ID** H2-3')
  expect(basis).not.toContain('Link continuity test log')
  expect(checks).toContain('**Event ID** H2-6')
  expect(checks).not.toContain('Command receiver status log')
  expect(report).toContain('## Decision\n\nPause the affected command stream and verify recovery evidence')
  expect(report).toContain('## Decision rationale')
  expect(report).toContain('Compare the receiver status with the continuity log.')
  expect(report).toContain('&lt;Example&gt; \\[note\\]')
  expect(report).toContain('### Command receiver status log')
  expect(report).toContain('### Link continuity test log')
  expect(report).toContain('**Uncertainty** Check when the status arrived')
  expect(report).toContain('Confirm the timestamp during the next review.')
  expect(report).toContain('**Dataset version** ' + demoMission.datasetVersion)
  expect(report).toContain('## Decision question\n\nWhat evidence do you need before resuming command operations?')
  expect(report.split('## Control references\n\n')[1].trim().split('\n')).toEqual([
    '- **SAT-04** Command authenticity and freshness',
    '- **SAT-19** Key usage boundaries',
    '- **SAT-20** Key rotation state reconciliation',
    '- **SAT-21** Controlled key replacement',
  ])
  expect(report).not.toContain('Ground station rotation log')
  expect(report).not.toContain('Command receiver test log')

  const updated = {
    ...demoMission, name: 'Updated mission', datasetVersion: '1.2',
    exercises: demoMission.exercises.map(item => ({ ...item, title: 'Updated exercise' })),
    controls: demoMission.controls.map(item => ({ ...item, title: 'Updated control' })),
  }
  await page.goto('/?nakym%C3%A4=data&lang=en')
  await page.locator('input[type=file]').setInputFiles({
    name: 'revision.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'kiertorata.mission', version: 1, mission: updated })),
  })
  await page.getByText('Mission · Updated mission', { exact: false }).click()
  await page.getByLabel('Accept incoming change', { exact: true }).check()
  await page.getByRole('button', { name: 'Apply import' }).click()
  await expect(page.getByText('Selected data imported into the local workspace.')).toBeVisible()
  await page.goto('/?nakym%C3%A4=exercises&harjoitus=H2&lang=en')
  await expect(page.getByRole('heading', { name: 'Updated exercise' })).toBeVisible()
  await page.locator('summary').filter({ hasText: 'H2 ·' }).click()
  expect(await downloadReport(page, 'H2', 'Download exercise report')).toBe(report)
  await page.goto('/?nakym%C3%A4=exercises&harjoitus=H2&lang=fi')
  await page.locator('summary').filter({ hasText: 'H2 ·' }).click()
  const translated = await downloadReport(page, 'H2', 'Lataa harjoitusraportti')
  expect(translated).toContain('# Harjoitusmuistio · H2 · Keskeneräinen avainvaihto')
  expect(translated).toContain('**SAT-04** Komentojen aitous ja tuoreus')
  expect(translated).toContain('Compare the receiver status with the continuity log.')
  expect(translated).not.toContain('Updated')
})

test('H4 exports the product provenance evidence in Finnish', async ({ page }) => {
  await page.goto('/?nakym%C3%A4=exercises&harjoitus=H4&lang=fi')
  const timeline = page.getByRole('slider', { name: 'Harjoituksen tapahtuma' })
  await timeline.press('End')
  await page.getByRole('button', { name: 'Pysäytä jakelu ja jäljitä sekä korvaa jaettu versio' }).click()
  await timeline.press('End')
  await page.getByLabel('Päätöksen perustelu').fill('Valitsin vastaanottajat ja korvaavan tuotteen todisteiksi.')
  await page.getByRole('checkbox', { name: /Jakelurekisteri/ }).check()
  await page.getByRole('checkbox', { name: /Korvatun tuotteen muistio/ }).check()
  await page.getByLabel('Avoimet kysymykset ja jatkotoimet').fill('Vahvista oikea prosessointiversio.')
  await page.getByRole('button', { name: 'Tallenna harjoitusmuistio' }).click()
  await page.locator('summary').filter({ hasText: 'H4 ·' }).click()

  const report = await downloadReport(page, 'H4', 'Lataa harjoitusraportti')
  expect(report).toContain('# Harjoitusmuistio · H4 · Virheellinen datatuote')
  expect(report).toContain('**Missio** Echo-01')
  const [basis, checks] = report.split('## Tarkistukset päätöksen jälkeen')
  expect(basis).toContain('**Tapahtumatunnus** H4-3')
  expect(basis).not.toContain('Korvatun tuotteen muistio')
  expect(checks).toContain('**Tapahtumatunnus** H4-5')
  expect(report).toContain('## Päätös\n\nPysäytä jakelu ja jäljitä sekä korvaa jaettu versio')
  expect(report).toContain('Valitsin vastaanottajat ja korvaavan tuotteen todisteiksi.')
  expect(report).toContain('### Jakelurekisteri')
  expect(report).toContain('### Korvatun tuotteen muistio')
  expect(report).toContain('Vahvista oikea prosessointiversio.')
  expect(report).toContain('**Aineistoversio** ' + demoMission.datasetVersion)
  expect(report).toContain('## Päätöskysymys\n\nMiten estät poikkeavan datatuotteen jatkokäytön?')
  expect(report.split('## Suojausviitteet\n\n')[1].trim().split('\n')).toEqual([
    '- **SAT-16** Datatuotteen alkuperäketju',
    '- **SAT-17** Datatuotteen eheyden tarkistus',
    '- **SAT-18** Virheellisen tuotteen korvaus',
  ])
  expect(report).not.toContain('Tuotteen eheyden tarkistus')
})

test('earlier workspaces still export one report at a time', async ({ page }) => {
  const assetIds = new Set(demoMission.assets.map(asset => asset.id))
  const runs = ['H2', 'H4'].map(id => {
    const exercise = demoMission.exercises.find(item => item.id === id)!
    const { decisions, events } = makeTimeline(exercise, 1842, assetIds)
    return {
      id: `legacy-${id}`, missionId: demoMission.id, exerciseId: id, seed: 1842, completedAt: '2026-12-10T12:00:00.000Z',
      decision: decisions.find(item => item.accepted)!.label, reason: `Aiempi harjoitus ${id}.`, events,
    }
  })
  const legacyDemo = { ...demoMission, name: 'Orbit-01' }
  const backup = { format: 'kiertorata.workspace', version: 1, workspace: { ...emptyWorkspace(), missions: [legacyDemo], runs } }
  await page.goto('/?nakym%C3%A4=data&lang=fi')
  await page.getByLabel('Valitse XLSX- tai JSON-tiedosto').setInputFiles({
    name: 'aiempi-varmuuskopio.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.getByRole('button', { name: 'Hyväksy tuonti' }).click()
  await expect(page.getByText('Valitut tiedot tuotu paikalliseen työtilaan.')).toBeVisible()
  await page.getByRole('navigation', { name: 'Päänavigaatio' }).getByRole('button', { name: 'Harjoitukset' }).click()
  await page.locator('summary').filter({ hasText: 'H2 ·' }).click()

  const report = await downloadReport(page, 'H2', 'Lataa harjoitusraportti')
  expect(report).toContain('Aiempi harjoitus H2.')
  expect(report).toContain('**Missio** Echo-01')
  expect(report).toContain('Tallennetussa muistiossa ei ole havaintovalintaa.')
  expect(report).toContain('Tämän vanhan raportin mission ja harjoituksen nimet tulevat nykyisestä aineistosta.')
  expect(report).toContain('## Tarkistukset päätöksen jälkeen')
  expect(report).toContain('Tuloksen tarkistus · Tarkistettu')
  expect(report).toContain('SAT-04, SAT-19, SAT-20, SAT-21')
  expect(report).not.toContain('Aiempi harjoitus H4.')
  expect(report).not.toContain('SAT-16')
})
