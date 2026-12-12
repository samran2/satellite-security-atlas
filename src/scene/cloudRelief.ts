import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'

// A repeatable height field for shading within bright cloud banks. Only the day
// mosaic determines their extent. R stores height, GB store the downhill slope.
export function cloudRelief() {
  const size = 256
  const height = new Float32Array(size * size)
  let seed = 0x9612fa27
  const smooth = (t: number) => t * t * (3 - 2 * t)
  for (let scale = 16; scale >= 1; scale /= 2) {
    const side = size / scale
    const grid = new Float32Array(side * side)
    for (let i = 0; i < grid.length; i++) {
      seed ^= seed << 13
      seed ^= seed >>> 17
      seed ^= seed << 5
      grid[i] = seed / 0x80000000
    }
    const weight = 0.062 * Math.sqrt(scale)
    for (let y = 0; y < size; y++) {
      const row = Math.floor(y / scale) * side
      const next = (row + side) % grid.length
      const v = smooth(y % scale / scale)
      for (let x = 0; x < size; x++) {
        const left = Math.floor(x / scale)
        const right = (left + 1) % side
        const u = smooth(x % scale / scale)
        const a = grid[row + left] * (1 - u) + grid[row + right] * u
        const b = grid[next + left] * (1 - u) + grid[next + right] * u
        height[y * size + x] += (a + v * (b - a)) * weight
      }
    }
  }
  const pixel = (v: number) => Math.round(Math.max(0, Math.min(1, v + 0.5)) * 255)
  const pixels = new Uint8Array(height.length * 4)
  for (let i = 0; i < height.length; i++) {
    const x = i % size
    const row = i - x
    const left = row + (x + size - 1) % size
    const right = row + (x + 1) % size
    pixels[4 * i] = pixel(height[i])
    pixels[4 * i + 1] = pixel(1.25 * (height[left] - height[right]))
    pixels[4 * i + 2] = pixel(1.25 * (height[(i + height.length - size) % height.length] - height[(i + size) % height.length]))
    pixels[4 * i + 3] = 255
  }
  const map = new DataTexture(pixels, size, size)
  map.wrapS = map.wrapT = RepeatWrapping
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
