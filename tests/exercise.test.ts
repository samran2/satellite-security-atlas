import assert from 'node:assert/strict'
import test from 'node:test'
import { demoMission } from '../src/data/mission.ts'
import { decide, initialExerciseState, makeTimeline, seek } from '../src/domain/exercise.ts'
import { excelDate, expandControlList } from '../src/domain/xlsx.ts'

test('all four timelines are repeatable and gate the synthetic results on an accepted decision', () => {
  const assetIds = new Set(demoMission.assets.map(asset => asset.id))
  for (const exercise of demoMission.exercises) {
    const run = makeTimeline(exercise, 1954, assetIds)
    assert.deepEqual(makeTimeline(exercise, 1954, assetIds), run)
    assert.notDeepEqual(makeTimeline(exercise, 42, assetIds), run)
    assert.equal(run.events[0].phase, 'Alkutila')
    assert(run.events.every(event => event.received > event.time && event.assetIds.every(id => assetIds.has(id))))
    const paused = seek(run, initialExerciseState, 30)
    assert.equal(paused.index, run.gate)
    const invalid = run.decisions.find(option => !option.accepted)
    const valid = run.decisions.find(option => option.accepted)
    assert(invalid && valid)
    assert.equal(seek(run, decide(run, paused, invalid.id), 30).index, run.gate)
    const accepted = decide(run, paused, valid.id)
    const complete = seek(run, accepted, 30)
    assert.equal(run.events[complete.index].phase, 'Tuloksen tarkistus')
    assert.deepEqual(seek(run, seek(run, complete, 1), complete.index), complete)
  }
})

test('Excel dates avoid timezone conversion and compact SAT IDs are expanded', () => {
  assert.equal(excelDate('46365'), '2026-12-09')
  assert.equal(excelDate('46365.9'), '2026-12-09')
  assert.equal(excelDate('0', true), '1904-01-01')
  assert.equal(excelDate('9.12.2026'), '2026-12-09')
  assert.throws(() => excelDate('60'), /virheellinen/)
  assert.deepEqual(expandControlList('SAT-04, 19, 20, 21'), ['SAT-04', 'SAT-19', 'SAT-20', 'SAT-21'])
})
