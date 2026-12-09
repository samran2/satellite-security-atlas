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
    const shades = ['#2d3856', '#222e4c', '#24334f', '#293453', '#2a3451']
    for (let col = 0; col < 10; col++) {
      for (let row = 0; row < 8; row++) {
        const x = 8 + col * 95
        const y = 10 + row * 98
        const cell = ctx.createLinearGradient(x, y, x + 90, y + 93)
        cell.addColorStop(0, shades[(row + col * 3 + col * row) % shades.length])
        cell.addColorStop(1, '#1a2338')
        ctx.fillStyle = cell
        ctx.beginPath()
        ctx.roundRect(x, y, 90, 93, 5)
        ctx.fill()
        ctx.strokeStyle = '#687486'
        ctx.lineWidth = 1.1
        ctx.stroke()
        ctx.fillStyle = 'rgba(180,184,199,.36)'
        for (let finger = 9; finger <= 88; finger += 6) ctx.fillRect(x + 3, y + finger, 84, 0.78)
        ctx.fillStyle = '#7b7f9a'
        ctx.fillRect(x + 4, y + 4, 1.7, 85)
        ctx.fillRect(x + 84, y + 4, 1.7, 85)
        ctx.fillStyle = '#b2a28a'
        for (const tab of [20, 67]) ctx.fillRect(x + tab, y + 91, 4, 7)
      }
    }
    ctx.fillStyle = '#9f8b66'
    ctx.fillRect(11, 797, 935, 1.5)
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
    map: solarMap, roughness: 0.36, metalness: 0.18, clearcoat: 0.55, clearcoatRoughness: 0.31,
  })
  const foil = make(0xb77b2b, 0.43, 0.56)
  const machined = machinedSurface()
  const metal = make(0xa6a7a5, 0.39, 0.75)
  metal.roughnessMap = machined
  metal.bumpMap = machined
  metal.bumpScale = 0.0016
  let disposed = false
  const blanket = new TextureLoader().load(foilUrl, texture => {
    if (disposed) return
    foil.color.set(0xffffff)
    foil.map = texture
    foil.bumpMap = texture
    foil.bumpScale = 0.021
    foil.needsUpdate = true
    onTextureReady()
  })
  blanket.colorSpace = SRGBColorSpace
  blanket.anisotropy = 8
  const materials = {
    solar, foil,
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
      iridescence: 0.42, iridescenceIOR: 1.42, iridescenceThicknessRange: [160, 310],
    }),
  }
  return {
    materials,
    dispose() {
      disposed = true
      blanket.dispose()
      solarMap.dispose()
      machined.dispose()
      for (const material of Object.values(materials)) material.dispose()
    },
  }
}

export type SatelliteMaterials = ReturnType<typeof satelliteMaterials>['materials']
