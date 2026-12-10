import {
  Body, Equator, Horizon, Illumination, KM_PER_AU, MakeTime, Observer,
  RotateVector, Rotation_EQJ_HOR, SphereFromVector, Vector,
} from 'astronomy-engine'
import type { AstroTime } from 'astronomy-engine'
import { GROUND_OBSERVER_LATITUDE_DEG } from './circularOrbit.ts'
import groundStarCatalog from './groundStars.json' with { type: 'json' }

export const groundSkyScene = {
  observer: { latitude: GROUND_OBSERVER_LATITUDE_DEG, longitude: 24.7 },
  startsAt: '2025-04-30T20:10:00.000Z',
  durationSeconds: 280,
  centerAzimuth: 0,
} as const

const startTime = Date.parse(groundSkyScene.startsAt)
const observer = new Observer(groundSkyScene.observer.latitude, groundSkyScene.observer.longitude, 0)
const radiansPerDegree = Math.PI / 180
const moonRadiusKm = 1737.4 // IAU radius used by NASA/JPL Horizons.
const nakedEyePlanets = [
  ['mercury', Body.Mercury],
  ['venus', Body.Venus],
  ['mars', Body.Mars],
  ['jupiter', Body.Jupiter],
  ['saturn', Body.Saturn],
] as const

interface HorizontalDirection {
  /** Degrees clockwise from true north, with east at 90 degrees. */
  azimuth: number
  /** Degrees above the geometric horizon. */
  altitude: number
}

function horizontalBody(body: Body, time: AstroTime) {
  // Of-date equator including aberration, topocentric observer and an airless horizon.
  // https://github.com/cosinekitty/astronomy/tree/v2.1.19/source/js
  const { ra, dec, dist, vec } = Equator(body, time, observer, true, true)
  const { azimuth, altitude } = Horizon(time, observer, ra, dec)
  return { direction: { azimuth, altitude }, dist, vec }
}

function illuminatedFraction(sun: Vector, moon: Vector) {
  const x = sun.x - moon.x
  const y = sun.y - moon.y
  const z = sun.z - moon.z
  // Phase angle at the Moon, between the directions to the Sun and to the observer.
  const phaseCosine = -(moon.x * x + moon.y * y + moon.z * z) / (moon.Length() * Math.hypot(x, y, z))
  return (1 + phaseCosine) / 2
}

function brightLimbAngle(sun: HorizontalDirection, moon: HorizontalDirection) {
  const deltaAzimuth = (sun.azimuth - moon.azimuth) * radiansPerDegree
  const sunAltitude = sun.altitude * radiansPerDegree
  const moonAltitude = moon.altitude * radiansPerDegree

  // Components of the Sun direction tangent to the lunar disk, in the local sky frame.
  const right = Math.cos(sunAltitude) * Math.sin(deltaAzimuth)
  const up = Math.sin(sunAltitude) * Math.cos(moonAltitude)
    - Math.cos(sunAltitude) * Math.sin(moonAltitude) * Math.cos(deltaAzimuth)
  return Math.atan2(right, up) / radiansPerDegree
}

function starsAt(time: AstroTime) {
  // Apply Earth rotation, precession and nutation to the HYG J2000 coordinates.
  const rotation = Rotation_EQJ_HOR(time, observer)
  return groundStarCatalog.stars.map(({ id, ra, dec, magnitude }) => {
    const rightAscension = ra * 15 * radiansPerDegree
    const declination = dec * radiansPerDegree
    const cosDeclination = Math.cos(declination)
    const equatorial = new Vector(
      cosDeclination * Math.cos(rightAscension),
      cosDeclination * Math.sin(rightAscension),
      Math.sin(declination),
      time,
    )
    const { lon, lat } = SphereFromVector(RotateVector(rotation, equatorial))
    return { id, azimuth: (360 - lon) % 360, altitude: lat, magnitude }
  })
}

/** Apparent sky directions at elapsed seconds from the fixed observation epoch. */
export function groundSkyAt(elapsedSeconds: number) {
  const time = MakeTime(new Date(startTime + 1000 * elapsedSeconds))
  const sun = horizontalBody(Body.Sun, time)
  const moon = horizontalBody(Body.Moon, time)
  return {
    sun: sun.direction,
    moon: {
      ...moon.direction,
      illuminatedFraction: illuminatedFraction(sun.vec, moon.vec),
      /** Degrees from local up toward increasing azimuth. */
      brightLimbAngle: brightLimbAngle(sun.direction, moon.direction),
      angularDiameterDeg: 2 * Math.asin(moonRadiusKm / (moon.dist * KM_PER_AU)) / radiansPerDegree,
    },
    planets: nakedEyePlanets.map(([id, body]) => ({
      id,
      ...horizontalBody(body, time).direction,
      magnitude: Illumination(body, time).mag,
    })),
    stars: starsAt(time),
  }
}
