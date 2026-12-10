import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groundSkyAt, groundSkyScene } from '../src/scene/celestialSky.ts'

function close(actual: number, expected: number, tolerance: number, name: string) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${name}: expected ${expected}, got ${actual}`)
}

// NASA/JPL Horizons DE441, retrieved 2026-12-10 (local California date).
// Observer coord@399, lon 24.7 E, lat 58 N, height 0, AIRLESS.
// https://ssd-api.jpl.nasa.gov/doc/horizons.html
const horizons = [
  { seconds: 0, sun: [328.328108, -12.331882], moon: [296.771726, 16.001069], jupiter: [295.169989, 11.462048], lit: .1298994, diameter: 1967.069 / 3600, limb: 130.377524 },
  { seconds: 140, sun: [328.881055, -12.492456], moon: [297.205329, 15.737354], jupiter: [295.639144, 11.182245], lit: .1300346, diameter: 1966.872 / 3600, limb: 130.220513 },
  { seconds: 280, sun: [329.435114, -12.650473], moon: [297.639003, 15.474686], jupiter: [296.108527, 10.903539], lit: .1301701, diameter: 1966.675 / 3600, limb: 130.061618 },
] as const

test('hämäräylilennon paikka, alkuaika ja kesto vastaavat efemeridejä', () => {
  assert.deepEqual(groundSkyScene.observer, { latitude: 58, longitude: 24.7 })
  assert.equal(groundSkyScene.startsAt, '2025-04-30T20:10:00.000Z')
  assert.equal(groundSkyScene.durationSeconds, 280)
  assert.equal(groundSkyScene.centerAzimuth, 0)
})

test('Aurinko, Kuu ja Jupiter seuraavat Horizonsin todellisia atsimuutteja ja korkeuksia', () => {
  for (const reference of horizons) {
    const { sun, moon, planets } = groundSkyAt(reference.seconds)
    const jupiter = planets.find(planet => planet.id === 'jupiter')
    assert.ok(jupiter)
    for (const [name, position, [azimuth, altitude]] of [
      ['Sun', sun, reference.sun],
      ['Moon', moon, reference.moon],
      ['Jupiter', jupiter, reference.jupiter],
    ] as const) {
      close(position.azimuth, azimuth, .004, name + ' azimuth')
      close(position.altitude, altitude, .004, name + ' altitude')
    }
    close(jupiter.magnitude, -1.982, .12, 'Jupiter V magnitude')

    // Limb reference comes from projecting the Horizons Sun direction on the lunar sky plane.
    close(moon.illuminatedFraction, reference.lit, .001, 'topocentric illuminated fraction')
    close(moon.angularDiameterDeg, reference.diameter, .0005, 'topocentric apparent diameter')
    close(moon.brightLimbAngle, reference.limb, .02, 'bright limb from zenith toward increasing azimuth')
  }
})

test('planeetat pysyvät todellisella puolella horisonttia ja katselusuuntaa', () => {
  const { planets } = groundSkyAt(0)
  for (const [id, azimuth, altitude] of [
    ['mercury', 349.816320, -28.214006],
    ['venus', 7.687078, -30.713570],
    ['mars', 253.534545, 34.424919],
    ['saturn', 8.985210, -34.390154],
  ] as const) {
    const planet = planets.find(item => item.id === id)
    assert.ok(planet)
    close(planet.azimuth, azimuth, .004, id + ' azimuth')
    close(planet.altitude, altitude, .004, id + ' altitude')
  }
})

test('luettelotähdet seuraavat USNO:n korkeus- ja suuntakulmia ylilennon aikana', () => {
  // US Naval Observatory celestial navigation data, same site and date, airless hc and zn.
  // https://aa.usno.navy.mil/data/api.html#celnav
  for (const [seconds, references] of [
    [0, [['Capella', 309.544291, 30.348526], ['Vega', 64.607412, 30.538925], ['Polaris', 359.257225, 57.511560]]],
    [280, [['Capella', 310.305666, 29.873113], ['Vega', 65.443365, 31.100885], ['Polaris', 359.276021, 57.503624]]],
  ] as const) {
    const { stars } = groundSkyAt(seconds)
    for (const [name, azimuth, altitude] of references) {
      const star = stars.find(item => item.id === name)
      assert.ok(star)
      close(star.azimuth, azimuth, .015, name + ' azimuth')
      close(star.altitude, altitude, .015, name + ' altitude')
    }
  }
})
