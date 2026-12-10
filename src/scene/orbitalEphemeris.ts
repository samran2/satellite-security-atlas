import { Body, GeoVector, Illumination, KM_PER_AU, MakeTime, RotateVector, Rotation_EQJ_EQD, SiderealTime } from 'astronomy-engine'
import { EARTH_RADIUS_KM } from './circularOrbit.ts'

// Mean spherical radii in km. NASA/JPL physical parameters and IAU 2015 nominal solar radius.
// https://ssd.jpl.nasa.gov/planets/phys_par.html
// https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html
// https://doi.org/10.3847/0004-6256/152/2/41
const bodies = [
  { id: 'sun', body: Body.Sun, radiusKm: 695_700 },
  { id: 'moon', body: Body.Moon, radiusKm: 1_737.4 },
  { id: 'mercury', body: Body.Mercury, radiusKm: 2_439.4 },
  { id: 'venus', body: Body.Venus, radiusKm: 6_051.8 },
  { id: 'earth', body: Body.Earth, radiusKm: EARTH_RADIUS_KM },
  { id: 'mars', body: Body.Mars, radiusKm: 3_389.5 },
  { id: 'jupiter', body: Body.Jupiter, radiusKm: 69_911 },
  { id: 'saturn', body: Body.Saturn, radiusKm: 58_232 },
  { id: 'uranus', body: Body.Uranus, radiusKm: 25_362 },
  { id: 'neptune', body: Body.Neptune, radiusKm: 24_622 },
] as const

export type OrbitalBodyId = (typeof bodies)[number]['id']
type Vec3 = readonly [number, number, number]

export interface OrbitalBody {
  id: OrbitalBodyId
  label: string
  direction: Vec3
  sunward: Vec3 | null
  angularRadiusRad: number
  phaseFraction: number
  magnitude: number
  distanceKm: number
  earthOccluded: boolean
}

function subtract(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

function directionOf(vector: Vec3, distance = Math.hypot(...vector)): Vec3 {
  return [vector[0] / distance, vector[1] / distance, vector[2] / distance]
}

function dot(a: Vec3, b: Vec3) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

function lunarPhaseMagnitude(phaseRad: number) {
  // The lunar phase law used by Astronomy Engine (MoonMagnitude).
  return 1.49 * phaseRad + 0.0431 * phaseRad ** 4
}

export function siderealGreenwichRadians(date: Date) {
  return SiderealTime(date) * Math.PI / 12
}

/**
 * Apparent solar-system directions from an Earth satellite. The input is its
 * geocentric position in km, in the true equator and equinox of date (EQD).
 * EQD input/output axes are +X equinox, +Y right ascension 6 h, +Z north pole.
 * The Three.js orbital frame uses [x, z, -y].
 */
export function orbitalEphemeris(date: Date, satelliteEqdKm: Vec3): OrbitalBody[] {
  const satelliteDistanceKm = Math.hypot(...satelliteEqdKm)
  if (!Number.isFinite(satelliteDistanceKm) || satelliteDistanceKm <= EARTH_RADIUS_KM) {
    throw new RangeError('The observer must be outside the spherical Earth.')
  }
  const time = MakeTime(date)
  const rotation = Rotation_EQJ_EQD(time)
  const geocentricEqd = (body: Body): Vec3 => {
    const vector = RotateVector(rotation, GeoVector(body, time, true))
    return [vector.x * KM_PER_AU, vector.y * KM_PER_AU, vector.z * KM_PER_AU]
  }
  const sunEqdKm = geocentricEqd(Body.Sun)
  const earthAngularRadius = Math.asin(EARTH_RADIUS_KM / satelliteDistanceKm)
  const earthDirection = directionOf(subtract([0, 0, 0], satelliteEqdKm), satelliteDistanceKm)

  return bodies.map(({ id, body, radiusKm }) => {
    const geocentric = body === Body.Sun ? sunEqdKm : geocentricEqd(body)
    const sightline = subtract(geocentric, satelliteEqdKm)
    const distanceKm = Math.hypot(...sightline)
    const direction = directionOf(sightline, distanceKm)
    const angularRadiusRad = Math.asin(radiusKm / distanceKm)
    const sunward = body === Body.Sun ? null : directionOf(subtract(sunEqdKm, geocentric))
    const phaseCosine = sunward ? Math.max(-1, Math.min(1, -dot(direction, sunward))) : 1
    const phaseFraction = (1 + phaseCosine) / 2
    const phaseRad = Math.acos(phaseCosine)
    let magnitude
    if (body === Body.Earth) {
      // Indicative Lambert-sphere magnitude. The Earth shader resolves its own illumination.
      const lambert = (Math.sin(phaseRad) + (Math.PI - phaseRad) * phaseCosine) / Math.PI
      magnitude = -3.99 + 5 * Math.log10(distanceKm * Math.hypot(...sunEqdKm) / KM_PER_AU ** 2)
        - 2.5 * Math.log10(Math.max(lambert, 1e-10))
    } else {
      const illumination = Illumination(body, time)
      magnitude = illumination.mag + 5 * Math.log10(distanceKm / (illumination.geo_dist * KM_PER_AU))
      if (body === Body.Moon) {
        magnitude += lunarPhaseMagnitude(phaseRad) - lunarPhaseMagnitude(illumination.phase_angle * Math.PI / 180)
      }
    }

    // A disk crossing the limb remains available so the Earth shader can mask it per ray.
    const fullOccultationLimit = earthAngularRadius - angularRadiusRad
    const earthOccluded = body !== Body.Earth && fullOccultationLimit >= 0
      && dot(earthDirection, direction) >= Math.cos(fullOccultationLimit)
    return { id, label: body, direction, sunward, angularRadiusRad, phaseFraction, magnitude, distanceKm, earthOccluded }
  })
}
