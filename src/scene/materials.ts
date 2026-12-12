import { CanvasTexture, MeshPhysicalMaterial, MeshStandardMaterial, NoColorSpace, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'
import foilUrl from './thermal-blanket.jpg?url'

function paintedTexture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D')
  paint(ctx)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function forEachSolarCell(paint: (x: number, y: number, col: number, row: number) => void) {
  for (let col = 0; col < 10; col++) {
    for (let row = 0; row < 8; row++) {
      const centreGap = row < 4 ? 0 : 34
      paint(8 + col * 95, 7 + row * 94 + centreGap, col, row)
    }
  }
}

function solarTexture() {
  return paintedTexture(960, 800, ctx => {
    ctx.fillStyle = '#3e3933'
    ctx.fillRect(0, 0, 960, 800)
    const shades = ['#252a30', '#1c2127', '#2a2a2f', '#232631', '#1d252c']
    forEachSolarCell((x, y, col, row) => {
      const cell = ctx.createLinearGradient(x, y, x + 90, y + 90)
      cell.addColorStop(0, shades[(row + col * 3 + col * row) % shades.length])
      cell.addColorStop(1, '#171b22')
      ctx.fillStyle = cell
      ctx.beginPath()
      ctx.roundRect(x, y, 90, 90, 4)
      ctx.fill()
      ctx.strokeStyle = '#585a61'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.fillStyle = 'rgba(166,169,180,.28)'
      for (let finger = 9; finger <= 81; finger += 6) ctx.fillRect(x + 3, y + finger, 84, 0.78)
      const warmContact = (col * 5 + row * 3) % 13 < 2
      ctx.fillStyle = warmContact ? '#916e5a' : '#66656b'
      ctx.fillRect(x + 4, y + 4, warmContact ? 3.8 : 1.5, 82)
      ctx.fillRect(x + 84, y + 4, 1.5, 82)
      ctx.fillStyle = '#aa9280'
      for (const tab of [20, 67]) ctx.fillRect(x + tab, y + 86, 4, 8)
    })
    ctx.fillStyle = '#64696b'
    ctx.fillRect(6, 381, 948, 33)
    ctx.fillStyle = '#3c3e40'
    ctx.fillRect(6, 413, 948, 2)
  })
}

// Pack glass coverage in red and local roughness in green. The exposed centre
// strip and inter-cell substrate then reflect the Sun differently to coverglass.
function solarFinish() {
  const finish = paintedTexture(240, 200, ctx => {
    ctx.scale(0.25, 0.25)
    ctx.fillStyle = '#08d000'
    ctx.fillRect(0, 0, 960, 800)
    ctx.fillStyle = '#fb6800'
    forEachSolarCell((x, y) => ctx.fillRect(x, y, 90, 90))
  })
  finish.colorSpace = NoColorSpace
  return finish
}

function radarTexture() {
  // The Gen4 aperture reads as a single finely patterned metallic surface.
  // Mip filtering integrates the small repeating pattern at orbital-view distance.
  const texture = paintedTexture(12, 12, ctx => {
    ctx.fillStyle = '#788286'
    ctx.fillRect(0, 0, 12, 12)
    for (const [x, y] of [[2, 1], [8, 7]]) {
      ctx.fillStyle = '#434b50'
      ctx.fillRect(x - 1, y + 1, 4, 3)
      ctx.fillStyle = '#b7c2c5'
      ctx.fillRect(x, y, 2, 3)
    }
  })
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.repeat.set(64, 40)
  return texture
}

function machinedSurface() {
  const texture = paintedTexture(128, 128, ctx => {
    ctx.fillStyle = '#d7d7d7'
    ctx.fillRect(0, 0, 128, 128)
    for (let y = 0; y < 128; y++) {
      const shade = 197 + ((y * 17 + y ** 2 * 3) % 39)
      ctx.fillStyle = `rgb(${shade} ${shade} ${shade})`
      ctx.fillRect(0, y, 128, 1)
    }
  })
  texture.colorSpace = NoColorSpace
  return texture
}

export function satelliteMaterials(onTextureReady: () => void) {
  const make = (color: number, roughness: number, metalness: number) => new MeshStandardMaterial({ color, roughness, metalness })
  const solarMap = solarTexture()
  const solarSurface = solarFinish()
  const solar = new MeshPhysicalMaterial({
    map: solarMap, roughness: 0.84, roughnessMap: solarSurface, metalness: 0.12,
    clearcoat: 0.92, clearcoatMap: solarSurface, clearcoatRoughness: 0.16,
  })
  const radarMap = radarTexture()
  const radar = new MeshStandardMaterial({
    map: radarMap, bumpMap: radarMap, bumpScale: 0.0013, roughness: 0.38, metalness: 0.65,
  })
  // A thin dielectric outer film adds a neutral glint over the warm metallized blanket.
  const foil = new MeshPhysicalMaterial({
    color: 0xbda16d, roughness: 0.34, metalness: 0.68, clearcoat: 0.45, clearcoatRoughness: 0.23,
  })
  const machined = machinedSurface()
  const metal = make(0xa6a7a5, 0.39, 0.75)
  metal.roughnessMap = machined
  metal.bumpMap = machined
  metal.bumpScale = 0.0016
  let disposed = false
  const blanket = new TextureLoader().load(foilUrl, texture => {
    if (disposed) return
    // Balance the amber source texture toward the pale gold of the sunlit Gen4 references.
    foil.color.setRGB(1.0, 1.35, 1.25)
    foil.map = texture
    foil.bumpMap = texture
    foil.bumpScale = 0.005
    foil.needsUpdate = true
    onTextureReady()
  })
  blanket.colorSpace = SRGBColorSpace
  blanket.anisotropy = 8
  const materials = {
    solar, radar, foil,
    carbon: make(0x202126, 0.63, 0.18),
    shade: make(0x383c44, 0.52, 0.49),
    black: make(0x121418, 0.81, 0.06),
    metal,
    titanium: make(0xdad7ce, 0.36, 0.65),
    ceramic: make(0xe4e1d8, 0.76, 0.07),
    reflector: make(0xd7dce0, 0.24, 0.52),
    brass: make(0xb18a50, 0.42, 0.66),
    copper: make(0xbc805a, 0.39, 0.55),
    tape: make(0x956332, 0.58, 0.23),
    cable: make(0xe0d5bb, 0.74, 0.01),
    board: make(0x334335, 0.72, 0.09),
    glass: new MeshPhysicalMaterial({
      color: 0x303734, roughness: 0.21, metalness: 0.29,
      clearcoat: 0.95, clearcoatRoughness: 0.14,
      iridescence: 0.42, iridescenceIOR: 1.42,
      iridescenceThicknessMinimum: 160, iridescenceThicknessMaximum: 310,
    }),
  }
  return {
    materials,
    dispose() {
      disposed = true
      blanket.dispose()
      solarMap.dispose()
      solarSurface.dispose()
      radarMap.dispose()
      machined.dispose()
      for (const material of Object.values(materials)) material.dispose()
    },
  }
}

export type SatelliteMaterials = ReturnType<typeof satelliteMaterials>['materials']
