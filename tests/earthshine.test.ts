import assert from 'node:assert/strict'
import test from 'node:test'
import { AmbientLight, DirectionalLight, Scene, Vector3 } from 'three'
import { EARTH_RADIUS_KM, ORBIT_RADIUS_KM } from '../src/scene/circularOrbit.ts'
import { earthshineDaylight, eclipseAdaptation } from '../src/scene/earthshine.ts'
import { lightSatellite } from '../src/scene/lighting.ts'

test('exposure adapts only after sunset and smoothly recovers on sunrise', () => {
  const edge = -Math.sqrt(1 - (EARTH_RADIUS_KM / ORBIT_RADIUS_KM) ** 2)
  assert.equal(eclipseAdaptation(1), 0)
  assert.equal(eclipseAdaptation(edge - 0.004), 0)
  assert.ok(Math.abs(eclipseAdaptation(edge - 0.0275) - 0.5) < 1e-10)
  assert.equal(eclipseAdaptation(edge - 0.055), 1)
  assert.equal(eclipseAdaptation(-1), 1)
})

test('Earthshine follows the sunlit part of the footprint at orbital altitude', () => {
  const nightEdge = -Math.sqrt(1 - (EARTH_RADIUS_KM / ORBIT_RADIUS_KM) ** 2)
  assert.equal(earthshineDaylight(nightEdge), 0)
  assert.equal(earthshineDaylight(-1), 0)
  assert.equal(earthshineDaylight(0.5), 0.5)
  assert.equal(earthshineDaylight(1), 1)
  // Independent solid-angle quadrature gives about 3.6% of noon at the terminator.
  assert.ok(Math.abs(earthshineDaylight(0) - 0.036) < 0.002)
  let previous = 0
  for (let degree = 180; degree >= 0; degree--) {
    const daylight = earthshineDaylight(Math.cos(degree * Math.PI / 180))
    assert.ok(daylight >= previous - 1e-12 && daylight <= 1)
    previous = daylight
  }
})

test('dawn exposure stays calibrated, eclipse keeps a dim floor and the cutaway has its own light', () => {
  const scene = new Scene()
  const lights = lightSatellite(scene)
  const earth = new Vector3(0, -1, 0)
  const dawnCosine = 0.263
  const sun = new Vector3(Math.sqrt(1 - dawnCosine ** 2), dawnCosine, 0)
  lights.setOrbitLight(sun, earth, 1)
  assert.ok(Math.abs(scene.environmentIntensity - 1.30) < 0.04)
  const referenceEarth = new Vector3(-0.15, -0.94, -0.30).normalize()
  assert.ok(referenceEarth.applyEuler(scene.environmentRotation).distanceTo(earth) < 1e-6)
  lights.setOrbitLight(earth, earth, 0)
  const nightIntensity = scene.environmentIntensity
  assert.ok(nightIntensity > 0 && nightIntensity < 0.1)
  assert.equal(scene.children.find(light => light instanceof DirectionalLight)?.intensity, 0)
  lights.setInspection(true)
  assert.equal(scene.environmentIntensity, 2.05)
  assert.equal(scene.children.find(light => light instanceof AmbientLight)?.intensity, 0.85)
  lights.setInspection(false)
  assert.equal(scene.environmentIntensity, nightIntensity)
  lights.dispose()
})
