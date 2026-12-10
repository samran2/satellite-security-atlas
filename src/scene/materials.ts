import { CanvasTexture, MeshPhysicalMaterial, MeshStandardMaterial, NoColorSpace, SRGBColorSpace, TextureLoader } from 'three'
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

function solarTexture() {
  return paintedTexture(960, 800, ctx => {
    ctx.fillStyle = '#12151a'
    ctx.fillRect(0, 0, 960, 800)
    const shades = ['#253447', '#1d293b', '#243049', '#222f42', '#283849']
    for (let col = 0; col < 10; col++) {
      for (let row = 0; row < 8; row++) {
        const x = 8 + col * 95
        const y = 11 + row * 96 + (row >= 4 ? 25 : 0)
        const cell = ctx.createLinearGradient(x, y, x + 90, y + 86)
        cell.addColorStop(0, shades[(row + col * 3 + col * row) % shades.length])
        cell.addColorStop(1, '#121c2c')
        ctx.fillStyle = cell
        ctx.beginPath()
        ctx.roundRect(x, y, 90, 86, 5)
        ctx.fill()
        ctx.strokeStyle = '#526177'
        ctx.lineWidth = 1.1
        ctx.stroke()
        ctx.fillStyle = 'rgba(176,189,207,.31)'
        for (let finger = 9; finger <= 81; finger += 6) ctx.fillRect(x + 3, y + finger, 84, 0.78)
        ctx.fillStyle = '#7b7f9a'
        ctx.fillRect(x + 4, y + 4, 1.7, 78)
        ctx.fillRect(x + 84, y + 4, 1.7, 78)
        ctx.fillStyle = '#b2a28a'
        for (const tab of [20, 67]) ctx.fillRect(x + tab, y + 84, 4, 5)
      }
    }
    ctx.fillStyle = '#4d5967'
    ctx.fillRect(6, 390, 948, 20)
    ctx.fillStyle = '#657181'
    ctx.fillRect(6, 391, 948, 1)
    ctx.fillStyle = '#9f8b66'
    ctx.fillRect(11, 797, 935, 1.5)
  })
}

function radarTexture() {
  return paintedTexture(768, 480, ctx => {
    ctx.fillStyle = '#20252b'
    ctx.fillRect(0, 0, 768, 480)
    const shades = ['#596268', '#566067', '#505a62', '#546069', '#4b565f', '#535e65']
    for (let row = 0; row < 8; row++) {
      for (let column = 0; column < 16; column++) {
        const x = 10 + column * 47
        const y = 10 + row * 57.5
        ctx.fillStyle = shades[(row * 7 + column * 3 + row * column) % shades.length]
        ctx.fillRect(x, y, 46, 56.5)
        ctx.fillStyle = '#d1dce81b'
        ctx.fillRect(x, y, 46, 1)
        ctx.fillStyle = '#1219226b'
        for (let line = 4; line < 55; line += 6) {
          for (let point = 3; point < 45; point += 6) {
            ctx.fillRect(x + point, y + line, 1.5, 1.5)
          }
        }
      }
    }
    ctx.strokeStyle = '#929b9b'
    ctx.strokeRect(4.5, 4.5, 759, 471)
  })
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
  const solar = new MeshPhysicalMaterial({
    map: solarMap, roughness: 0.43, metalness: 0.22, clearcoat: 0.74, clearcoatRoughness: 0.23,
  })
  const radarMap = radarTexture()
  const radar = new MeshStandardMaterial({ map: radarMap, roughness: 0.5, metalness: 0.51 })
  const foil = make(0xa38858, 0.49, 0.59)
  const machined = machinedSurface()
  const metal = make(0xa6a7a5, 0.39, 0.75)
  metal.roughnessMap = machined
  metal.bumpMap = machined
  metal.bumpScale = 0.0016
  let disposed = false
  const blanket = new TextureLoader().load(foilUrl, texture => {
    if (disposed) return
    foil.color.set(0xe4dabd)
    foil.map = texture
    foil.bumpMap = texture
    foil.bumpScale = 0.017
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
      radarMap.dispose()
      machined.dispose()
      for (const material of Object.values(materials)) material.dispose()
    },
  }
}

export type SatelliteMaterials = ReturnType<typeof satelliteMaterials>['materials']
