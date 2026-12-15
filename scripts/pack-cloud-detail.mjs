// Offline shader data, not a geographical cloud map. Source: Jeff Schmaltz,
// NASA LANCE/EOSDIS Rapid Response, Terra MODIS, Pacific Ocean, 1 February 2016.
// https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/87000/87456/pacificocean_tmo_2016032_lrg.jpg
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const sharp = createRequire(import.meta.url)('sharp')
const source = await readFile(process.argv[2])
if (createHash('sha256').update(source).digest('hex') !==
  '32e56a062b25af79bffc0024ebf34f68acf54ec2c39714e6ca7f0368613f5591') {
  throw Error('Expected the original pacificocean_tmo_2016032_lrg.jpg')
}

const size = 1536
const overlap = 224
const side = size + overlap
const pixels = Buffer.alloc(size * size * 3)
function fade(i) {
  const x = Math.min(1, i / overlap)
  return x * x * (3 - 2 * x)
}

// Remove scene illumination and local mean coverage. Blend overlapping edges
// on a torus, including both axes at corners. All channels encode signed data.
async function field(left, top, sigma, deviation, channel) {
  const cut = sharp(source).extract({ left, top, width: side, height: side }).greyscale()
  const raw = await cut.clone().raw().toBuffer()
  const low = await cut.blur(sigma).raw().toBuffer()
  const values = new Float32Array(size * size)
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const i = y * side + x
      const wx = x < size ? fade(x) : 1 - fade(x - size)
      const wy = y < size ? fade(y) : 1 - fade(y - size)
      values[(y % size) * size + x % size] += wx * wy * Math.tanh((raw[i] - low[i]) / deviation)
    }
  }
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length
  for (let i = 0; i < values.length; i++) {
    pixels[3 * i + channel] = Math.round(Math.max(0, Math.min(255, 127.5 + 117 * (values[i] - mean))))
  }
}

// Closed cells, scattered cells and finer wisps from three ocean-only windows.
await field(2730, 3300, 22, 38, 0)
await field(220, 3090, 19, 84, 1)
await field(840, 40, 6, 24, 2)
await sharp(pixels, { raw: { width: size, height: size, channels: 3 } })
  .webp({ quality: 90, smartSubsample: true, effort: 5 })
  .toFile('public/media/cloud-detail.webp')
