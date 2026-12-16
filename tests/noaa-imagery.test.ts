import assert from 'node:assert/strict'
import test from 'node:test'
import { swathWeights } from '../src/scene/observationCoverage.ts'
import { hasEarthCoverage, observationTimes, observationUrl, previousUtcDay, refreshMs, scanCandidates } from '../src/scene/noaaImagery.ts'

const clock = Date.parse('2026-01-01T00:08:00Z')

test('VIIRS uses the previous UTC date and requests the globe without location or camera data', () => {
  assert.equal(previousUtcDay(clock), '2025-12-31')
  const url = new URL(observationUrl('NOAA-20 VIIRS', previousUtcDay(clock), 4096))
  assert.equal(url.origin, 'https://gibs.earthdata.nasa.gov')
  assert.equal(url.searchParams.get('BBOX'), '-90,-180,90,180')
  assert.equal(url.searchParams.get('TIME'), '2025-12-31')
  assert.equal(url.searchParams.get('HEIGHT'), '2048')
  assert.equal(url.searchParams.get('LAYERS'), 'VIIRS_NOAA20_CorrectedReflectance_TrueColor')
})

test('incoming VIIRS swaths use the current UTC day above the completed base', async () => {
  const signal = new AbortController().signal
  assert.deepEqual(await observationTimes('VIIRS · NRT', clock, signal), ['2026-01-01'])
  assert.deepEqual(await observationTimes('NOAA-20 VIIRS', clock, signal), ['2025-12-31'])
  const swath = new Uint8ClampedArray(128)
  swath.fill(110, 0, 8)
  assert.equal(hasEarthCoverage(swath, true), true)
  assert.equal(hasEarthCoverage(swath), false)
})

test('GOES scan candidates respect published intervals, outages and year boundaries', () => {
  const prior = '2025-12-31T23:20:00Z'
  const latest = '2025-12-31T23:50:00Z'
  assert.equal(refreshMs, 600000)
  assert.deepEqual(scanCandidates('2025-12-31/' + latest + '/PT10M', clock), [latest, '2025-12-31T23:40:00Z', '2025-12-31T23:30:00Z', prior])
  assert.deepEqual(scanCandidates([latest, prior, latest, '2026-01-01T00:20:00Z', 'junk'].join(','), clock), [latest, prior])
  assert.deepEqual(scanCandidates('2025-12-30/2025-12-30T23:40:00Z/PT10M', clock), [])
})

test('rejects black and transparent placeholders while accepting a partly covered swath', () => {
  const full = new Uint8ClampedArray(128)
  assert.equal(hasEarthCoverage(full), false)
  for (let i = 3; i < full.length; i += 4) full[i] = 255
  assert.equal(hasEarthCoverage(full), false)
  full.fill(110, 0, 40)
  assert.equal(hasEarthCoverage(full), true)
})

test('scan edges fade inward across the date line and preserve the interior and opposite pole', () => {
  const width = 32
  const pixels = new Uint8ClampedArray(width * 16 * 4).fill(210)
  pixels.fill(0, 0, 4)
  const weights = swathWeights(pixels, width, 16)
  assert.equal(weights[0], 0)
  assert.equal(weights[1], 0)
  assert.equal(weights[width - 1], 0)
  for (let i = 2; i < 10; i++) {
    assert.equal(weights[i], weights[width - i])
    assert.equal(weights[i], weights[width * i])
    assert.ok(weights[i] > weights[i - 1])
  }
  assert.equal(weights[10], 255)
  assert.equal(weights[width * 15], 255)
})

test('GOES backfill respects real gaps and the start of short scan intervals', () => {
  const stamps = scanCandidates('2025-12-31T23:00:00Z,2025-12-31T23:40:00Z/2025-12-31T23:50:00Z/PT10M', clock)
  assert.deepEqual(stamps, ['2025-12-31T23:50:00Z', '2025-12-31T23:40:00Z', '2025-12-31T23:00:00Z'])
})

test('isolated dark water does not open a window onto archived clouds', () => {
  const pixels = new Uint8ClampedArray(32 * 16 * 4).fill(210)
  pixels.fill(0, 256, 260)
  assert.ok(swathWeights(pixels, 32, 16).every(v => v === 255))
})
