import test from 'node:test'
import assert from 'node:assert/strict'
import { iceyePositions, parseIceye } from '../src/scene/iceye.ts'
import { coverageAt, dominantSource, geographicPoint, globeNormal, projectGlobePoint } from '../src/scene/earthInspection.ts'
import { maskWidth, maskHeight } from '../src/scene/observationCoverage.ts'

const sample = {
  OBJECT_NAME: 'ICEYE-X987', OBJECT_ID: '2026-001A', NORAD_CAT_ID: 123456,
  EPOCH: '2026-12-01T12:00:00.000000', MEAN_MOTION: 15.1, ECCENTRICITY: 0.001,
  INCLINATION: 97.4, RA_OF_ASC_NODE: 43, ARG_OF_PERICENTER: 20, MEAN_ANOMALY: 113,
  ELEMENT_SET_NO: 999, EPHEMERIS_TYPE: 0, BSTAR: 0.0001, MEAN_MOTION_DOT: 0, MEAN_MOTION_DDOT: 0,
}
const now = Date.parse('2026-12-01T13:00:00Z')

test('ICEYE elements retain the latest valid public record per NORAD number and expire', () => {
  const rows = parseIceye([sample, { ...sample, EPOCH: '2026-12-01T11:00:00' },
    { ...sample, OBJECT_NAME: 'FOO', NORAD_CAT_ID: 123457 }, { ...sample, INCLINATION: -1 }, null], now)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].epoch, now - 3600_000)
  assert.equal(parseIceye([sample], now + 72 * 3600_000).length, 0)
  assert.equal(iceyePositions(rows, now + 72 * 3600_000).length, 0)
})

test('SGP4 estimates move with UTC and reproduce a paused position', () => {
  const rows = parseIceye([sample], now)
  const [a] = iceyePositions(rows, now), [b] = iceyePositions(rows, now + 1000)
  assert.equal(a.id, 123456)
  assert.ok(a.height > 450 && a.height < 630)
  const distance = Math.hypot((a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180), a.lat - b.lat) * 111
  assert.ok(distance > 5 && distance < 9)
  assert.deepEqual(iceyePositions(rows, now)[0], a)
})

test('projection culls far side and off-screen locations while preserving satellites over the limb', () => {
  const project = (x: number, z: number) => projectGlobePoint({ x, y: 0, z }, { x: 0, y: 0, z: 6 },
    { x: 0, y: 0, z: -1 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 0.2, 1)
  assert.deepEqual(project(0, 1.08), { x: 50, y: 50 })
  assert.equal(project(0, -1.08), null)
  assert.ok(project(1.08, -0.02))
  assert.equal(project(2, 0), null)
})

test('Earth coordinates follow Greenwich rotation, date line and high latitudes', () => {
  for (const [lat, lon] of [[62, 25], [-70, -179.9], [0, 179.99]]) {
    const point = geographicPoint(globeNormal(lat, lon, 5.84), 5.84)
    assert.ok(Math.abs(lat - point.lat) < 1e-8 && Math.abs(lon - point.lon) < 1e-8)
  }
  const mask = new Uint8Array(maskWidth * maskHeight * 4).fill(255)
  assert.deepEqual(coverageAt(90, -180, mask, [1, 0, 1, 0]), [1, 0, 1, 0])
  assert.equal(dominantSource(62, 25, [1,1,1,1]).slot, 3)
  assert.equal(dominantSource(62, 25, [1,1,1,0]).slot, 0)
  assert.equal(dominantSource(15, -75, [1,1,1,1]).slot, 1)
  assert.equal(dominantSource(0, -150, [1,1,1,1]).slot, 2)
  assert.equal(dominantSource(62, 25, [0,1,1,0]).slot, 4)
})
