import { EARTH_RADIUS_KM, ORBIT_RADIUS_KM } from './circularOrbit.ts'

const radius = EARTH_RADIUS_KM / ORBIT_RADIUS_KM
const horizonCosine = Math.sqrt(1 - radius * radius)
const steps = 64

// Average Lambertian surface radiance over the solid angle Earth occupies at the spacecraft.
// Azimuth is integrated analytically. More rings near the limb resolve thin sunlit crescents.
function makeTwilightTable() {
  const table = new Float64Array(steps + 1)
  let noon = 0
  for (let ring = 0; ring < 48; ring++) {
    const u = (ring + 0.5) / 48
    const rayCos = horizonCosine + (1 - horizonCosine) * u * u
    const distance = rayCos - Math.sqrt(rayCos * rayCos - horizonCosine * horizonCosine)
    const normalUp = (1 - distance * rayCos) / radius
    const normalSide = distance * Math.sqrt(1 - rayCos * rayCos) / radius
    noon += u * normalUp
    for (let i = 0; i <= steps; i++) {
      const solarCos = horizonCosine * (2 * i / steps - 1)
      const axial = normalUp * solarCos
      const lateral = normalSide * Math.sqrt(1 - solarCos * solarCos)
      const litAngle = Math.acos(Math.max(-1, Math.min(1, -axial / lateral)))
      table[i] += u * (axial * litAngle + lateral * Math.sin(litAngle)) / Math.PI
    }
  }
  return table.map(value => value / noon)
}

const twilight = makeTwilightTable()

// Open the simulated camera exposure gradually after the entire Sun has set.
// The ramp spans about three degrees of further descent below the limb.
export function eclipseAdaptation(solarZenithCosine: number): number {
  const below = -solarZenithCosine - horizonCosine
  const x = Math.max(0, Math.min(1, (below - 0.005) / 0.045))
  return x * x * (3 - 2 * x)
}

export function earthshineDaylight(solarZenithCosine: number): number {
  if (solarZenithCosine <= -horizonCosine) return 0
  if (solarZenithCosine >= horizonCosine) return Math.min(1, solarZenithCosine)
  const index = (solarZenithCosine / horizonCosine + 1) * steps / 2
  const lower = Math.min(steps - 1, Math.floor(index))
  return twilight[lower] + (twilight[lower + 1] - twilight[lower]) * (index - lower)
}
