import { eciToGeodetic, gstime, json2satrec, propagate } from 'satellite.js'
import { z } from 'zod'

export const iceyeFeed = 'https://celestrak.org/NORAD/elements/gp.php?NAME=ICEYE&FORMAT=JSON'
export const refreshPeriod = 2 * 3600_000
const maximumAge = 72 * 3600_000
const retryDelay = 15 * 60_000
const storageKey = 'orbit-atlas.iceye.v1'
const angle = z.number().min(0).max(360)
const element = z.object({
  OBJECT_NAME: z.string().regex(/^ICEYE[- ]X[0-9]{1,5}$/i),
  OBJECT_ID: z.string().max(20),
  NORAD_CAT_ID: z.number().int().positive().max(999999999),
  EPOCH: z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z?$/),
  MEAN_MOTION: z.number().min(10).max(17),
  ECCENTRICITY: z.number().min(0).lt(1),
  INCLINATION: angle.max(180), RA_OF_ASC_NODE: angle, ARG_OF_PERICENTER: angle, MEAN_ANOMALY: angle,
  EPHEMERIS_TYPE: z.literal(0).optional(), ELEMENT_SET_NO: z.number().int(),
  BSTAR: z.number(), MEAN_MOTION_DOT: z.number(), MEAN_MOTION_DDOT: z.number(),
})

export function parseIceye(input: unknown, now: number) {
  const unique = new Map<number, { data: z.infer<typeof element>; epoch: number }>()
  if (Array.isArray(input) && input.length <= 512) for (const raw of input) {
    const result = element.safeParse(raw)
    if (!result.success) continue
    const data = result.data
    const epoch = Date.parse(data.EPOCH.replace(/Z?$/, 'Z'))
    if (!Number.isFinite(epoch) || now - epoch > maximumAge || epoch - now > 86400_000) continue
    const previous = unique.get(data.NORAD_CAT_ID)
    if (!previous || previous.epoch < epoch) unique.set(data.NORAD_CAT_ID, { data, epoch })
  }
  return [...unique.values()].sort((a, b) => a.data.OBJECT_NAME.localeCompare(b.data.OBJECT_NAME, 'en', { numeric: true }))
    .map(({ data, epoch }) => ({
      data, epoch, orbit: json2satrec({ ...data, EPOCH: data.EPOCH.replace(/Z$/, '') }),
    }))
}

export type IceyeOrbit = ReturnType<typeof parseIceye>[number]

export function iceyePositions(records: IceyeOrbit[], time: number) {
  const utc = new Date(time)
  const sidereal = gstime(utc)
  return records.flatMap(({ orbit, epoch, data }) => {
    if (time - epoch > maximumAge || epoch - time > 86400_000) return []
    const state = propagate(orbit, utc)
    if (!state) return []
    const { latitude, longitude, height } = eciToGeodetic(state.position, sidereal)
    if (![latitude, longitude, height].every(Number.isFinite) || height < 100 || height > 2500) return []
    return [{ id: data.NORAD_CAT_ID, name: data.OBJECT_NAME, epoch,
      lat: latitude * 180 / Math.PI, lon: longitude * 180 / Math.PI, height }]
  })
}

type Catalog = { records: IceyeOrbit[]; fetched: number; failed: boolean }
let memory: Catalog | undefined
let retryAfter = 0
let pending: Promise<Catalog> | undefined

function recentCache(now: number) {
  let cache = memory
  try {
    const raw = localStorage.getItem(storageKey)
    if (raw && raw.length < 500_000) {
      const { fetched, rows } = JSON.parse(raw)
      if (Number.isFinite(fetched) && fetched <= now && fetched > (cache?.fetched ?? 0)) {
        const records = parseIceye(rows, now)
        if (records.length) cache = { records, fetched, failed: false }
      }
    }
  } catch { /* Storage is optional. */ }
  return cache
}

async function download(): Promise<Catalog> {
  const now = Date.now()
  const cached = recentCache(now)
  if (cached && now >= cached.fetched && now - cached.fetched < refreshPeriod) return cached
  const fallback = { records: cached?.records ?? [], fetched: cached?.fetched ?? 0, failed: true }
  if (now < retryAfter) return fallback
  try {
    const response = await fetch(iceyeFeed, {
      credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-cache',
      signal: AbortSignal.timeout(20000),
    })
    if (!response.ok || Number(response.headers.get('Content-Length')) > 500_000) throw Error()
    const content = await response.text()
    if (content.length > 500_000) throw Error()
    const records = parseIceye(JSON.parse(content), now)
    if (!records.length) throw Error()
    memory = { records, fetched: now, failed: false }
    try {
      localStorage.setItem(storageKey, JSON.stringify({ fetched: now, rows: records.map(record => record.data) }))
    } catch { /* Keep the in-memory cache for this session. */ }
    return memory
  } catch {
    retryAfter = Date.now() + retryDelay
    return fallback
  }
}

// Avoid parallel requests on remount and share the two-hour cache across tabs.
async function lockedDownload(): Promise<Catalog> {
  try {
    if (navigator.locks) return await navigator.locks.request(storageKey, download)
  } catch { /* Some private contexts disallow Web Locks. */ }
  return download()
}

export function loadIceye(): Promise<Catalog> {
  pending ??= lockedDownload().finally(() => { pending = undefined })
  return pending
}
