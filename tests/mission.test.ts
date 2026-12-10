import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import english from '../src/data/content.en.json' with { type: 'json' }
import { demoMission } from '../src/data/mission.ts'
import { functions, referenceKeys } from '../src/domain/mission.ts'
import { missionSchema } from '../src/domain/schema.ts'

test('the shipped seed is the unchanged fenced JSON from the master prompt', () => {
  const prompt = readFileSync(new URL('../Satelliitti_3D_Codex_master_prompt_FI.md', import.meta.url), 'utf8')
  const seed = readFileSync(new URL('../src/data/v0.2.json', import.meta.url), 'utf8')
  assert.equal(seed.trimEnd(), /^```json\n([\s\S]*?)\n```$/m.exec(prompt)?.[1])
})

test('demo relationships, 14 scenarios, and the 11 × 3 control matrix are complete', () => {
  const { assets, interfaces, scenarios, controls, references, mappings, exercises } = demoMission
  const assetIds = new Set(assets.map(asset => asset.id))
  const controlIds = new Set(controls.map(control => control.id))
  const referenceIds = new Set(references.map(reference => reference.id))
  assert.equal(assets.length, assetIds.size)
  assert.equal(new Set(assets.map(asset => asset.anchor.node)).size, assetIds.size)
  assert.equal(new Set(assets.filter(asset => asset.kind === 'Satelliitin osa').map(asset => asset.group)).size, 10)
  assert.equal(scenarios.length, 14)
  assert.equal(new Set(scenarios.map(scenario => scenario.id)).size, 14)
  assert.equal(controls.length, 33)
  assert.equal(controlIds.size, 33)
  const segments = new Set(controls.map(control => control.segment))
  assert.equal(segments.size, 11)
  for (const segment of segments) {
    for (const kind of functions) assert.equal(controls.filter(control => control.segment === segment && control.function === kind).length, 1)
  }
  assert.deepEqual(new Set(scenarios.flatMap(scenario => scenario.controlIds)), controlIds)
  assert(exercises.every(exercise => exercise.controls.every(id => controlIds.has(id))))
  assert.deepEqual(exercises.map(exercise => exercise.id), ['H1', 'H2', 'H3', 'H4'])
  assert(controls.every(control => control.status === 'Arvioimatta' && referenceKeys(control.referenceRaw).every(id => referenceIds.has(id))))
  assert(interfaces.every(link => assetIds.has(link.from) && assetIds.has(link.to)))
  assert(scenarios.every(scenario => scenario.assetIds.length && scenario.assetIds.every(id => assetIds.has(id))))
  assert(mappings.every(mapping => referenceIds.has(mapping.referenceId) && scenarios.some(scenario => scenario.id === mapping.scenarioId)))
  assert(mappings.filter(mapping => mapping.referenceId === 'IA-0006').every(mapping => mapping.state === 'Luonnos'))
  assert.ok(missionSchema.safeParse(demoMission).success)
})

test('orbital risks have bilingual operational controls and guidance links', () => {
  const { scenarios, controls, references, mappings, exercises } = demoMission
  const translations: Record<string, string> = english
  for (const [id, sourceId, expectedControls] of [
    ['space-interference', 'ITU SIRRS', ['SAT-28', 'SAT-29', 'SAT-30']],
    ['debris-conjunction', 'NASA CARA', ['SAT-31', 'SAT-32', 'SAT-33']],
  ] as const) {
    const scenario = scenarios.find(item => item.id === id)
    assert.ok(scenario)
    assert.deepEqual(scenario.controlIds, expectedControls)
    for (const text of [scenario.title, scenario.precondition, scenario.impact, scenario.observation, scenario.alternative]) {
      assert.ok(translations[text], text)
    }
    for (const control of controls.filter(item => scenario.controlIds.includes(item.id))) {
      assert.ok(!exercises.some(exercise => exercise.controls.includes(control.id)))
      for (const text of [control.title, control.segment, control.design, control.observations, control.acceptance, control.role]) {
        assert.ok(translations[text], text)
      }
    }
    const mapping = mappings.find(item => item.scenarioId === id)
    assert.deepEqual(mappings.filter(item => item.scenarioId === id).map(item => item.referenceId), [sourceId])
    assert.ok(mapping && translations[mapping.rationale])
    const reference = references.find(item => item.id === sourceId)
    assert.equal(reference?.kind, 'Ohje')
    assert.ok(reference && translations[reference.scope])
  }
})
