import assert from 'node:assert/strict'
import test from 'node:test'
import { EARTH_RADIUS_KM, ORBIT_RADIUS_KM } from '../src/scene/circularOrbit.ts'
import { orbitalEphemeris, siderealGreenwichRadians } from '../src/scene/orbitalEphemeris.ts'
import type { OrbitalBodyId } from '../src/scene/orbitalEphemeris.ts'

// JPL Horizons OBSERVER, CENTER 500@399, ANG_FORMAT DEG, RANGE_UNITS KM, EXTRA_PREC YES.
// Quantities 2,9,10,13,20 provide apparent RA and Dec of date, visual magnitude,
// illuminated percent, angular diameter in arcsec, and geocentric distance in km.
// https://ssd-api.jpl.nasa.gov/doc/horizons.html
type Sample = readonly [raDeg: number, decDeg: number, magnitude: number, litPercent: number, diameterArcsec: number, distanceKm: number]
const dates = ['2025-03-20T12:00:00Z', '2026-12-11T00:00:00Z'] as const
const samples: Record<Exclude<OrbitalBodyId, 'earth'>, readonly [Sample, Sample]> = {
  sun: [[0.113068229, 0.048799255, -26.751, 100, 1926.313, 148_988_169.39], [257.976149912, -22.977392306, -26.775, 100, 1948.068, 147_324_385.14]],
  moon: [[245.172655014, -26.538069635, -10.788, 68.99839, 1783.979, 401_759.78039], [281.488791264, -26.427078286, -6.008, 3.53366, 1763.592, 406_404.17257]],
  mercury: [[5.773791517, 6.341203688, 3.615, 4.11641, 10.40634, 96_747_843.306], [245.313266008, -21.141960645, -0.694, 94.43973, 4.960019, 202_981_262.14]],
  venus: [[0.473762562, 9.516811049, -4.205, 1.31415, 59.32739, 42_080_843.722], [213.263552869, -10.701422016, -4.792, 35.53071, 33.61033, 74_279_154.560]],
  mars: [[112.423401065, 24.844184743, 0.226, 91.34019, 9.077169, 154_346_472.07], [158.119359723, 11.970783926, 0.247, 90.49538, 8.590857, 163_083_720.12]],
  jupiter: [[73.046279383, 22.183282851, -2.168, 99.11290, 37.27235, 791_272_025.83], [149.525733481, 13.297871142, -2.262, 99.25958, 40.37635, 730_441_629.00]],
  saturn: [[354.417511256, -4.507679017, 1.132, 99.99565, 15.68809, 1_584_790_309.1], [8.288045253, 0.806908131, 0.653, 99.75481, 18.37024, 1_353_403_081.5]],
  uranus: [[51.956883753, 18.618569861, 5.805, 99.95737, 3.505369, 3_007_913_021.2], [61.040348626, 20.624247775, 5.603, 99.99519, 3.814043, 2_764_479_526.5]],
  neptune: [[0.155576639, -1.308630532, 7.827, 99.99998, 2.210867, 4_620_758_993.2], [2.034323611, -0.635306355, 7.736, 99.97416, 2.303552, 4_434_839_834.0]],
}
const radiansPerDegree = Math.PI / 180
const arcsecPerRadian = 3600 / radiansPerDegree
type Vec3 = readonly [number, number, number]

function directionFromRaDec(raDeg: number, decDeg: number): Vec3 {
  const ra = raDeg * radiansPerDegree
  const dec = decDeg * radiansPerDegree
  return [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)]
}

function separationArcsec(a: Vec3, b: Vec3) {
  const cosine = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  return Math.acos(Math.max(-1, Math.min(1, cosine))) * arcsecPerRadian
}

