import test from 'node:test'
import assert from 'node:assert/strict'
import { demoMission } from '../src/data/mission.ts'
import { stationRisks, stations } from '../src/data/groundStations.ts'
import { parseRoute, routeUrl, stationIds, stationParts } from '../src/domain/navigation.ts'
import { observeCircularOrbit } from '../src/scene/circularOrbit.ts'

test('all station parts share a scenario and a related control in the demo, with both languages', () => {
  for (const id of stationIds) for (const part of stationParts) {
    const risk = stationRisks(id)[part]
    const incident = demoMission.scenarios.find(s => s.id === risk.scenario)
    assert.ok(incident?.controlIds.includes(risk.control))
    assert.ok(demoMission.controls.some(control => control.id === risk.control))
    for (const field of [risk.part, risk.title, risk.finding, risk.impact, risk.check]) {
      assert.ok(field.en && field.fi && field.en !== field.fi)
    }
    const url = new URL('https://example.test/atlas/?view=stations&station=' + id + '&part=' + part)
    const { route } = parseRoute(url, [demoMission])
    assert.equal(routeUrl(route, url.pathname), url.pathname + url.search)
    assert.equal(routeUrl({ ...route, missionId: 'private' }, url.pathname), url.pathname)
    assert.equal(routeUrl({ ...route, section: 'atlas' }, url.pathname), url.pathname)
  }
  const unknown = parseRoute(new URL('https://example.test/?view=stations&station=test&part=unknown'), [demoMission])
  assert.equal(unknown.route.station, 'north')
  assert.equal(unknown.route.part, 'tracking')
})

test('each illustrative pass stays above the local horizon with closest approach at the meridian', () => {
  for (const s of Object.values(stations)) {
    const sample = (t: number) => observeCircularOrbit(t, s.latitude, s.offset)
    const high = sample(0)
    assert.equal(high.azimuthDeg, 0)
    assert.ok(sample(s.start).azimuthDeg < 0 && sample(230).azimuthDeg > 0)
    for (let t = -230; t <= 230; t++) {
      const current = sample(t)
      assert.ok(current.elevationDeg > 0 && current.elevationDeg <= high.elevationDeg)
      assert.ok(current.rangeKm >= high.rangeKm && current.rangeKm >= 550)
    }
  }
})
