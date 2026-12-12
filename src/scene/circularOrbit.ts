export const EARTH_RADIUS_KM = 6371
export const ORBIT_ALTITUDE_KM = 550
export const ORBIT_RADIUS_KM = EARTH_RADIUS_KM + ORBIT_ALTITUDE_KM
const EARTH_GRAVITATIONAL_PARAMETER = 398600.4418 // km³/s²
const EARTH_ROTATION_RAD_PER_S = 7.292115e-5
export const ORBIT_MEAN_MOTION_RAD_PER_S = Math.sqrt(EARTH_GRAVITATIONAL_PARAMETER / ORBIT_RADIUS_KM ** 3)
export const ORBIT_SPEED_KM_PER_S = ORBIT_RADIUS_KM * ORBIT_MEAN_MOTION_RAD_PER_S
export const ORBIT_PERIOD_SECONDS = 2 * Math.PI / ORBIT_MEAN_MOTION_RAD_PER_S
export const GROUND_OBSERVER_LATITUDE_DEG = 58
export const GROUND_CROSSING_OFFSET_DEG = 3.65
export const STORY_LONGITUDE_DEG = 24.7
export const STORY_TRANSIT_SECONDS = 75

const DEG_PER_RAD = 180 / Math.PI
const SUN_ANGULAR_RADIUS_RAD = 0.2666 / DEG_PER_RAD

/** Sightline from a fixed observer on a rotating spherical Earth, using an illustrative orbit. */
export function observeCircularOrbit(secondsFromMeridian: number, latitude = GROUND_OBSERVER_LATITUDE_DEG, crossingOffset = GROUND_CROSSING_OFFSET_DEG) {
  const observerCos = Math.cos(latitude / DEG_PER_RAD)
  const observerSin = Math.sin(latitude / DEG_PER_RAD)
  const crossingCos = Math.cos((latitude + crossingOffset) / DEG_PER_RAD)
  const crossingSin = Math.sin((latitude + crossingOffset) / DEG_PER_RAD)
  const phase = ORBIT_MEAN_MOTION_RAD_PER_S * secondsFromMeridian
  const cosPhase = Math.cos(phase)
  const sinPhase = Math.sin(phase)
  const earthAngle = EARTH_ROTATION_RAD_PER_S * secondsFromMeridian
  const cosEarth = Math.cos(earthAngle)
  const sinEarth = Math.sin(earthAngle)

  // The inertial orbit crosses the observer's meridian to the north, travelling east.
  const orbitX = ORBIT_RADIUS_KM * crossingCos * cosPhase
  const orbitY = ORBIT_RADIUS_KM * sinPhase
  const orbitZ = ORBIT_RADIUS_KM * crossingSin * cosPhase
  const velocityX = -ORBIT_SPEED_KM_PER_S * crossingCos * sinPhase
  const velocityY = ORBIT_SPEED_KM_PER_S * cosPhase
  const velocityZ = -ORBIT_SPEED_KM_PER_S * crossingSin * sinPhase

  // Rotate into the Earth-fixed frame. Its rotating axes also affect the derivative.
  const fixedX = orbitX * cosEarth + orbitY * sinEarth
  const east = orbitY * cosEarth - orbitX * sinEarth
  const fixedVelocityX = velocityX * cosEarth + velocityY * sinEarth + EARTH_ROTATION_RAD_PER_S * east
  const eastVelocity = velocityY * cosEarth - velocityX * sinEarth - EARTH_ROTATION_RAD_PER_S * fixedX

  const north = orbitZ * observerCos - fixedX * observerSin
  const up = fixedX * observerCos + orbitZ * observerSin - EARTH_RADIUS_KM
  const northVelocity = velocityZ * observerCos - fixedVelocityX * observerSin
  const upVelocity = fixedVelocityX * observerCos + velocityZ * observerSin
  const rangeKm = Math.hypot(east, north, up)

  // The cross product isolates angular change from movement straight along the sightline.
  const sweep = Math.hypot(
    north * upVelocity - up * northVelocity,
    up * eastVelocity - east * upVelocity,
    east * northVelocity - north * eastVelocity,
  )

  return {
    azimuthDeg: Math.atan2(east, north) * DEG_PER_RAD,
    elevationDeg: Math.atan2(up, Math.hypot(east, north)) * DEG_PER_RAD,
    rangeKm,
    angularSpeedDegPerSec: sweep * DEG_PER_RAD / rangeKm ** 2,
  }
}

function localUnit(azimuth: number, elevation: number) {
  const horizontal = Math.cos(elevation / DEG_PER_RAD)
  return {
    east: Math.sin(azimuth / DEG_PER_RAD) * horizontal,
    north: Math.cos(azimuth / DEG_PER_RAD) * horizontal,
    up: Math.sin(elevation / DEG_PER_RAD),
  }
}

/** A circular solar disc clipped by the locally straight edge of Earth's limb. */
export function solarDiscVisibleFraction(limbClearanceRad: number, solarAngularRadiusRad = SUN_ANGULAR_RADIUS_RAD) {
  const edge = Math.max(-1, Math.min(1, limbClearanceRad / solarAngularRadiusRad))
  return 0.5 + (Math.asin(edge) + edge * Math.sqrt(1 - edge * edge)) / Math.PI
}

/** Sightline illumination using the Sun and Earth as angular discs seen by the satellite. */
export function satelliteSunlitFraction(sightline: ReturnType<typeof observeCircularOrbit>, sunAzimuthDeg: number, sunElevationDeg: number) {
  const towardsSatellite = localUnit(sightline.azimuthDeg, sightline.elevationDeg)
  const towardsSun = localUnit(sunAzimuthDeg, sunElevationDeg)
  const sameDirection = towardsSatellite.east * towardsSun.east
    + towardsSatellite.north * towardsSun.north + towardsSatellite.up * towardsSun.up
  const geocentricSunProjection = sightline.rangeKm * sameDirection + EARTH_RADIUS_KM * towardsSun.up
  const separation = Math.acos(Math.max(-1, Math.min(1, -geocentricSunProjection / ORBIT_RADIUS_KM)))
  const earthAngularRadius = Math.asin(EARTH_RADIUS_KM / ORBIT_RADIUS_KM)
  return solarDiscVisibleFraction(separation - earthAngularRadius)
}
