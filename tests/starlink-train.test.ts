import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ORBIT_MEAN_MOTION_RAD_PER_S,
  ORBIT_RADIUS_KM,
  ORBIT_SPEED_KM_PER_S,
} from '../src/scene/circularOrbit.ts'
import { starlinkSample, starlinkTrain } from '../src/scene/starlinkTrain.ts'

const start = new Date(starlinkSample.demonstrationUtc)
const deg = Math.PI / 180

test('the replay shows the archived launch group above the limb at the selected UTC', () => {
  const points = starlinkTrain(start, starlinkSample.positionEqdKm)
  assert.equal(points.length, 16)
  assert.equal(new Set(points.map(({ id }) => id)).size, points.length)
  for (const point of points) {
    assert.ok(point.id.startsWith(starlinkSample.launchId))
    assert.ok(point.illuminated)
    assert.ok(Math.abs(Math.hypot(...point.direction) - 1) < 1e-12)
    assert.ok(point.horizonClearanceRad > 2 * deg && point.horizonClearanceRad < 2.5 * deg)
    assert.ok(point.distanceKm > 3500 && point.distanceKm < 4300)
  }
  const reference = points.find((point) => point.id === '2026-246L')
  assert.ok(reference)
  assert.ok(Math.abs(reference.distanceKm - 3908.540) < 0.02)
  assert.ok(Math.abs(reference.direction[0] - 0.563883) < 1e-5)
})

test('the fictional observer follows a 550 km circular arc during replay', () => {
  const elapsed = (Date.parse(starlinkSample.endsAtUtc) - start.getTime()) / 1000
  const phase = elapsed * ORBIT_MEAN_MOTION_RAD_PER_S
  const endPosition = ([0, 1, 2] as const).map((axis) =>
    starlinkSample.positionEqdKm[axis] * Math.cos(phase)
    + starlinkSample.velocityEqdKmPerSecond[axis] * Math.sin(phase) / ORBIT_MEAN_MOTION_RAD_PER_S,
  )
  const [x, y, z] = endPosition
  assert.ok(Math.abs(Math.hypot(x, y, z) - ORBIT_RADIUS_KM) < 1e-8)
  assert.ok(Math.abs(Math.hypot(...starlinkSample.velocityEqdKmPerSecond) - ORBIT_SPEED_KM_PER_S) < 1e-10)
  const points = starlinkTrain(new Date(starlinkSample.endsAtUtc), [x, y, z])
  assert.equal(points.length, starlinkSample.count)
  const point = points.find((satellite) => satellite.id === '2026-246L')
  assert.ok(point)
  assert.ok(Math.abs(point.direction[2] + 0.291698) < 1e-5)
  for (const { direction } of points) {
    const cameraAlignment = direction.reduce((sum, component, axis) =>
      sum + component * starlinkSample.cameraDirectionEqd[axis], 0)
    assert.ok(cameraAlignment > Math.cos(3.1 * deg))
  }
})

test('the archive is unavailable beyond its dated element window', () => {
  const archivedObserver = starlinkSample.positionEqdKm
  assert.deepEqual(starlinkTrain(new Date(Date.parse(starlinkSample.elementWindowStartsAtUtc) - 1), archivedObserver), [])
  assert.deepEqual(starlinkTrain(new Date(Date.parse(starlinkSample.elementWindowEndsAtUtc) + 1), archivedObserver), [])
  assert.deepEqual(starlinkTrain(new Date('2026-12-10T00:00:00Z'), archivedObserver), [])
  assert.deepEqual(starlinkTrain(new Date(NaN), archivedObserver), [])
})

test('the Earth horizon and umbra suppress points', () => {
  const [x, y, z] = starlinkSample.positionEqdKm
  const antipodalObserver = [-x, -y, -z] as const
  assert.deepEqual(starlinkTrain(start, antipodalObserver), [])
  assert.deepEqual(starlinkTrain(start, [0, 0, 0]), [])

  // The train clears the limb by about 2.8° at this earlier time, but the
  // satellites are inside Earth's shadow while the Sun is 31° from the view.
  const shadowedTime = new Date('2026-10-31T14:30:00Z')
  const shadowObserver = [4744.05304491149, 748.0690447223515, 4983.431991248018] as const
  assert.deepEqual(starlinkTrain(shadowedTime, shadowObserver), [])
})
