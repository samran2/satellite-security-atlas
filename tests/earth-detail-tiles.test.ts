import assert from 'node:assert/strict'
import test from 'node:test'
import { SRGBColorSpace, Texture, Vector3 } from 'three'
import { readFileSync } from 'node:fs'
import { createEarthDetailTiles, createEarthTerrainTiles } from '../src/scene/earthDetailTiles.ts'

const deg = Math.PI / 180
const north = new Vector3(0, 1, 0)

function frame(latitude: number, longitude: number, spread = 0.1, greenwich = 0) {
  const lat = latitude * deg
  const lon = longitude * deg
  const origin = new Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon))
    .multiplyScalar(6921 / 6371)
  const forward = origin.clone().normalize().negate()
  const right = new Vector3().crossVectors(forward, north).normalize()
  const up = new Vector3().crossVectors(right, forward)
  return { origin, forward, right, up, horizontal: spread, vertical: spread, greenwich: greenwich * deg, now: 0 }
}

function fakeTiles() {
  const requests: { file: string; resolve: (texture: Texture) => void; reject: () => void }[] = []
  let invalidations = 0
  const detail = createEarthDetailTiles(() => { invalidations++ }, url => new Promise((resolve, reject) => {
    requests.push({ file: url.split('/').at(-1)!, resolve, reject: () => reject(new Error('Unavailable tile')) })
  }))
  return { detail, requests, get invalidations() { return invalidations } }
}

function trackedTexture() {
  const texture = new Texture()
  let disposals = 0
  texture.addEventListener('dispose', () => { disposals++ })
  return { texture, get disposals() { return disposals } }
}

test('tiles follow the visible surface at the antimeridian and equator', () => {
  const seam = fakeTiles()
  seam.detail.setEnabled(true)
  seam.detail.update(frame(0, 180))
  assert.deepEqual(seam.requests.map(request => request.file).sort(), [
    'earth-detail-0-0.webp', 'earth-detail-0-3.webp', 'earth-detail-1-0.webp', 'earth-detail-1-3.webp',
  ])
  seam.detail.dispose()

  const rotated = fakeTiles()
  rotated.detail.setEnabled(true)
  rotated.detail.update(frame(-30, 30, 0.1, 120))
  assert.deepEqual(rotated.requests.map(request => request.file).sort(), ['earth-detail-1-0.webp', 'earth-detail-1-1.webp'])
  rotated.detail.dispose()
})

test('a pole uses only its own row and sky alone issues no requests', () => {
  const polar = fakeTiles()
  polar.detail.setEnabled(true)
  polar.detail.update(frame(89, 15, 0.4))
  assert.deepEqual(polar.requests.map(request => request.file).sort(), [
    'earth-detail-0-0.webp', 'earth-detail-0-1.webp', 'earth-detail-0-2.webp', 'earth-detail-0-3.webp',
  ])
  polar.detail.dispose()

  const sky = fakeTiles()
  const skyFrame = frame(45, 37)
  skyFrame.forward.negate()
  skyFrame.up.negate()
  sky.detail.update(skyFrame)
  sky.detail.setEnabled(true)
  sky.detail.update(skyFrame)
  assert.equal(sky.requests.length, 0)
  sky.detail.dispose()
})

test('the loader fades in each tile and bounds active textures and requests', async () => {
  const { detail, requests } = fakeTiles()
  const seam = frame(0, 180)
  detail.update(seam)
  assert.equal(requests.length, 0)
  detail.setEnabled(true)
  detail.update(seam)
  detail.update(seam)
  assert.equal(requests.length, 4)
  const initial = requests.map(request => {
    const tracked = trackedTexture()
    request.resolve(tracked.texture)
    return tracked
  })
  await Promise.resolve()
  assert.equal(detail.count, 4)
  assert.ok(initial.every(({ texture }) => texture.colorSpace === SRGBColorSpace))
  detail.update(seam)
  assert.equal(detail.transitioning, true)
  assert.ok(detail.uniforms.earthDayTileWeights.value.every(weight => weight === 0))
  detail.update({ ...seam, now: 110 })
  assert.equal(detail.uniforms.earthDayTileWeights.value[0], 0.5)
  detail.update({ ...seam, now: 220 })
  assert.equal(detail.uniforms.earthDayTileWeights.value[0], 1)
  assert.equal(detail.transitioning, false)

  detail.update({ ...frame(30, 43), now: 230 })
  assert.equal(requests.at(-1)?.file, 'earth-detail-0-2.webp')
  assert.equal(requests.length, 5)
  assert.equal(detail.count, 3)
  assert.equal(initial.reduce((sum, item) => sum + item.disposals, 0), 1)
  const newest = trackedTexture()
  requests.at(-1)?.resolve(newest.texture)
  await Promise.resolve()
  assert.equal(detail.count, 4)
  detail.dispose()
  assert.equal(detail.count, 0)
  assert.ok(initial.every(item => item.disposals === 1))
  assert.equal(newest.disposals, 1)
  assert.ok(detail.uniforms.earthDayTiles.value.every(texture => texture === null))
})

