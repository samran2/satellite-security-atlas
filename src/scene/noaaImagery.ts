// A daily composite avoids disclosing the viewer's location or camera path.
// Keep a completed day below the swaths arriving throughout the current UTC day.
export function previousUtcDay(now: number) {
  return new Date(now - 86_400_000).toISOString().slice(0, 10)
}

export const sources = ['NOAA-20 VIIRS', 'GOES East', 'GOES West', 'VIIRS · NRT'] as const
export type Source = typeof sources[number]
const layers = {
  'NOAA-20 VIIRS': 'VIIRS_NOAA20_CorrectedReflectance_TrueColor',
  'VIIRS · NRT': 'VIIRS_NOAA20_CorrectedReflectance_TrueColor',
  'GOES East': 'GOES-East_ABI_GeoColor',
  'GOES West': 'GOES-West_ABI_GeoColor',
}
export const refreshMs = 10 * 60_000
const options = { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' } as const

// DescribeDomains can contain gaps and multiple disjoint ranges. Only use
// reported observation times, never the download time or a guessed scan.
export function scanCandidates(domain: string, now: number) {
  const values = new Set<number>()
  for (const range of domain.split(',')) {
    const [start, end, interval] = range.trim().split('/')
    const first = Date.parse(start)
    const last = Date.parse(end || start)
    if (!Number.isFinite(first) || !Number.isFinite(last) || last < first || last > now || now - last >= 86_400_000) continue
    values.add(last)
    if (interval === 'PT10M') {
      for (let n = 1; n < 4; n++) {
        const scan = last - n * refreshMs
        if (scan < first || now - scan >= 86_400_000) break
        values.add(scan)
      }
    }
  }
  return [...values].sort((a, b) => b - a).slice(0, 4).map(time => new Date(time).toISOString().replace('.000Z', 'Z'))
}

export async function observationTimes(source: Source, now: number, signal: AbortSignal) {
  if (source === sources[0]) return [previousUtcDay(now)]
  if (source === sources[3]) return [new Date(now).toISOString().slice(0, 10)]
  const url = new URL('https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/wmts.cgi')
  url.search = new URLSearchParams({
    SERVICE: 'WMTS', REQUEST: 'DescribeDomains', VERSION: '1.0.0',
    LAYER: layers[source], TILEMATRIXSET: '1km',
    TIME: previousUtcDay(now) + '/' + new Date(now + 86_400_000).toISOString().slice(0, 10),
  }).toString().replace('%2F', '/') // DescribeDomains requires a literal range delimiter.
  const response = await fetch(url, { ...options, signal, cache: 'no-cache' })
  if (!response.ok) throw Error('GIBS time index unavailable')
  const xml = new DOMParser().parseFromString(await response.text(), 'application/xml')
  const latest = scanCandidates(xml.querySelector('Domain')?.textContent ?? '', now)
  if (!latest.length) throw Error('No recent scan')
  return latest
}

export function observationUrl(source: Source, day: string, width: number) {
  const url = new URL('https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi')
  url.search = new URLSearchParams({
    SERVICE: 'WMS', VERSION: '1.3.0', REQUEST: 'GetMap',
    LAYERS: layers[source],
    STYLES: '', CRS: 'EPSG:4326', BBOX: '-90,-180,90,180',
    WIDTH: String(width), HEIGHT: String(width / 2), FORMAT: 'image/jpeg', TIME: day,
  }).toString()
  return url.href
}

// Missing swaths can be opaque black, including in an HTTP 200 response.
export function hasEarthCoverage(pixels: Uint8ClampedArray, partial = false) {
  let available = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] && Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > 12) available++
  }
  return available > pixels.length / (partial ? 256 : 32)
}

class MissingCoverage extends Error {}

async function fetchObservation(source: Source, stamp: string, width: number, signal: AbortSignal) {
  const result = await fetch(observationUrl(source, stamp, width), { ...options, signal, cache: source === sources[0] ? 'default' : 'no-cache' })
  if (!result.ok || result.headers.get('content-type')?.split(';')[0] !== 'image/jpeg') {
    throw Error('NOAA image unavailable')
  }
  const blob = await result.blob()
  signal.throwIfAborted()
  const image = await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none' })
  try {
    signal.throwIfAborted()
    if (image.width !== width || image.height !== width / 2) throw Error('Unexpected image dimensions')
    const sample = document.createElement('canvas')
    sample.width = 64
    sample.height = 32
    const context = sample.getContext('2d')
    if (!context) throw Error('Cannot check coverage')
    context.drawImage(image, 0, 0, 64, 32)
    if (!hasEarthCoverage(context.getImageData(0, 0, 64, 32).data, source === sources[3])) throw new MissingCoverage('Missing coverage')
    return image
  } catch (error) {
    image.close()
    throw error
  }
}

// GIBS may list a new scan before the image is populated. Retry only an
// empty product, not an HTTP error. Cap backfill at four published times
// and revalidate a previously blank frame on the next scheduled check.
export async function nextObservation(source: Source, now: number, previous: string | undefined, width: number, signal: AbortSignal) {
  const candidates = await observationTimes(source, now, signal)
  for (const stamp of candidates) {
    if (previous && (stamp < previous || (stamp === previous && source !== sources[3]))) return
    try {
      return { stamp, bitmap: await fetchObservation(source, stamp, width, signal) }
    } catch (error) {
      if (!(error instanceof MissingCoverage)) throw error
      // An empty current day is expected at the UTC date boundary.
      if (source === sources[3]) return
    }
  }
  throw Error('No usable observation')
}
