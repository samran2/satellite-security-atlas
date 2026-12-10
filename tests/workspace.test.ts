import assert from 'node:assert/strict'
import test from 'node:test'
import { IDBFactory } from 'fake-indexeddb'
import { demoMission, isBuiltInOrbitalRisk } from '../src/data/mission.ts'
import { MAX_TRANSFER_BYTES, MAX_WORKSPACE_BYTES } from '../src/domain/limits.ts'
import { parseRoute, routeUrl } from '../src/domain/navigation.ts'
import { openRepository } from '../src/domain/repository.ts'
import type { Assessment, Evidence, Workspace } from '../src/domain/schema.ts'
import { exportWorkspace, planJson } from '../src/domain/transfer.ts'
import { coverageOf, emptyWorkspace, latestAssessment, mayConfirm, missionList, riskLevel, statusOf, validateWorkspace } from '../src/domain/workspace.ts'

const date = '2026-12-09'
const time = `${date}T10:00:00.000Z`
const missionId = demoMission.id
const assessment: Assessment = {
  id: 'assessment-a', missionId, controlId: 'SAT-04', reviewer: 'Arvioija', applicability: 'Soveltuu', implementation: 'Toteutettu',
  origin: 'Paikallinen', comment: 'Varmista paikallinen näyttö.', assessedOn: date, createdAt: time, evidenceId: 'proof-a',
}
const proof: Evidence = {
  id: 'proof-a', missionId, controlId: 'SAT-04', reference: 'TESTIRAPORTTI-04', result: 'Hyväksymisehdon mukainen tulos.', passes: true, recordedAt: time,
}
const applicable: Workspace = { ...emptyWorkspace(), assessments: [assessment], evidence: [proof] }

test('only separately confirmed applicable protection counts as verified', () => {
  assert.deepEqual(coverageOf(emptyWorkspace(), demoMission), { verified: 0, applicable: 0, excluded: 0, unknown: 33 })
  assert.equal(mayConfirm(assessment, { ...proof, result: '' }), false)
  assert.equal(mayConfirm(assessment, { ...proof, passes: false }), false)
  assert.equal(mayConfirm({ ...assessment, origin: 'XLSX' }, proof), false)
  assert.equal(mayConfirm(assessment, proof), true)
  assert.equal(statusOf(assessment), 'Toteutettu')
  const confirmed: Assessment = { ...assessment, confirmation: { confirmedAt: time, reviewer: 'Vahvistaja' } }
  const excluded: Assessment = { ...assessment, controlId: 'SAT-05', id: 'excluded', applicability: 'Ei sovellu', comment: 'Rajaus', evidenceId: undefined }
  assert.deepEqual(coverageOf({ ...applicable, assessments: [confirmed, excluded] }, demoMission), { verified: 1, applicable: 1, excluded: 1, unknown: 31 })
  assert.equal(riskLevel(4, 5).label, 'Korkea')
})

test('IDB rejects invalid and stale writes atomically and persists a reopen', async () => {
  const factory = new IDBFactory()
  const db = await openRepository('atomic', factory)
  const saved = await db.update(() => applicable)
  assert.equal(saved.revision, 1)
  await assert.rejects(() => db.update(data => ({ ...data, evidence: [] })), /näyttöviite/)
  await assert.rejects(() => db.update(data => data, 0), /muuttunut/)
  assert.deepEqual(await db.read(), saved)
  db.close()
  const opened = await openRepository('atomic', factory)
  assert.equal(latestAssessment(await opened.read(), missionId, 'SAT-04')?.reviewer, 'Arvioija')
  opened.close()
})

function fixtureV1(factory: IDBFactory, name: string, value: unknown) {
  return new Promise<void>((resolve, reject) => {
    const request = factory.open(name, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('local').put(value, 'workspace')
    request.onsuccess = () => { request.result.close(); resolve() }
    request.onerror = () => reject(request.error)
  })
}

function inspectV1(factory: IDBFactory, name: string) {
  return new Promise<unknown>((resolve, reject) => {
    const request = factory.open(name, 1)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      const row = db.transaction('local').objectStore('local').get('workspace')
      row.onsuccess = () => { db.close(); resolve(row.result) }
      row.onerror = () => { db.close(); reject(row.error) }
    }
  })
}

