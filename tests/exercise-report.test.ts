import assert from 'node:assert/strict'
import test from 'node:test'
import { demoMission } from '../src/data/mission.ts'
import { makeTimeline, reportContext } from '../src/domain/exercise.ts'
import type { ExerciseRun } from '../src/domain/schema.ts'
import { exportWorkspace, planJson } from '../src/domain/transfer.ts'
import { emptyWorkspace, validateWorkspace } from '../src/domain/workspace.ts'
import { exerciseReportMarkdown, reportObservations } from '../src/ui/exerciseReport.ts'

const exercise = demoMission.exercises.find(item => item.id === 'H2')!
const timeline = makeTimeline(exercise, 1842, new Set(demoMission.assets.map(item => item.id)))
const run: ExerciseRun = {
  id: 'run-01', missionId: demoMission.id, exerciseId: exercise.id,
  seed: timeline.seed, completedAt: '2026-12-10T12:00:00.000Z',
  decision: timeline.decisions.find(item => item.accepted)!.label,
  reason: 'Paikallinen perustelu', events: timeline.events,
  observationIds: ['H2-2'], controlIds: exercise.controls,
}

test('a saved run retains its own context after a mission revision and JSON round trip', () => {
  const saved = { ...run, context: reportContext(demoMission, exercise, timeline.question) }
  const report = exerciseReportMarkdown(saved, demoMission)
  assert.ok(report.includes(timeline.question))
  assert.ok(report.includes('**SAT-04** Komentojen aitous ja tuoreus'))
  assert.ok(report.includes('**Aineistoversio** ' + demoMission.datasetVersion))
  const revised = {
    ...demoMission, name: 'Uusi nimi', datasetVersion: '1.1',
    exercises: [{ ...exercise, title: 'Uusi otsikko', controls: ['SAT-05'] }],
    controls: demoMission.controls.map(item => ({ ...item, title: 'Muokattu otsikko' })),
  }
  const workspace = validateWorkspace({ ...emptyWorkspace(), missions: [revised], runs: [saved] })
  const plan = planJson(emptyWorkspace(), exportWorkspace(workspace))
  const restored = plan.apply(emptyWorkspace(), new Set(plan.changes.map(change => change.id)))
  assert.equal(restored.missions[0].name, revised.name)
  assert.equal(exerciseReportMarkdown(restored.runs[0], restored.missions[0]), report)
  assert.ok(!report.includes('H2-3'))
  assert.throws(() => validateWorkspace({ ...workspace, runs: [{ ...saved, controlIds: ['SAT-05'] }] }))
})

test('an observation ID must identify exactly one event in its own exercise', () => {
  const selection = run.events[1]
  for (const events of [
    [...run.events, selection],
    run.events.map(item => item === selection ? { ...item, exerciseId: 'H4' } : item),
  ]) {
    for (const observationIds of [run.observationIds, undefined]) {
      const bad = { ...run, events, observationIds }
      const data = { ...emptyWorkspace(), runs: [bad] }
      assert.deepEqual(validateWorkspace(data).runs.map(item => item.id), ['run-01'])
      assert.throws(() => planJson(emptyWorkspace(), exportWorkspace(data)), /run-01/)
      assert.throws(() => reportObservations(bad), /run-01/)
      assert.throws(() => exerciseReportMarkdown(bad, demoMission), /run-01/)
    }
  }
  const both = { ...emptyWorkspace(), runs: [run, { ...run, id: 'run-02' }] }
  const plan = planJson(emptyWorkspace(), exportWorkspace(both))
  assert.equal(plan.apply(emptyWorkspace(), new Set()).runs.length, 2)
})
