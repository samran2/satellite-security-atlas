import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ORBIT_ALTITUDE_KM, ORBIT_MEAN_MOTION_RAD_PER_S, ORBIT_PERIOD_SECONDS, ORBIT_RADIUS_KM,
  ORBIT_SPEED_KM_PER_S, observeCircularOrbit, satelliteSunlitFraction,
} from '../src/scene/circularOrbit.ts'

function near(actual: number, expected: number, tolerance = 0.00001) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} differs from ${expected}`)
}

test('the 550 km circular orbit advances at about 7.59 km per real second', () => {
  assert.equal(ORBIT_ALTITUDE_KM, 550)
  assert.equal(ORBIT_RADIUS_KM, 6921)
  near(ORBIT_SPEED_KM_PER_S, 7.589, 0.0001)
  near(ORBIT_MEAN_MOTION_RAD_PER_S * ORBIT_PERIOD_SECONDS, 2 * Math.PI)
  near(ORBIT_SPEED_KM_PER_S * ORBIT_PERIOD_SECONDS, 2 * Math.PI * ORBIT_RADIUS_KM)
})

test('the visible pass approaches from the west and recedes east of the observer', () => {
  const approach = observeCircularOrbit(-140)
  const meridian = observeCircularOrbit(0)
  const departure = observeCircularOrbit(140)
  assert.ok(approach.azimuthDeg < -60)
  near(meridian.azimuthDeg, 0)
  near(departure.azimuthDeg, -approach.azimuthDeg)
  assert.ok(approach.elevationDeg > 20)
  assert.ok(meridian.elevationDeg > 50)
  near(approach.elevationDeg, departure.elevationDeg)
  assert.ok(approach.rangeKm > meridian.rangeKm)
  assert.ok(meridian.rangeKm > ORBIT_ALTITUDE_KM)
  assert.ok(meridian.angularSpeedDegPerSec > approach.angularSpeedDegPerSec)
  assert.ok(observeCircularOrbit(370).elevationDeg > 0)
  assert.ok(observeCircularOrbit(380).elevationDeg < 0)
})

test('sky angular speed agrees with the change in the local sightline each second', () => {
  function direction(seconds: number) {
    const sample = observeCircularOrbit(seconds)
    const azimuth = sample.azimuthDeg * Math.PI / 180
    const elevation = sample.elevationDeg * Math.PI / 180
    return [Math.sin(azimuth) * Math.cos(elevation), Math.cos(azimuth) * Math.cos(elevation), Math.sin(elevation)]
  }
  for (const seconds of [-140, -40, 0, 40, 140]) {
    const one = direction(seconds - 0.05)
    const other = direction(seconds + 0.05)
    const chord = Math.hypot(...one.map((component, index) => component - other[index]))
    const measured = 2 * Math.asin(chord / 2) * 180 / Math.PI / 0.1
    near(observeCircularOrbit(seconds).angularSpeedDegPerSec, measured, 0.000001)
  }
})

test('the satellite reflects sunlight in the selected twilight and disappears deep in Earth’s shadow', () => {
  for (const seconds of [-140, 0, 140]) {
    const sightline = observeCircularOrbit(seconds)
    assert.equal(satelliteSunlitFraction(sightline, 328.33, -12.33), 1)
    assert.equal(satelliteSunlitFraction(sightline, 328.33, -85), 0)
  }
})