test('failed and outdated loads preserve the fallback without filling slots', async () => {
  const harness = fakeTiles()
  const { detail, requests } = harness
  const firstView = frame(30, 43)
  detail.setEnabled(true)
  detail.update(firstView)
  assert.equal(requests.length, 1)
  requests[0].reject()
  await Promise.resolve()
  detail.update(firstView)
  detail.setEnabled(false)
  detail.setEnabled(true)
  detail.update(firstView)
  assert.equal(requests.length, 1)
  assert.equal(detail.count, 0)

  const secondView = frame(-30, 43)
  detail.update(secondView)
  assert.equal(requests.length, 2)
  detail.setEnabled(false)
  detail.setEnabled(true)
  detail.update(secondView)
  assert.equal(requests.length, 2)
  const stale = trackedTexture()
  requests[1].resolve(stale.texture)
  await Promise.resolve()
  assert.equal(stale.disposals, 1)
  assert.equal(detail.count, 0)
  detail.update(secondView)
  assert.equal(requests.length, 3)
  detail.dispose()
  const invalidations = harness.invalidations
  const late = trackedTexture()
  requests[2].resolve(late.texture)
  await Promise.resolve()
  assert.equal(late.disposals, 1)
  assert.equal(detail.count, 0)
  assert.equal(harness.invalidations, invalidations)
})

test('native terrain maps the antimeridian to four fixed samplers and releases them on disable', async () => {
  const tiles = new Map<string, ReturnType<typeof trackedTexture>>()
  const terrain = createEarthTerrainTiles(() => {}, async url => {
    const item = trackedTexture()
    tiles.set(url.split('/').at(-1)!, item)
    return item.texture
  })
  const seam = frame(0, 180)
  terrain.setEnabled(true)
  terrain.update(seam)
  await Promise.resolve()
  terrain.update(seam)
  terrain.update({ ...seam, now: 220 })
  assert.deepEqual([...tiles.keys()].sort(), [
    'bmng-2-0.webp', 'bmng-2-11.webp', 'bmng-3-0.webp', 'bmng-3-11.webp',
  ])
  const { terrainTiles, terrainLocations } = terrain.uniforms
  assert.equal(terrain.count, 4)
  assert.equal(terrainTiles.value.length, 4)
  for (let i = 0; i < 4; i++) {
    const [x, y, weight] = terrainLocations.value.slice(i * 3, i * 3 + 3)
    assert.equal(weight, 1)
    assert.equal(terrainTiles.value[i], tiles.get(`bmng-${5 - y}-${x}.webp`)?.texture)
  }
  terrain.setEnabled(false)
  assert.ok(terrainTiles.value.every(t => t === null))
  assert.ok(terrainLocations.value.every(v => v === 0))
  assert.ok([...tiles.values()].every(item => item.disposals === 1))
  terrain.dispose()
})

test('native relief falls back to the composite if a tile is missing', async () => {
  const terrain = createEarthTerrainTiles(() => {}, async () => { throw Error('Unavailable') })
  terrain.setEnabled(true)
  terrain.update(frame(-45, 50))
  await Promise.resolve()
  terrain.update(frame(-45, 50))
  assert.equal(terrain.degraded, true)
  assert.equal(terrain.count, 0)
  assert.equal(terrain.loading, false)
  assert.ok(terrain.uniforms.terrainLocations.value.every(v => v === 0))
  terrain.dispose()
})

test('every 30-degree terrain region includes its four-pixel sampling gutter', () => {
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 12; col++) {
      const file = new URL(`../public/media/terrain/bmng-${row}-${col}.webp`, import.meta.url)
      const data = readFileSync(file)
      assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8 ')
      assert.equal(data.readUInt16LE(26) & 0x3fff, 1808)
      assert.equal(data.readUInt16LE(28) & 0x3fff, 1808)
    }
  }
})
