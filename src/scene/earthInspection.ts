import { maskHeight, maskWidth } from './observationCoverage.ts'

const rad = Math.PI / 180
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

// The portrait camera looks at Earth's centre. Its normalized position
// therefore gives the surface normal at the centre of the frame.
export function globeNormal(lat: number, lon: number, greenwich: number) {
  const phi = lat * rad
  const theta = lon * rad + greenwich
  return { x: Math.cos(phi) * Math.cos(theta), y: Math.sin(phi), z: -Math.cos(phi) * Math.sin(theta) }
}

export function geographicPoint(normal: { x: number; y: number; z: number }, greenwich: number) {
  const lon = (Math.atan2(-normal.z, normal.x) - greenwich) / rad
  return { lat: Math.asin(clamp(normal.y, -1, 1)) / rad, lon: ((lon + 180) % 360 + 360) % 360 - 180 }
}

// Sample the same flipped RGBA mask as the shader, including wrap at ±180°.
export function coverageAt(lat: number, lon: number, mask: ArrayLike<number>, active: number[]) {
  const x = (lon / 360 + 0.5) * maskWidth - 0.5
  const y = clamp((lat / 180 + 0.5) * maskHeight - 0.5, 0, maskHeight - 1)
  const left = Math.floor(x), bottom = Math.floor(y)
  const mix = (a: number, b: number, t: number) => a + (b - a) * t
  return active.map((enabled, slot) => {
    if (!enabled) return 0
    const row = (j: number) => {
      const read = (i: number) => mask[(j * maskWidth + (i + maskWidth) % maskWidth) * 4 + slot]
      return mix(read(left), read(left + 1), x - left)
    }
    return mix(row(bottom), row(Math.min(bottom + 1, maskHeight - 1)), y - bottom) / 255
  })
}

// Estimate regional coverage, not pixel provenance. The shader additionally
// rejects black pixels and can displace the cloud deck above the ground.
export function dominantSource(lat: number, lon: number, [base, east, west, incoming]: number[]) {
  const cosine = (centre: number) => Math.cos((lon - centre) * rad) * Math.cos(lat * rad)
  const visibility = (c: number) => {
    const t = clamp((c - 0.28) / 0.30, 0, 1)
    return t * t * (3 - 2 * t)
  }
  const a = cosine(-75.2), b = cosine(-137)
  const e = east * visibility(a), w = west * visibility(b)
  const geo = Math.max(e, w)
  const ea = e * 2 ** (14 * (a - Math.max(a, b)))
  const wa = w * 2 ** (14 * (b - Math.max(a, b)))
  const share = geo / Math.max(0.000001, ea + wa)
  const remaining = (1 - geo) * (1 - incoming)
  const weights = [base * remaining, ea * share, wa * share, incoming * (1 - geo), (1 - base) * remaining]
  const best = Math.max(...weights)
  return { slot: weights.indexOf(best), blended: best < 0.9 }
}

// Project into the same unit-sphere camera used by the full Earth shader.
// Only the part of the sight line between the camera and the satellite
// can be hidden by Earth. A satellite above the limb can remain visible.
type Vec = { x: number; y: number; z: number }
export function projectGlobePoint(point: Vec, origin: Vec, forward: Vec, right: Vec, up: Vec, vertical: number, aspect: number) {
  const x = point.x - origin.x, y = point.y - origin.y, z = point.z - origin.z
  const dot = (v: Vec) => x * v.x + y * v.y + z * v.z
  const depth = dot(forward)
  if (depth <= 0) return null
  const t = clamp(-dot(origin) / (x*x + y*y + z*z), 0, 1)
  if ((origin.x + t*x) ** 2 + (origin.y + t*y) ** 2 + (origin.z + t*z) ** 2 < 1) return null
  const u = dot(right) / (depth * vertical * aspect)
  const v = dot(up) / (depth * vertical)
  if (Math.abs(u) > 1 || Math.abs(v) > 1) return null
  return { x: (1 + u) * 50, y: (1 - v) * 50 }
}
