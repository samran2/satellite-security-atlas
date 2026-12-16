// A single low-resolution RGBA texture holds one coverage mask per source.
// Fade inward from missing scan edges without blurring the actual imagery.
export const maskWidth = 1024
export const maskHeight = maskWidth / 2

export function swathWeights(pixels: Uint8ClampedArray, width: number, height: number, radius = 9) {
  const distance = new Uint8Array(width * height)
  for (let i = 0; i < distance.length; i++) {
    const j = i * 4
    if (pixels[j + 3] && Math.max(pixels[j], pixels[j + 1], pixels[j + 2]) > 6) distance[i] = radius
  }
  // A lone dark texel in the ocean is not a missing swath. Only feather
  // connected gaps, so a dark wave cannot reveal a patch of archive clouds.
  const raw = distance.slice()
  for (let i = width; i < distance.length - width; i++) {
    if (raw[i]) continue
    const x = i % width
    const left = x ? i - 1 : i + width - 1
    const right = x === width - 1 ? i - width + 1 : i + 1
    if (raw[left] && raw[right] && raw[i - width] && raw[i + width]) distance[i] = radius
  }
  // Truncated city-block distance. Continue through the date line, but do
  // not wrap from one pole to the other.
  for (let row = 0; row < distance.length; row += width) {
    let d = radius
    for (let x = -radius; x < width; x++) {
      const i = row + (x < 0 ? x + width : x)
      d = Math.min(d + 1, distance[i])
      if (x >= 0) distance[i] = d
    }
    d = radius
    for (let x = width + radius - 1; x >= 0; x--) {
      const i = row + (x >= width ? x - width : x)
      d = Math.min(d + 1, distance[i])
      if (x < width) distance[i] = d
    }
  }
  for (let i = width; i < distance.length; i++) distance[i] = Math.min(distance[i], distance[i - width] + 1)
  for (let i = distance.length - width - 1; i >= 0; i--) distance[i] = Math.min(distance[i], distance[i + width] + 1)
  for (let i = 0; i < distance.length; i++) {
    const t = Math.max(0, (distance[i] - 1) / (radius - 1))
    distance[i] = Math.round(255 * t * t * (3 - 2 * t))
  }
  return distance
}

export function scanCoverage(image: ImageBitmap) {
  const canvas = document.createElement('canvas')
  canvas.width = maskWidth
  canvas.height = maskHeight
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw Error('Cannot read scan coverage')
  // The bitmap has already been flipped for the equirectangular texture.
  context.imageSmoothingEnabled = false
  context.drawImage(image, 0, 0, maskWidth, maskHeight)
  return swathWeights(context.getImageData(0, 0, maskWidth, maskHeight).data, maskWidth, maskHeight)
}
