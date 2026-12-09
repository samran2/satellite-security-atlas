import assert from 'node:assert/strict'
import test from 'node:test'
import { IDBFactory } from 'fake-indexeddb'
import { demoMission } from '../src/data/mission.ts'
import { openRepository } from '../src/domain/repository.ts'
import type { Assessment, Evidence, Workspace } from '../src/domain/schema.ts'
import { exportWorkspace, planJson } from '../src/domain/transfer.ts'
import { coverageOf, emptyWorkspace, latestAssessment, mayConfirm, riskLevel, statusOf } from '../src/domain/workspace.ts'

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
  assert.deepEqual(coverageOf(emptyWorkspace(), demoMission), { verified: 0, applicable: 0, excluded: 0, unknown: 27 })
  assert.equal(mayConfirm(assessment, { ...proof, result: '' }), false)
  assert.equal(mayConfirm(assessment, { ...proof, passes: false }), false)
  assert.equal(mayConfirm({ ...assessment, origin: 'XLSX' }, proof), false)
  assert.equal(mayConfirm(assessment, proof), true)
  assert.equal(statusOf(assessment), 'Toteutettu')
  const confirmed: Assessment = { ...assessment, confirmation: { confirmedAt: time, reviewer: 'Vahvistaja' } }
  const excluded: Assessment = { ...assessment, controlId: 'SAT-05', id: 'excluded', applicability: 'Ei sovellu', comment: 'Rajaus', evidenceId: undefined }
  assert.deepEqual(coverageOf({ ...applicable, assessments: [confirmed, excluded] }, demoMission), { verified: 1, applicable: 1, excluded: 1, unknown: 25 })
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
