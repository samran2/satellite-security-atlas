import assert from 'node:assert/strict'
import test from 'node:test'
import { demoMission } from '../src/data/mission.ts'
import { mitigationPlan } from '../src/data/mitigations.ts'
import { parseRoute, routeUrl } from '../src/domain/navigation.ts'

test('all mission scenarios have distinct bilingual decisions, release criteria and residual checks', () => {
  const linked = new Set<string>()
  for (const language of ['fi', 'en'] as const) {
    const choices = new Set<string>()
    for (const scenario of demoMission.scenarios) {
      const plan = mitigationPlan(demoMission, scenario, language)
      assert.ok(plan?.every(text => text.length > 20), scenario.id)
      choices.add(plan![0])
      scenario.controlIds.forEach(id => linked.add(id))
    }
    assert.equal(choices.size, demoMission.scenarios.length)
  }
  assert.equal(linked.size, 33)
})

test('custom scenarios and missions do not inherit advice by ID', () => {
  const scenario = demoMission.scenarios[0]
  assert.equal(mitigationPlan({ ...demoMission, id: 'custom' }, scenario, 'en'), undefined)
  assert.equal(mitigationPlan(demoMission, { ...scenario, impact: 'Changed impact' }, 'fi'), undefined)
  assert.equal(mitigationPlan(demoMission, { ...scenario, controlIds: [] }, 'fi'), undefined)
})

test('the matrix preserves selected mitigation scenarios and control links', () => {
  const start = new URL('https://example.org/?view=matrix&mode=mitigations&tilanne=command-repeat&suojaus=SAT-04')
  const { route } = parseRoute(start, [demoMission])
  assert.equal(route.section, 'matrix')
  assert.equal(route.matrixMode, 'mitigations')
  const roundtrip = parseRoute(new URL(routeUrl(route, '/'), start), [demoMission])
  assert.equal(roundtrip.route.scenarioId, 'command-repeat')
  assert.equal(roundtrip.route.matrixMode, 'mitigations')
  assert.equal(roundtrip.route.controlId, 'SAT-04')
})