test('migration succeeds on v1 and leaves the previous database intact when validation fails', async () => {
  const factory = new IDBFactory()
  const v1 = { ...applicable, schemaVersion: 1 }
  await fixtureV1(factory, 'valid', v1)
  const db = await openRepository('valid', factory)
  assert.equal((await db.read()).schemaVersion, 2)
  assert.equal((await db.read()).evidence[0].reference, proof.reference)
  db.close()
  const bad = { ...v1, evidence: [] }
  await fixtureV1(factory, 'invalid', bad)
  await assert.rejects(openRepository('invalid', factory), /näyttöviite/)
  assert.deepEqual(await inspectV1(factory, 'invalid'), bad)
})

test('JSON round-trip is idempotent and an unselected conflict preserves local content', () => {
  const snapshot = exportWorkspace(applicable)
  const plan = planJson(emptyWorkspace(), snapshot)
  const imported = plan.apply(emptyWorkspace(), new Set())
  assert.deepEqual(imported.assessments, applicable.assessments)
  assert.deepEqual(imported.evidence, applicable.evidence)
  assert.equal(planJson(imported, snapshot).changes.length, 0)
  const local: Workspace = { ...applicable, assessments: [{ ...assessment, reviewer: 'Toinen paikallinen arvioija' }] }
  const conflict = planJson(local, snapshot)
  assert.equal(conflict.changes.filter(change => change.conflict).length, 1)
  assert.equal(conflict.apply(local, new Set()), local)
  const selected = new Set(conflict.changes.map(change => change.id))
  assert.deepEqual(conflict.apply(local, selected).assessments, applicable.assessments)
})

test('renaming Echo-01 preserves earlier backups, links, and user-supplied mission names', () => {
  const privateMission = { ...demoMission, id: 'my-private-mission', name: 'Kiertorata-01' }
  const description = 'Käyttäjän oma kuvaus.'
  for (const name of ['Kiertorata-01', 'Orbit-01']) {
    const stored = { ...applicable, missions: [{ ...demoMission, name, description }, privateMission] }
    const restored = validateWorkspace(stored)
    assert.deepEqual(restored.missions.map(mission => mission.name), ['Echo-01', privateMission.name])
    assert.deepEqual(restored.assessments, applicable.assessments)
    assert.equal(restored.missions[0].description, description)

    const backup = JSON.stringify({ format: 'kiertorata.workspace', version: 1, workspace: stored })
    const base = emptyWorkspace()
    const plan = planJson(base, backup)
    const imported = plan.apply(base, new Set(plan.changes.map(change => change.id)))
    assert.deepEqual(JSON.parse(exportWorkspace(imported)).workspace.missions, JSON.parse(JSON.stringify(restored.missions)))
    assert.deepEqual(imported.assessments, applicable.assessments)

    const page = '/satellite-security-atlas/'
    const oldLink = new URL(`https://example.test${page}?missio=kiertorata-01&kuva=cutaway&kohde=receiver&suojaus=SAT-04`)
    const { route, missing } = parseRoute(oldLink, missionList(imported))
    assert.deepEqual(missing, [])
    assert.equal(route.missionId, 'kiertorata-01')
    assert.equal(route.assetId, 'receiver')
    assert.equal(route.controlId, 'SAT-04')
    assert.equal(route.view, 'cutaway')
    assert.equal(routeUrl({ ...route, missionId: privateMission.id }, page), page)
    assert(routeUrl({ ...route, missionId: privateMission.id }, page, true).includes('missio=my-private-mission'))
  }
  const customDemo = { ...demoMission, name: 'Käyttäjän satelliitti' }
  assert.equal(validateWorkspace({ ...emptyWorkspace(), missions: [customDemo] }).missions[0].name, customDemo.name)
})

function legacyDemoMission() {
  const newScenarioIds = ['space-interference', 'debris-conjunction']
  return {
    ...demoMission,
    scenarios: demoMission.scenarios.filter(scenario => !newScenarioIds.includes(scenario.id)),
    controls: demoMission.controls.slice(0, 27),
    references: demoMission.references.filter(reference => !['ITU SIRRS', 'NASA CARA'].includes(reference.id)),
    mappings: demoMission.mappings.filter(mapping => !newScenarioIds.includes(mapping.scenarioId)),
  }
}

