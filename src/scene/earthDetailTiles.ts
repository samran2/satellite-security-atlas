import { SRGBColorSpace, TextureLoader, Vector3 } from 'three'
import type { Texture } from 'three'

const columns = 4
const tileCount = 8
const capacity = 4
const gridSteps = 10
const fadeMs = 220
const turn = 2 * Math.PI

interface EarthDetailView {
  origin: Vector3
  forward: Vector3
  right: Vector3
  up: Vector3
  horizontal: number
  vertical: number
  greenwich: number
}

interface EarthDetailFrame extends EarthDetailView {
  now: number
}

type LoadTile = (url: string) => Promise<Texture>

function visibleCoverage({ origin, forward, right, up, horizontal, vertical, greenwich }: EarthDetailView) {
  const hits = new Uint16Array(tileCount)
  const ray = new Vector3()
  const originClearance = origin.lengthSq() - 1

  function sample(x: number, y: number) {
    ray.copy(forward).addScaledVector(right, x * horizontal).addScaledVector(up, y * vertical)
    const projection = origin.dot(ray)
    const squaredLength = ray.lengthSq()
    const discriminant = projection ** 2 - squaredLength * originClearance
    if (projection >= 0 || discriminant < 0) return
    const distance = (-projection - Math.sqrt(discriminant)) / squaredLength
    ray.multiplyScalar(distance).add(origin)
    // Same Earth-radius inertial axes and equirectangular UV as earthSurface.
    const longitude = Math.atan2(-ray.z, ray.x) - greenwich
    const unwrapped = longitude / turn + 0.5
    const column = Math.floor((unwrapped - Math.floor(unwrapped)) * columns)
    const row = ray.y >= 0 ? 0 : 1
    hits[row * columns + column]++
  }

  for (let row = 0; row <= gridSteps; row++) {
    const y = 2 * row / gridSteps - 1
    for (let column = 0; column <= gridSteps; column++) sample(2 * column / gridSteps - 1, y)
  }

  // A thin visible crescent can fall between samples near the frustum edge.
  if (!hits.some(Boolean)) {
    const depth = -origin.dot(forward)
    if (depth > 0) {
      const clamp = (value: number) => Math.max(-1, Math.min(1, value))
      sample(clamp(-origin.dot(right) / (depth * horizontal)), clamp(-origin.dot(up) / (depth * vertical)))
    }
  }
  return hits
}

/** Sparse texture slots match the shader's antimeridian-first tile IDs. */
export function createEarthDetailTiles(invalidate: () => void, loadTile?: LoadTile) {
  const textureLoader = loadTile ? null : new TextureLoader()
  const load = loadTile ?? (url => textureLoader!.loadAsync(url))
  const textures = Array<Texture | null>(tileCount).fill(null)
  const weights = new Float32Array(tileCount)
  const fadeStarts = new Float64Array(tileCount).fill(NaN)
  const resident = new Set<number>()
  const pending = new Set<number>()
  const failed = new Set<number>()
  let wanted = new Set<number>()
  let generation = 0
  let enabled = false
  let disposed = false
  let transitioning = false
  let visibleTileFailed = false

  function release(id: number) {
    textures[id]?.dispose()
    textures[id] = null
    weights[id] = 0
    fadeStarts[id] = NaN
    resident.delete(id)
  }

  function loadVisible() {
    for (const id of wanted) {
      if (resident.has(id) || pending.has(id) || failed.has(id)) continue
      if (resident.size + pending.size === capacity) {
        const oldestUnused = [...resident].find(tile => !wanted.has(tile))
        if (oldestUnused === undefined) return
        release(oldestUnused)
      }

      pending.add(id)
      const requestedGeneration = generation
      const row = Math.floor(id / columns)
      const column = id % columns
      const url = `${import.meta.env?.BASE_URL ?? '/'}media/earth-detail-${row}-${column}.webp`
      void load(url).then(texture => {
        pending.delete(id)
        if (disposed || !enabled || requestedGeneration !== generation || !wanted.has(id)) {
          texture.dispose()
        } else {
          texture.colorSpace = SRGBColorSpace
          texture.anisotropy = 4
          textures[id] = texture
          resident.add(id)
        }
        if (!disposed && enabled) invalidate()
      }, () => {
        pending.delete(id)
        if (requestedGeneration === generation && !disposed) failed.add(id)
        if (!disposed && enabled) invalidate()
      })
    }
  }

  function clear() {
    generation++
    wanted.clear()
    for (const id of resident) release(id)
    transitioning = false
    visibleTileFailed = false
  }

  return {
    uniforms: {
      earthDayTiles: { value: textures },
      earthDayTileWeights: { value: weights },
    },
    get count() { return resident.size },
    get transitioning() { return transitioning },
    get loading() { return enabled && (transitioning || [...wanted].some(id => !resident.has(id))) },
    get degraded() { return visibleTileFailed },
    setEnabled(next: boolean) {
      if (disposed || enabled === next) return
      enabled = next
      if (!enabled) clear()
      invalidate()
    },
    update(frame: EarthDetailFrame) {
      if (!enabled || disposed) return
      const coverage = visibleCoverage(frame)
      visibleTileFailed = [...failed].some(id => coverage[id] > 0)
      const priority = (id: number) => coverage[id] + (resident.has(id) || pending.has(id) ? 2 : 0)
      wanted = new Set([...coverage.keys()]
        .filter(id => coverage[id] > 0 && !failed.has(id))
        .sort((a, b) => priority(b) - priority(a))
        .slice(0, capacity))
      for (const id of wanted) {
        if (resident.delete(id)) resident.add(id)
      }
      loadVisible()
      transitioning = false
      for (const id of resident) {
        if (Number.isNaN(fadeStarts[id])) fadeStarts[id] = frame.now
        const progress = Math.min(1, Math.max(0, (frame.now - fadeStarts[id]) / fadeMs))
        weights[id] = progress * progress * (3 - 2 * progress)
        if (progress < 1) transitioning = true
      }
    },
    dispose() {
      disposed = true
      enabled = false
      clear()
    },
  }
}
