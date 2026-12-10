import { Body, GeoVector, KM_PER_AU, MakeTime, RotateVector, Rotation_EQJ_EQD } from 'astronomy-engine'
import { gstime, json2satrec, propagate } from 'satellite.js'
import archivedSample from '../data/starlink-group-15-18.json' with { type: 'json' }
import { EARTH_RADIUS_KM } from './circularOrbit.ts'
import { siderealGreenwichRadians } from './orbitalEphemeris.ts'

type EqDVector = readonly [number, number, number]

export interface StarlinkPoint {
  id: string
  label: string
  direction: EqDVector
  distanceKm: number
  horizonClearanceRad: number
  illuminated: boolean
}

const elements = archivedSample.elements.map(({ EPHEMERIS_TYPE, CLASSIFICATION_TYPE, ...element }) => {
  if (EPHEMERIS_TYPE !== 0) throw new RangeError('This archive sample requires SGP4-compatible mean elements.')
  const classification = CLASSIFICATION_TYPE === 'C' || CLASSIFICATION_TYPE === 'U' ? CLASSIFICATION_TYPE : undefined
  return {
    id: element.OBJECT_ID,
    label: element.OBJECT_NAME,
    orbit: json2satrec({ ...element, EPHEMERIS_TYPE, CLASSIFICATION_TYPE: classification }),
  }
})

export const starlinkSample = {
  launchLabel: archivedSample.launchLabel,
  launchId: archivedSample.launchId,
  launchAtUtc: archivedSample.launchAtUtc,
  source: archivedSample.source,
  sourceUrl: archivedSample.sourceUrl,
  catalogUrl: archivedSample.catalogUrl,
  archivedAtUtc: archivedSample.archivedAtUtc,
  retrievedAtUtc: archivedSample.retrievedAtUtc,
  // The supplemental elements are fit forward from their epochs. Keep replay
  // after the newest element epoch, clipping at the archive snapshot time.
  elementWindowStartsAtUtc: '2026-10-31T13:57:42.000Z',
  elementWindowEndsAtUtc: archivedSample.archivedAtUtc,
  startsAtUtc: '2026-10-31T16:32:45.000Z',
  endsAtUtc: '2026-10-31T16:33:45.000Z',
  demonstrationUtc: '2026-10-31T16:32:45.000Z',
  count: elements.length,
  // Position and velocity of fictional Echo-01 at demonstrationUtc. The
  // circular 550 km orbit puts the archived train above the limb at playback.
  positionEqdKm: [410.1336449405602, 4955.015984823791, -4814.545459690715],
  velocityEqdKmPerSecond: [-7.561646675164444, 0.643481883441995, 0.01810706877557309],
  cameraDirectionEqd: [0.5679417193597125, -0.7846583225214111, -0.24850255593980974],
} as const

const elementWindowStart = Date.parse(starlinkSample.elementWindowStartsAtUtc)
const elementWindowEnd = Date.parse(starlinkSample.elementWindowEndsAtUtc)
const radiansPerDegree = Math.PI / 180
const solarRadiusKm = 695_700
const minimumLimbClearance = 0.25 * radiansPerDegree
const maximumLimbClearance = 10 * radiansPerDegree
const sunGlareLimit = Math.cos(20 * radiansPerDegree)
const clusterLimit = Math.cos(4 * radiansPerDegree)

function subtract(a: EqDVector, b: EqDVector): EqDVector {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

function unit(vector: EqDVector, distance = Math.hypot(...vector)): EqDVector {
  return [vector[0] / distance, vector[1] / distance, vector[2] / distance]
}

function dot(a: EqDVector, b: EqDVector) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

function separation(a: EqDVector, b: EqDVector) {
  return Math.acos(Math.max(-1, Math.min(1, dot(a, b))))
}

function sunPositionEqdKm(date: Date): EqDVector {
  const time = MakeTime(date)
  const vector = RotateVector(Rotation_EQJ_EQD(time), GeoVector(Body.Sun, time, true))
  return [vector.x * KM_PER_AU, vector.y * KM_PER_AU, vector.z * KM_PER_AU]
}

function isSunlit(position: EqDVector, sun: EqDVector) {
  const sunward = subtract(sun, position)
  const sunDistance = Math.hypot(...sunward)
  const earthDistance = Math.hypot(...position)
  const earthward = unit(subtract([0, 0, 0], position), earthDistance)
  const earthRadius = Math.asin(EARTH_RADIUS_KM / earthDistance)
  const sunRadius = Math.asin(solarRadiusKm / sunDistance)
  return separation(earthward, unit(sunward, sunDistance)) >= earthRadius + sunRadius
}

/**
 * Find a compact train of modeled Starlink sightlines above the spherical Earth
 * limb, fully sunlit and clear of direct solar glare. Directions are geocentric
 * EQD axes applied to the observer's relative sightline; distances are in km.
 * The fixed archive supports historical replay within its element window only.
 */
export function starlinkTrain(date: Date, observerEqdKm: EqDVector): StarlinkPoint[] {
  const moment = date.getTime()
  const observerDistance = Math.hypot(...observerEqdKm)
  if (!Number.isFinite(moment) || moment < elementWindowStart || moment > elementWindowEnd
    || !Number.isFinite(observerDistance) || observerDistance <= EARTH_RADIUS_KM) return []

  const sun = sunPositionEqdKm(date)
  const earthward = unit(subtract([0, 0, 0], observerEqdKm), observerDistance)
  const earthLimb = Math.asin(EARTH_RADIUS_KM / observerDistance)
  const sunward = unit(subtract(sun, observerEqdKm))
  // SGP4 returns TEME. Rotate via the shared Earth-fixed meridian: TEME to
  // Earth-fixed uses -GMST and Earth-fixed to true equinox of date uses GAST.
  // https://docs.brahe.space/latest/learn/frames/teme.html
  const angle = siderealGreenwichRadians(date) - gstime(date)
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const view: StarlinkPoint[] = []

  for (const { id, label, orbit } of elements) {
    const propagated = propagate(orbit, date)
    if (!propagated) continue
    const { x, y, z } = propagated.position
    const position: EqDVector = [x * cos - y * sin, x * sin + y * cos, z]
    const sightline = subtract(position, observerEqdKm)
    const distanceKm = Math.hypot(...sightline)
    const direction = unit(sightline, distanceKm)
    const horizonClearanceRad = separation(earthward, direction) - earthLimb
    if (!Number.isFinite(horizonClearanceRad) || horizonClearanceRad < minimumLimbClearance
      || horizonClearanceRad > maximumLimbClearance || dot(direction, sunward) > sunGlareLimit) continue
    const illuminated = isSunlit(position, sun)
    if (illuminated) view.push({ id, label, direction, distanceKm, horizonClearanceRad, illuminated })
  }

  let train: StarlinkPoint[] = []
  for (const center of view) {
    const nearby = view.filter((point) => dot(point.direction, center.direction) >= clusterLimit)
    if (nearby.length > train.length) train = nearby
  }
  return train.length >= 3 ? train : []
}
