import test from 'node:test'
import assert from 'node:assert/strict'
import { demoMission as mission } from '../src/data/mission.ts'
import { selectedEvidence, stories, storyFor } from '../src/data/stories.ts'
import { makeTimeline } from '../src/domain/exercise.ts'
import { parseRoute, routeUrl, shelves } from '../src/domain/navigation.ts'
import { safeReferenceUrl } from '../src/domain/mission.ts'
import english from '../src/data/content.en.json' with { type: 'json' }

const parse = (path: string) => parseRoute(new URL(path, 'https://example.org'), [mission])
const assets = new Set(mission.assets.map(a => a.id))

test('each mission story has a shot per event, a reversible URL and only known observations', () => {
  const positions = new Set<number>()
  for (const exercise of mission.exercises) {
    const story = storyFor(mission, exercise)
    assert(story)
    const run = makeTimeline(exercise, 1842, assets)
    assert.equal(story.shots.length, run.events.length)
    assert(story.shots.every(id => assets.has(id)))
    assert.equal(run.gate, 3)
    const controls = new Set(exercise.controls)
    assert.deepEqual(new Set(Object.keys(story.criteria)), controls)
    assert.deepEqual(new Set(Object.keys(story.evidence)), controls)
    for (const id of Object.values(story.evidence).flat()) {
      assert(run.events.some(event => event.id === id && event.phase !== 'Päätöspiste'))
    }
    const path = '/atlas/?story=' + exercise.id
    const { route } = parse(path)
    assert(route.story)
    assert.equal(routeUrl(route, '/atlas/'), path)
    assert.equal(run.decisions.filter(choice => choice.accepted).length, 1)
    positions.add(run.decisions.findIndex(choice => choice.accepted))
    assert.deepEqual(run, makeTimeline(exercise, 1842, assets))
  }
  assert.equal(positions.size, 3)
  assert(!parse('?story=H99').route.story)
  assert(!storyFor({ ...mission, id: 'private' }, mission.exercises[0]))
  const changed = structuredClone(mission)
  changed.controls.find(c => c.id === 'SAT-04')!.acceptance = 'Custom'
  assert(!storyFor(changed, changed.exercises.find(item => item.id === 'H2')))
  for (const shelf of shelves) {
    const path = '/atlas/?view=library&shelf=' + shelf
    assert.equal(routeUrl(parse(path).route, '/atlas/'), path)
  }
  assert.equal(parse('?view=library&shelf=unknown').route.shelf, 'controls')
})

test('H2 keeps identifier comparison, recovery and independent checks separate', () => {
  assert.deepEqual(selectedEvidence(stories.H2, ['H2-2', 'H2-3', 'H2-5', 'H2-6']), {
    'SAT-20': ['H2-2', 'H2-3'], 'SAT-21': ['H2-5', 'H2-6'], 'SAT-04': [], 'SAT-19': [],
  })
  assert.deepEqual(selectedEvidence(stories.H2, ['H2-3', 'H2-6'])['SAT-21'], ['H2-6'])
})

test('all local mappings have distinct, dated explanations, a publication and an English translation', () => {
  assert.equal(mission.mappings.length, 22)
  assert.equal(new Set(mission.mappings.map(m => m.rationale)).size, 22)
  assert.equal(mission.mappings.filter(m => m.state === 'Luonnos').length, 8)
  for (const mapping of mission.mappings) {
    const ref = mission.references.find(item => item.id === mapping.referenceId)
    assert(ref && ref.checked && safeReferenceUrl(ref.verificationUrl ?? ref.url))
    assert(mapping.checked)
    assert(Object.hasOwn(english, mapping.rationale), mapping.referenceId)
    assert(!mapping.rationale.includes('johdettu v0.2'))
  }
})
