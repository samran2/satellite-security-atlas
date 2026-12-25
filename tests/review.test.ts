import assert from 'node:assert/strict'
import test from 'node:test'
import { demoMission as mission } from '../src/data/mission.ts'
import { fieldNote } from '../src/data/fieldNotes.ts'
import { parseRoute, routeUrl } from '../src/domain/navigation.ts'
import { matchesFilter, missionReview, verificationPreview } from '../src/domain/review.ts'
import type { Assessment, RiskAssessment } from '../src/domain/schema.ts'
import { emptyWorkspace } from '../src/domain/workspace.ts'
import { reviewBrief } from '../src/ui/reviewBrief.ts'

const missionId = mission.id
const date = '2026-12-25'
const createdAt = date + 'T09:00:00.000Z'
const assessment: Assessment = {
  id: 'a', missionId, controlId: 'SAT-14', origin: 'Paikallinen', reviewer: 'private reviewer', createdAt,
  assessedOn: date, comment: 'private evidence', applicability: 'Soveltuu', implementation: 'Puute',
}
const rating: RiskAssessment = {
  id: 'r', missionId, scenarioId: 'clock-conflict', type: 'Jäännösriski', likelihood: 5, impact: 4,
  assessedOn: date, createdAt, reviewer: 'private reviewer', reason: 'private reason',
}

test('every exercise has a bilingual, attributed field note, with no inheritance by a matching ID alone', () => {
  const sources = new Set<string>()
  for (const scenario of mission.scenarios) {
    const en = fieldNote(mission, scenario, 'en')
    const fi = fieldNote(mission, scenario, 'fi')
    assert.ok(en && fi, scenario.id)
    assert.equal(fi.url, en.url)
    assert.equal(new URL(en.url).protocol, 'https:')
    assert.ok(en.question.includes('?') && fi.question.includes('?'))
    assert.notEqual(en.observation, fi.observation)
    assert.notEqual(en.question, fi.question)
    sources.add(en.url)
    assert.equal(fieldNote({ ...mission, id: 'custom' }, scenario, 'en'), undefined)
    assert.equal(fieldNote(mission, { ...scenario, observation: 'Different event' }, 'fi'), undefined)
  }
  assert.equal(sources.size, 14)
})

test('an empty workspace never invents gaps, ratings or completed checks', () => {
  const review = missionReview(mission, emptyWorkspace())
  assert.equal(review.rows.length, 14)
  assert.equal(review.controls.length, 33)
  assert.equal(review.shared, 5)
  assert.equal(review.rows.filter(r => matchesFilter(r, 'shared')).length, 5)
  assert.ok(review.rows.every(r => !r.inherent && !r.residual && !r.gaps && r.next && matchesFilter(r, 'unassessed')))
  for (const f of ['gap', 'elevated', 'actions'] as const) assert.ok(!review.rows.some(row => matchesFilter(row, f)))
  assert.equal(review.rows[0].scenario.id, 'unapproved-boot')
  assert.equal(review.rows[0].next?.control.id, 'SAT-13')
})

test('one shared check affects two scenarios, counts once and leaves the workspace and saved risk intact', () => {
  const data = emptyWorkspace()
  data.risks.push({ ...rating, scenarioId: 'release-gap' })
  data.assessments.push(assessment)
  const before = structuredClone(data)
  const review = missionReview(mission, data)
  const preview = verificationPreview(review, 'SAT-14')!
  assert.deepEqual([preview.before, preview.after], [33, 32])
  assert.deepEqual(preview.affected.map(item => [item.scenario.id, item.before, item.after]), [
    ['release-gap', 3, 2], ['unapproved-boot', 4, 3],
  ])
  assert.equal(review.rows[0].residual?.score, 20)
  assert.equal(review.rows.filter(row => matchesFilter(row, 'gap')).length, 2)
  assert.equal(review.controls.filter(c => c.status === 'Puute').length, 1)
  assert.ok(review.rows.filter(r => r.gaps).every(r => r.next?.control.id === 'SAT-14'))
  assert.deepEqual(data, before)
})

test('same mission, latest entries, local assessments and confirmed evidence determine the review', () => {
  const data = emptyWorkspace()
  data.assessments.push(assessment, { ...assessment, id: 'b', controlId: 'SAT-03', applicability: 'Ei sovellu' },
    { ...assessment, id: 'c', implementation: 'Toteutettu', evidenceId: 'ev', confirmation: { confirmedAt: createdAt, reviewer: 'other' } },
    { ...assessment, id: 'd', origin: 'XLSX' }, { ...assessment, id: 'e', missionId: 'other' })
  data.evidence.push({ id: 'ev', missionId, controlId: 'SAT-14', reference: 'private ref', passes: true, result: 'private result', recordedAt: createdAt })
  data.risks.push(rating, { ...rating, id: 'r2', impact: 1 }, { ...rating, id: 'r3', type: 'Lähtöriski' },
    { ...rating, id: 'r4', missionId: 'other' }, { ...rating, id: 'r5', scenarioId: 'command-repeat', likelihood: 2, impact: 5 })
  const task = { id: 'task', missionId, controlId: 'SAT-14', action: 'private request', observation: '', owner: 'private owner', due: null,
    status: 'Avoin' as const, tests: [], origin: 'Paikallinen' as const, createdAt }
  data.actions.push(task, { ...task, id: 'done', status: 'Valmis' }, { ...task, id: 'foreign', missionId: 'other' })
  const review = missionReview(mission, data)
  assert.equal(review.rows[0].scenario.id, 'command-repeat')
  assert.equal(review.rows.filter(r => matchesFilter(r, 'elevated')).length, 1)
  const clock = review.rows.find(r => r.scenario.id === 'clock-conflict')!
  assert.equal(clock.residual?.score, 5)
  assert.equal(clock.inherent?.score, 20)
  assert.equal(review.openActions, 1)
  assert.equal(review.rows.filter(r => matchesFilter(r, 'actions')).length, 2)
  assert.equal(review.rows.filter(r => r.gaps).length, 0)
  assert.equal(verificationPreview(review, 'SAT-14'), undefined)
  assert.equal(verificationPreview(review, 'SAT-03'), undefined)
  assert.equal(verificationPreview(review, 'SAT-04')?.before, 31)
  const report = reviewBrief(mission, review, new Date(createdAt))
  assert.doesNotMatch(report, /private/)
  assert.match(report, /5 × 1 = 5 \/ 25/)
  assert.equal(report.match(/https:\/\//g)?.length, 14)
})

test('a shared control retains its selected scenario across a review link round trip', () => {
  const base = new URL('https://example.org/?view=matrix&mode=review&tilanne=release-gap&suojaus=SAT-14')
  const { route } = parseRoute(base, [mission])
  assert.equal(route.matrixMode, 'review')
  const result = parseRoute(new URL(routeUrl(route, '/'), base), [mission])
  assert.equal(result.route.matrixMode, 'review')
  assert.equal(result.route.controlId, 'SAT-14')
  assert.equal(result.route.scenarioId, 'release-gap')
})
