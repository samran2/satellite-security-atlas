// Offline packaging only. Run with Node and sharp available, passing the original
// NASA Blue Marble Next Generation August 2004 topography JPEG as the first argument.
// https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography/august/world.topo.200408.3x21600x10800.jpg
// Keep the observation grid intact. Copy four neighbouring texels into each gutter.
import { createRequire } from 'node:module'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
const sharp = createRequire(import.meta.url)('sharp')
const image = sharp(process.argv[2], { limitInputPixels: 240_000_000 })
const { width, height } = await image.metadata()
if (width !== 21600 || height !== 10800) throw Error('Expected the 21600 × 10800 NASA topographic mosaic')
const folder = 'public/media/terrain'
await mkdir(folder, { recursive: true })
const side = 1800
const pad = 4
const dim = side + pad * 2
const input = await image.removeAlpha().toColourspace('srgb').raw().toBuffer()
const pixels = Buffer.alloc(dim * dim * 3)
for (let row = 0; row < height / side; row++) {
  for (let col = 0; col < width / side; col++) {
    for (let y = 0; y < dim; y++) {
      const sy = Math.max(0, Math.min(height - 1, row * side + y - pad))
      const sx = (width + col * side - pad) % width
      const first = Math.min(dim, width - sx)
      const src = 3 * (sy * width + sx)
      const dest = 3 * y * dim
      input.copy(pixels, dest, src, src + first * 3)
      if (first < dim) input.copy(pixels, dest + first * 3, 3 * sy * width, 3 * (sy * width + dim - first))
    }
    await sharp(pixels, { raw: { width: dim, height: dim, channels: 3 } })
      .webp({ quality: 92, effort: 5, smartSubsample: true })
      .toFile(join(folder, `bmng-${row}-${col}.webp`))
  }
  console.log('Finished latitude band', row + 1)
}
