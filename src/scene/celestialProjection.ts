import { Vector3 } from 'three'
import type { Quaternion } from 'three'
import { orbitalEphemeris } from './orbitalEphemeris.ts'

type EphemerisBody = ReturnType<typeof orbitalEphemeris>[number]

interface SkyBody extends Omit<EphemerisBody, 'id'> {
  id: string
  visible: boolean
  occluded: boolean
  inertialDirection: Vector3
  inertialSunward: Vector3
}

const bodyColors: Readonly<Record<string, readonly [number, number, number]>> = {
  Sun: [1, 0.94, 0.77], Moon: [0.93, 0.91, 0.88], Mercury: [0.73, 0.69, 0.64],
  Venus: [0.98, 0.9, 0.77], Mars: [0.94, 0.46, 0.28], Jupiter: [0.96, 0.82, 0.66],
  Saturn: [0.95, 0.85, 0.62], Uranus: [0.52, 0.79, 0.87], Neptune: [0.44, 0.63, 0.89],
}

export function eqdDirection([x, y, z]: readonly [number, number, number], target: Vector3) {
  return target.set(x, z, -y)
}

// Fraction of a small circular solar disc above the local approximation to Earth's limb.
function unobscuredSun(altitude: number, radius: number) {
  const edge = Math.max(-1, Math.min(1, altitude / radius))
  return 0.5 + (Math.asin(edge) + edge * Math.sqrt(1 - edge * edge)) / Math.PI
}

function inFrustum(body: SkyBody, forward: Vector3, right: Vector3, up: Vector3, horizontal: number, vertical: number) {
  const direction = body.inertialDirection
  const depth = direction.dot(forward)
  const across = Math.abs(direction.dot(right))
  const above = Math.abs(direction.dot(up))
  if (depth >= 0 && across <= depth * horizontal && above <= depth * vertical) return true

  // Find the closest ray on the perspective rectangle, including its corners.
  const edgeAlignment = (fixed: number, free: number, field: number, freeField: number) => {
    const perpendicular = 1 + field ** 2
    const projection = depth + fixed * field
    const along = projection > 0 ? Math.min(freeField, free * perpendicular / projection) : freeField
    return (projection + free * along) / Math.sqrt(perpendicular + along ** 2)
  }
  const alignment = Math.max(
    edgeAlignment(across, above, horizontal, vertical),
    edgeAlignment(above, across, vertical, horizontal),
  )
  return alignment >= Math.cos(body.angularRadiusRad)
}

export function createCelestialProjection(epochMs: number, earthAngularRadius: number) {
  const capacity = 9
  const vectors = () => Array.from({ length: capacity }, () => new Vector3())
  const uniforms = {
    celestialCount: { value: 0 },
    celestialDirection: { value: vectors() },
    celestialSunward: { value: vectors() },
    celestialColor: { value: vectors() },
    celestialRadiusSine: { value: new Float32Array(capacity) },
    celestialStrength: { value: new Float32Array(capacity) },
    celestialKind: { value: new Int32Array(capacity) },
  }
  const inertialSun = new Vector3(1, 0, 0)
  const inertialEarth = new Vector3()
  const sunDirection = new Vector3()
  const earthDirection = new Vector3()
  const listed: SkyBody[] = []
  let sampleEpoch = epochMs
  let skyBodies: SkyBody[] = []
  let solarVisibility = 1
  let earthIllumination = 1
  let lastSample = -Infinity

  function sample(elapsed: number, satelliteKm: Vector3) {
    if (elapsed >= lastSample && elapsed - lastSample < 1) return
    const timestamp = new Date(sampleEpoch + elapsed * 1_000)
    const items = orbitalEphemeris(timestamp, [satelliteKm.x, -satelliteKm.z, satelliteKm.y])
    listed.splice(0, listed.length, ...items.map(body => ({
      ...body,
      id: body.label,
      visible: false,
      occluded: false,
      inertialDirection: eqdDirection(body.direction, new Vector3()),
      inertialSunward: body.sunward ? eqdDirection(body.sunward, new Vector3()) : new Vector3(),
    })))
    skyBodies = listed.filter(body => body.id !== 'Earth').sort((a, b) => b.distanceKm - a.distanceKm)
    lastSample = elapsed
  }

  return {
    uniforms,
    inertialSun,
    sunDirection,
    earthDirection,
    get bodies(): readonly SkyBody[] { return listed },
    get solarVisibility() { return solarVisibility },
    get earthIllumination() { return earthIllumination },
    setEpoch(epoch: number) {
      sampleEpoch = epoch
      lastSample = -Infinity
    },
    update(elapsed: number, satelliteKm: Vector3, inertialToModel: Quaternion, forward: Vector3, right: Vector3, up: Vector3, horizontal: number, vertical: number) {
      sample(elapsed, satelliteKm)
      inertialEarth.copy(satelliteKm).normalize().negate()
      earthDirection.copy(inertialEarth).applyQuaternion(inertialToModel)
      const earth = listed.find(body => body.id === 'Earth')
      if (earth) earth.inertialDirection.copy(inertialEarth)
      const sun = listed.find(body => body.id === 'Sun')
      if (sun) {
        inertialSun.copy(sun.inertialDirection)
        const solarSeparation = inertialSun.angleTo(inertialEarth)
        const solarAltitude = solarSeparation - earthAngularRadius
        solarVisibility = unobscuredSun(solarAltitude, sun.angularRadiusRad)
        const phase = Math.PI - solarSeparation
        earthIllumination = (Math.sin(phase) + (Math.PI - phase) * Math.cos(phase)) / Math.PI
      }
      sunDirection.copy(inertialSun).applyQuaternion(inertialToModel)

      for (const body of listed) {
        const altitude = body.inertialDirection.angleTo(inertialEarth) - earthAngularRadius
        body.occluded = body.id !== 'Earth' && altitude <= -body.angularRadiusRad
        body.visible = !body.occluded && inFrustum(body, forward, right, up, horizontal, vertical)
      }
      let index = 0
      for (const body of skyBodies) {
        if (!body.visible || index >= capacity) continue
        uniforms.celestialDirection.value[index].copy(body.inertialDirection)
        uniforms.celestialSunward.value[index].copy(body.inertialSunward)
        uniforms.celestialColor.value[index].set(...bodyColors[body.id])
        uniforms.celestialRadiusSine.value[index] = Math.sin(body.angularRadiusRad)
        uniforms.celestialStrength.value[index] = body.id === 'Sun' ? 1
          : body.id === 'Moon' ? 0.81
          : Math.min(0.9, 0.8 * 10 ** (-0.2 * body.magnitude))
        uniforms.celestialKind.value[index] = body.id === 'Sun' ? 0 : body.id === 'Moon' ? 1 : 2
        index++
      }
      uniforms.celestialCount.value = index
    },
    directionToBody(id: string, inertialToModel: Quaternion) {
      const body = listed.find(item => item.id === id)
      return body?.inertialDirection.clone().applyQuaternion(inertialToModel)
    },
  }
}