test('all solar-system directions and apparent sizes agree with JPL at two dates', () => {
  const observer = [ORBIT_RADIUS_KM, 0, 0] as const
  for (const [index, utc] of dates.entries()) {
    const observed = orbitalEphemeris(new Date(utc), observer)
    assert.equal(observed.length, 10)
    for (const [id, entries] of Object.entries(samples)) {
      const [ra, dec, mag, lit, diameter, distance] = entries[index]
      const geocentric = directionFromRaDec(ra, dec)
      const topocentric: Vec3 = [geocentric[0] * distance - observer[0], geocentric[1] * distance, geocentric[2] * distance]
      const topocentricDistance = Math.hypot(...topocentric)
      const direction: Vec3 = [topocentric[0] / topocentricDistance, topocentric[1] / topocentricDistance, topocentric[2] / topocentricDistance]
      const body = observed.find(item => item.id === id)
      const context = `${id} at ${utc}`
      assert.ok(body, context)
      assert.ok(separationArcsec(body.direction, direction) < 30, `EQD direction: ${context}`)
      assert.ok(Math.abs(body.distanceKm / topocentricDistance - 1) < 0.0002, `Distance: ${context}`)
      const expectedDiameter = diameter * distance / topocentricDistance
      // Horizons uses body-specific apparent diameters, while these discs use mean radii.
      assert.ok(Math.abs(2 * body.angularRadiusRad * arcsecPerRadian / expectedDiameter - 1) < 0.04, `Diameter: ${context}`)
      assert.ok(Math.abs(body.phaseFraction * 100 - lit) < 1, `Illuminated fraction: ${context}`)
      assert.ok(Math.abs(body.magnitude - mag - 5 * Math.log10(topocentricDistance / distance)) < 0.18, `Magnitude: ${context}`)
    }

    const earth = observed.find(body => body.id === 'earth')
    assert.ok(earth)
    assert.equal(earth.distanceKm, ORBIT_RADIUS_KM)
    assert.equal(earth.direction[0], -1)
    assert.equal(earth.angularRadiusRad, Math.asin(EARTH_RADIUS_KM / ORBIT_RADIUS_KM))
    assert.equal(earth.earthOccluded, false)
  }
})

test('lunar parallax comes from the orbit position and Earth hides only the far-side view', () => {
  const [ra, dec, , , , distance] = samples.moon[1]
  const date = new Date(dates[1])
  const lunarDirection = directionFromRaDec(ra, dec)
  const [x, y, z] = lunarDirection.map(component => component * ORBIT_RADIUS_KM)
  const near = orbitalEphemeris(date, [x, y, z]).find(body => body.id === 'moon')
  const far = orbitalEphemeris(date, [-x, -y, -z]).find(body => body.id === 'moon')
  assert.ok(near && far)
  assert.equal(near.earthOccluded, false)
  assert.equal(far.earthOccluded, true)
  assert.ok(near.angularRadiusRad > far.angularRadiusRad)
  assert.ok(Math.abs(far.distanceKm - near.distanceKm - 2 * ORBIT_RADIUS_KM) < 1)

  const transverseScale = ORBIT_RADIUS_KM / Math.hypot(x, y)
  const transverse: Vec3 = [-y * transverseScale, x * transverseScale, 0]
  const side = orbitalEphemeris(date, transverse).find(body => body.id === 'moon')
  assert.ok(side)
  const predictedParallaxArcsec = Math.atan(ORBIT_RADIUS_KM / distance) * arcsecPerRadian
  assert.ok(Math.abs(separationArcsec(lunarDirection, side.direction) - predictedParallaxArcsec) < 3)

  const earthRadius = Math.asin(EARTH_RADIUS_KM / ORBIT_RADIUS_KM)
  const sightlineSeparation = earthRadius - 0.002
  const siteSeparation = sightlineSeparation + Math.asin(ORBIT_RADIUS_KM * Math.sin(sightlineSeparation) / distance)
  const limbSite: Vec3 = [
    -x * Math.cos(siteSeparation) - transverse[0] * Math.sin(siteSeparation),
    -y * Math.cos(siteSeparation) - transverse[1] * Math.sin(siteSeparation),
    -z * Math.cos(siteSeparation),
  ]
  const limb = orbitalEphemeris(date, limbSite).find(body => body.id === 'moon')
  assert.ok(limb)
  assert.equal(limb.earthOccluded, false, 'a partly concealed Moon remains available for the render mask')
})

test('Greenwich rotation agrees with JPL apparent sidereal time', () => {
  // Horizons OBSERVER, CENTER coord@399, geodetic SITE_COORD 0,0,0, quantity 7.
  const greenwichHours = [23 + 53 / 60 + 5.5696 / 3600, 5 + 18 / 60 + 54.1229 / 3600]
  for (const [index, utc] of dates.entries()) {
    const differenceRad = siderealGreenwichRadians(new Date(utc)) - greenwichHours[index] * Math.PI / 12
    // Astronomy Engine treats the supplied UTC as UT1; Horizons applies the observed UT1 correction.
    assert.ok(Math.abs(differenceRad * arcsecPerRadian) < 5, utc)
  }
})
