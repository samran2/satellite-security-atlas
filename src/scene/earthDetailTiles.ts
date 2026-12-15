import { SRGBColorSpace, TextureLoader, Vector3 } from 'three'
import type { Texture } from 'three'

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

function visibleCoverage({ origin, forward, right, up, horizontal, vertical, greenwich }: EarthDetailView, columns: number) {
  const rows = columns / 2
  const hits = new Uint16Array(columns * rows)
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
    const v = Math.asin(Math.max(-1, Math.min(1, ray.y))) / Math.PI + 0.5
    const row = Math.max(0, rows - 1 - Math.floor(v * rows))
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

// Keep an independent ceiling per layer. Pending downloads occupy slots too.
function createTileCache(invalidate: () => void, loadTile: LoadTile | undefined, columns: number, prefix: string) {
  const tileCount = columns * columns / 2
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
      const url = `${import.meta.env?.BASE_URL ?? '/'}media/${prefix}-${row}-${column}.webp`
      void load(url).then(texture => {
        pending.delete(id)
        if (disposed || !enabled || requestedGeneration !== generation || !wanted.has(id)) {
          texture.dispose()
        } else {
          texture.colorSpace = SRGBColorSpace
          texture.anisotropy = 8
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
    textures, weights, resident,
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
      const coverage = visibleCoverage(frame, columns)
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

export function createEarthDetailTiles(invalidate: () => void, loadTile?: LoadTile) {
  const cache = createTileCache(invalidate, loadTile, 4, 'earth-detail')
  return expose(cache, {
    earthDayTiles: { value: cache.textures },
    earthDayTileWeights: { value: cache.weights },
  })
}

// A fixed-size set of four samplers keeps the whole sky shader within the
// WebGL 2 minimum of sixteen texture units even with all 72 source regions.
export function createEarthTerrainTiles(invalidate: () => void, loadTile?: LoadTile) {
  const columns = 12
  const cache = createTileCache(invalidate, loadTile, columns, 'terrain/bmng')
  const textures = Array<Texture | null>(capacity).fill(null)
  const locations = new Float32Array(3 * capacity)
  const sync = () => {
    let i = 0
    for (const id of cache.resident) {
      textures[i] = cache.textures[id]
      locations[i * 3] = id % columns
      locations[i * 3 + 1] = columns / 2 - 1 - Math.floor(id / columns)
      locations[i * 3 + 2] = cache.weights[id]
      i++
    }
    textures.fill(null, i)
    locations.fill(0, i * 3)
  }
  return expose(cache, {
    terrainTiles: { value: textures },
    terrainLocations: { value: locations },
  }, sync)
}

function expose<T>(cache: ReturnType<typeof createTileCache>, uniforms: T, sync?: () => void) {
  return {
    uniforms,
    get count() { return cache.count },
    get transitioning() { return cache.transitioning },
    get loading() { return cache.loading },
    get degraded() { return cache.degraded },
    setEnabled(enabled: boolean) { cache.setEnabled(enabled); sync?.() },
    update(frame: EarthDetailFrame) { cache.update(frame); sync?.() },
    dispose() { cache.dispose(); sync?.() },
  }
}
