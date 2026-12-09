import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace } from 'three'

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
  return paintedTexture(768, 384, ctx => {
    ctx.fillStyle = '#141d31'
    ctx.fillRect(0, 0, 768, 384)
    for (let col = 0; col < 9; col++) {
      for (let row = 0; row < 5; row++) {
        const x = 9 + col * 84
        const y = 8 + row * 74
        const cell = ctx.createLinearGradient(x, y, x + 80, y + 71)
        cell.addColorStop(0, ['#253c74', '#263561', '#1d3768'][(col * 5 + row) % 3])
        cell.addColorStop(0.65, '#16264f')
        cell.addColorStop(1, '#101f40')
        ctx.fillStyle = cell
        ctx.fillRect(x, y, 80, 71)
        ctx.strokeStyle = '#5c6e94'
        ctx.lineWidth = 0.9
        ctx.strokeRect(x + 1, y + 1, 78, 69)
        ctx.fillStyle = 'rgba(147,171,210,.39)'
        ctx.fillRect(x + 4, y + 6, 73, 1.4)
        for (let streak = 12; streak < 69; streak += 4) ctx.fillRect(x + 3, y + streak, 74, 0.45)
        ctx.fillStyle = '#9b8b6d'
        ctx.fillRect(x + 75, y + 20, 2, 34)
      }
    }
    ctx.fillStyle = '#9d7c49'
    ctx.fillRect(8, 379, 749, 1)
  })
}

function foilTexture() {
  return paintedTexture(256, 256, ctx => {
    const image = ctx.createImageData(256, 256)
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const folds = Math.sin(x * 0.13 + Math.cos(y * 0.07) * 2.8) * Math.sin(y * 0.19 - x * 0.08)
        const wrinkles = Math.sin(x * 1.41 + y * 0.63 + Math.cos(y * 0.2) * 3) * Math.sin(y * 0.48 - x * 0.49)
        const brightness = 182 + folds * 29 + wrinkles * 18
        image.data.set([brightness + 48, brightness + 9, brightness - 80, 255], (y * 256 + x) * 4)
      }
    }
    ctx.putImageData(image, 0, 0)
    ctx.strokeStyle = 'rgba(112,67,13,.4)'
    ctx.lineWidth = 2
    ctx.strokeRect(4, 4, 248, 248)
    ctx.setLineDash([2, 4])
    ctx.strokeRect(9, 9, 238, 238)
  })
}

export function satelliteMaterials() {
  const make = (color: number, roughness: number, metalness: number) => new MeshStandardMaterial({ color, roughness, metalness })
  const solar = make(0xffffff, 0.39, 0.3)
  solar.map = solarTexture()
  const foil = make(0xffffff, 0.37, 0.44)
  foil.map = foilTexture()
  foil.bumpMap = foil.map
  foil.bumpScale = 0.038

  return {
    solar, foil,
    carbon: make(0x171b22, 0.59, 0.25),
    shade: make(0x28333b, 0.62, 0.35),
    metal: make(0x8c979d, 0.34, 0.64),
    titanium: make(0xd0d5d7, 0.33, 0.57),
    ceramic: make(0xd7d5cb, 0.67, 0.1),
    brass: make(0xb78b50, 0.42, 0.6),
    copper: make(0xc18054, 0.45, 0.51),
    board: make(0x254942, 0.72, 0.17),
    glass: new MeshStandardMaterial({ color: 0x174d62, roughness: 0.13, metalness: 0.5, emissive: 0x023049, emissiveIntensity: 0.42 }),
    glassEdge: new MeshStandardMaterial({ color: 0x457a8a, roughness: 0.28, metalness: 0.43, emissive: 0x071c2b, emissiveIntensity: 0.7 }),
  }
}

export type SatelliteMaterials = ReturnType<typeof satelliteMaterials>