test('older built-in mission copies gain orbital risks and retain existing records', () => {
  const legacyDemo = legacyDemoMission()
  const privateMission = { ...legacyDemo, id: 'my-private-mission', name: 'Private satellite' }
  const legacy = { ...applicable, missions: [legacyDemo, privateMission] }
  const base = emptyWorkspace()
  const plan = planJson(base, JSON.stringify({ format: 'kiertorata.workspace', version: 1, workspace: legacy }))
  const imported = plan.apply(base, new Set())
  const [restoredDemo, restoredPrivate] = missionList(imported)
  assert.deepEqual(restoredDemo, demoMission)
  assert.ok(isBuiltInOrbitalRisk(restoredDemo, restoredDemo.scenarios.find(scenario => scenario.id === 'debris-conjunction')!))
  assert.deepEqual(restoredPrivate, JSON.parse(JSON.stringify(privateMission)))
  assert.deepEqual(imported.assessments, applicable.assessments)
  assert.deepEqual(imported.evidence, applicable.evidence)
  assert.equal(planJson(imported, exportWorkspace(imported)).changes.length, 0)

  const existingScenario = { ...legacyDemo.scenarios[0], id: 'debris-conjunction', title: 'Private conjunction scenario' }
  const edited = { ...legacyDemo, scenarios: [...legacyDemo.scenarios, existingScenario] }
  const upgraded = validateWorkspace({ ...legacy, missions: [edited] }).missions[0]
  assert.deepEqual(upgraded.scenarios.find(scenario => scenario.id === 'debris-conjunction'), existingScenario)
  assert.equal(isBuiltInOrbitalRisk(upgraded, existingScenario), false)
  assert.ok(upgraded.scenarios.some(scenario => scenario.id === 'space-interference'))
  assert.ok(!upgraded.controls.some(control => control.id === 'SAT-33'))
})

test('a near-limit backup preserves explicit missions and can omit the implicit demo', () => {
  const legacyDemo = legacyDemoMission()
  const privateMission = { ...legacyDemo, id: 'my-private-mission', name: 'Ääriarvojen tarkistus' }
  const encodeSize = (text: string) => new TextEncoder().encode(text).length
  const compactSize = (data: Workspace) => encodeSize(JSON.stringify(data))
  const blank = emptyWorkspace()
  const record = (index: number): Evidence => ({
    ...proof, id: 'limit-proof-' + String(index).padStart(4, '0'), result: 'ää'.repeat(2250),
  })

  for (const explicit of [false, true]) {
    const storedDemo = explicit ? { ...legacyDemo, description: 'Käyttäjän oma kuvaus.' } : legacyDemo
    const legacyPortable = { ...blank, missions: [storedDemo, privateMission] }
    const recordSize = encodeSize(JSON.stringify(record(0))) + 1
    const count = Math.floor((MAX_WORKSPACE_BYTES - compactSize(legacyPortable)) / recordSize)
    const evidence = Array.from({ length: count }, (_, index) => record(index))
    assert.ok(compactSize({ ...legacyPortable, evidence }) <= MAX_WORKSPACE_BYTES)
    assert.ok(compactSize({ ...legacyPortable, missions: [demoMission, privateMission], evidence }) > MAX_TRANSFER_BYTES)

    const missions = explicit ? legacyPortable.missions : [privateMission]
    const current = validateWorkspace({ ...blank, missions, evidence })
    const backup = exportWorkspace(current)
    assert.ok(encodeSize(backup) <= MAX_TRANSFER_BYTES)
    // Serialized mission definitions omit undefined properties.
    assert.deepEqual(JSON.parse(backup).workspace.missions, JSON.parse(JSON.stringify(missions)))
    const plan = planJson(blank, backup)
    const restored = plan.apply(blank, new Set(plan.changes.map(change => change.id)))
    assert.deepEqual(restored.missions, JSON.parse(JSON.stringify(current.missions)))
    assert.deepEqual(restored.evidence, evidence)
    assert.equal(planJson(restored, exportWorkspace(restored)).changes.length, 0)
  }
})
