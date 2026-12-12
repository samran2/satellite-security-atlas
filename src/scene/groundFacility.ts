import {
  CanvasTexture, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh, MeshStandardMaterial,
  PlaneGeometry, SRGBColorSpace, Vector3,
} from 'three'
import type { Point } from '../domain/mission.ts'
import { batchMeshes, box, cylinder, roundedBox, strut, turn, wire } from './geometry.ts'

type Site = 'north' | 'coast' | 'ridge'

function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  draw(ctx)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function siding() {
  // Bake the narrow folds, runoff and contact shadows into the wall. Their
  // contrast then fades with distance as the texture is mip-filtered.
  return paint(1024, 256, ctx => {
    const wash = ctx.createLinearGradient(0, 0, 0, 256)
    wash.addColorStop(0, '#9ca5aa')
    wash.addColorStop(0.08, '#e1e3df')
    wash.addColorStop(0.77, '#e9e9e2')
    wash.addColorStop(0.97, '#cbcfc9')
    wash.addColorStop(1, '#a7afad')
    ctx.fillStyle = wash
    ctx.fillRect(0, 0, 1024, 256)
    for (let x = 0; x < 1024; x += 32) {
      ctx.fillStyle = '#ffffff52'
      ctx.fillRect(x, 0, 3, 256)
      ctx.fillStyle = x % 96 === 0 ? '#3d505c40' : '#3d505c2a'
      ctx.fillRect(x + 6, 0, 3, 256)
      ctx.fillStyle = '#3d505c13'
      ctx.fillRect(x + 9, 0, 4, 256)
    }
    ctx.fillStyle = '#62553808'
    for (let i = 1; i < 720; i++) {
      ctx.fillRect(i * 83 % 1024, i % 3 === 0 ? 256 : 0, 1 + i % 5, (i % 3 === 0 ? -1 : 1) * (i * 43 % 80))
    }
  })
}

function placard(site: Site) {
  return paint(512, 128, ctx => {
    ctx.fillStyle = '#203343'
    ctx.fillRect(0, 0, 512, 128)
    ctx.fillStyle = '#efa849'
    ctx.fillRect(0, 0, 24, 128)
    ctx.fillStyle = '#f6f7ee'
    ctx.font = '900 118px Arial, sans-serif'
    ctx.textAlign = 'center'
    const label = { north: 'GS-01', coast: 'GS-02', ridge: 'GS-03' }[site]
    for (let i = 0; i < label.length; i++) ctx.fillText(label[i], 94 + i * 87, 107, 81)
    ctx.fillStyle = '#203343'
    ctx.fillRect(352, 8, 5, 112)
    ctx.fillRect(48, 56, 90, 4)
  })
}

function finishes() {
  const standard = (color: number, roughness = 0.6, metalness = 0.16) => new MeshStandardMaterial({ color, roughness, metalness })
  return {
    concrete: standard(0x9ca19e, 0.94, 0),
    trim: standard(0x354551),
    dark: standard(0x15212a, 0.84, 0.04),
    metal: standard(0x9caeb6, 0.42, 0.52),
    panel: standard(0xbcc7c7),
    enamel: standard(0xe4e5de, 0.54, 0.08),
    yellow: standard(0xeaa342),
    lamp: new MeshStandardMaterial({ color: 0xffedcd, emissive: 0xffb966, emissiveIntensity: 2.4 }),
  }
}
type Finishes = ReturnType<typeof finishes>

// Each façade is drawn in the local XY plane with +Z pointing outwards.
function face(parent: Group, position: Point, angle = 0) {
  const group = new Group()
  group.position.set(...position)
  group.rotation.y = angle
  parent.add(group)
  return group
}

function louver(parent: Group, m: Finishes, origin: Point, width: number, height: number) {
  const wall = face(parent, origin)
  const count = Math.ceil(height / 0.105)
  box(wall, m.trim, [width + 0.08, height + 0.08, 0.06], [0, 0, 0.02])
  box(wall, m.dark, [width, height, 0.03], [0, 0, 0.045])
  for (let i = 0; i < count; i++) {
    const y = height * ((i + 0.5) / count - 0.5)
    box(wall, m.metal, [width, 0.027, 0.085], [0, y, 0.074]).rotation.x = 0.45
  }
}

function glazing(parent: Group, m: Finishes, glass: MeshStandardMaterial, x: number, bays: number) {
  const wall = face(parent, [x, 2.08, 0])
  const width = bays * 1.12
  box(wall, m.trim, [width + 0.24, 1.68, 0.12], [0, 0, 0.045])
  box(wall, m.dark, [width + 0.08, 1.53, 0.07], [0, 0, 0.096])
  box(wall, glass, [width, 1.43, 0.03], [0, 0, 0.125])
  for (let i = 1; i < bays; i++) {
    box(wall, m.trim, [0.072, 1.48, 0.084], [1.12 * i - width / 2, 0, 0.14])
  }
  box(wall, m.trim, [width, 0.05, 0.05], [0, 0.39, 0.143])
  box(wall, m.metal, [width + 0.32, 0.073, 0.29], [0, -0.83, 0.118])
  box(wall, m.trim, [width + 0.4, 0.095, 0.46], [0, 0.86, 0.21])
}

function airHandler(parent: Group, m: Finishes, x: number) {
  const unit = face(parent, [x, 3.98, -0.95])
  box(unit, m.trim, [2.05, 0.18, 1.32], [0, 0.09, 0])
  roundedBox(unit, m.panel, [2.24, 0.98, 1.44], [0, 0.66, 0], 0.04)
  louver(unit, m, [-0.28, 0.65, 0.72], 1.38, 0.65)
  box(unit, m.enamel, [0.48, 0.85, 0.04], [0.79, 0.65, 0.72])
  box(unit, m.trim, [2.28, 0.076, 1.48], [0, 1.15, 0])
  for (const fan of [-0.54, 0.54]) {
    cylinder(unit, m.metal, [0.45, 0.45], 0.086, [fan, 1.215, 0])
    cylinder(unit, m.dark, [0.4, 0.4], 0.015, [fan, 1.26, 0])
    cylinder(unit, m.metal, [0.095, 0.095], 0.034, [fan, 1.28, 0])
    for (let i = 0; i < 5; i++) {
      box(unit, m.metal, [0.026, 0.015, 0.82], [fan, 1.28, 0]).rotation.y = i * Math.PI / 5
    }
  }
  wire(unit, m.dark, [[0.78, 0.4, 0.73], [0.78, 0.28, 0.99], [0.79, 0, 1.1]], 0.054)
}

function roof(parent: Group, m: Finishes) {
  box(parent, m.dark, [12.13, 0.12, 7.13], [0, 3.72, 0])
  box(parent, m.trim, [12.38, 0.26, 7.38], [0, 3.84, 0])
  box(parent, m.metal, [12.39, 0.048, 7.39], [0, 3.965, 0])
  box(parent, m.concrete, [12.12, 0.039, 7.12], [0, 3.98, 0])
  for (let x = -5.7; x < 6; x += 0.6) box(parent, m.metal, [0.04, 0.04, 7.1], [x, 4, 0])
  for (const side of [-1, 1]) {
    box(parent, m.trim, [12.34, 0.136, 0.15], [0, 3.742, side * 3.71])
    for (const x of [-5.68, 5.68]) {
      const z = side * 3.62
      cylinder(parent, m.metal, [0.079, 0.079], 3.42, [x, 2.035, z], 'y', 12)
      for (const y of [0.48, 2.36, 3.62]) box(parent, m.trim, [0.192, 0.072, 0.224], [x, y, z])
      strut(parent, m.metal, [x, 0.35, z], [x, 0.17, side * 3.91], 0.08)
    }
  }
  airHandler(parent, m, -3.72)
  airHandler(parent, m, -1.02)
  const mast = face(parent, [4.23, 4, -1.64])
  box(mast, m.trim, [0.78, 0.12, 0.78], [0, 0.053, 0])
  cylinder(mast, m.metal, [0.043, 0.074], 2.5, [0, 1.33, 0], 'y', 12)
  for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.3]) {
    strut(mast, m.trim, [x, 0.11, z], [0, 1.02, 0], 0.024)
  }
  cylinder(mast, m.trim, [0.17, 0.12], 0.08, [0, 2.56, 0])
  cylinder(mast, m.enamel, [0.115, 0.185], 0.115, [0, 2.65, 0])
}

function entrance(front: Group, m: Finishes, glass: MeshStandardMaterial) {
  const door = face(front, [3.8, 0, 0])
  box(door, m.trim, [2.94, 3.36, 0.15], [0, 2.05, 0.071])
  box(door, m.dark, [1.36, 2.28, 0.115], [0, 1.51, 0.158])
  box(door, m.metal, [1.16, 2.15, 0.058], [0, 1.46, 0.204])
  box(door, m.trim, [0.88, 0.95, 0.05], [0, 1.95, 0.229])
  box(door, glass, [0.78, 0.85, 0.04], [0, 1.95, 0.249])
  box(door, m.dark, [0.062, 0.36, 0.087], [-0.45, 1.27, 0.262])
  box(door, m.trim, [0.16, 0.27, 0.09], [-0.9, 1.55, 0.18])
  box(door, m.lamp, [0.072, 0.022, 0.016], [-0.9, 1.625, 0.23])
  box(door, m.trim, [3.18, 0.142, 1.35], [0, 2.742, 0.69])
  box(door, m.lamp, [1.18, 0.045, 0.16], [0, 2.666, 0.96])
  for (const x of [-1.34, 1.34]) strut(door, m.metal, [x, 3.58, 0.14], [x, 2.78, 1.28], 0.028)

  for (let i = 0; i < 3; i++) {
    const top = 0.4 - i * 0.105
    const edge = 1.22 + i * 0.36
    const depth = i === 0 ? 1.22 : 0.36
    box(door, m.concrete, [2.52, top, depth], [0, top / 2, edge - depth / 2])
    box(door, m.trim, [2.43, 0.02, 0.063], [0, top, edge - 0.046])
  }
  box(door, m.concrete, [2.5, 0.084, 0.55], [0, 0.042, 2.235])
  for (const x of [-1.17, 1.17]) {
    for (const z of [0.35, 1.1]) strut(door, m.metal, [x, 0.4, z], [x, 1.29, z], 0.027)
    strut(door, m.metal, [x, 1.29, 0.32], [x, 1.29, 1.1], 0.032)
    strut(door, m.metal, [x, 1.29, 1.1], [x, 1.05, 1.94], 0.032)
    strut(door, m.metal, [x, 0.18, 1.85], [x, 1.08, 1.85], 0.027)
  }
}

function operations(site: Site, m: Finishes) {
  const group = new Group()
  const wall = new MeshStandardMaterial({ map: siding(), roughness: 0.72, metalness: 0.12 })
  const sign = new MeshStandardMaterial({ map: placard(site), roughness: 0.66 })
  const glass = new MeshStandardMaterial({
    roughness: 0.22, metalness: 0.25, emissive: 0x0b1c28,
    map: paint(512, 128, ctx => {
      const reflection = ctx.createLinearGradient(0, 0, 0, 128)
      reflection.addColorStop(0, '#152836')
      reflection.addColorStop(0.44, '#4d7084')
      reflection.addColorStop(0.69, '#305264')
      reflection.addColorStop(0.72, '#1e3544')
      reflection.addColorStop(1, '#112636')
      ctx.fillStyle = reflection
      ctx.fillRect(0, 0, 512, 128)
      ctx.fillStyle = '#ffdbab9c'
      for (const x of [17, 144, 275, 405]) ctx.fillRect(x, 14, 53, 4)
      ctx.fillStyle = '#b7d6e617'
      ctx.transform(1, 0, -0.36, 1, 0, 0)
      for (const x of [96, 182, 365]) ctx.fillRect(x, 0, 32, 128)
    }),
  })
  box(group, m.concrete, [12.28, 0.34, 7.28], [0, 0.17, 0])
  box(group, m.trim, [12.13, 0.14, 7.13], [0, 0.375, 0])
  box(group, wall, [12, 3.28, 7], [0, 2.06, 0])
  const front = face(group, [0, 0, 3.5])
  glazing(front, m, glass, -1.79, 6)
  entrance(front, m, glass)
  for (const x of [-5.25, 1.72]) {
    box(front, m.trim, [0.34, 0.16, 0.24], [x, 3.28, 0.11])
    box(front, m.lamp, [0.28, 0.09, 0.14], [x, 3.216, 0.188])
  }
  for (const side of [-1, 1]) {
    const end = face(group, [6 * side, 0, 0], side * Math.PI / 2)
    glazing(end, m, glass, -1.07 * side, 3)
    louver(end, m, [2.04 * side, 1.23, 0], 1.53, 0.82)
    for (const x of [-3.44, 3.44]) box(end, m.metal, [0.16, 3.3, 0.126], [x, 2.065, 0])
    const badge = new Mesh(new PlaneGeometry(2.12, 0.53), sign)
    badge.position.set(1.97 * side, 2.53, 0.025)
    end.add(badge)
  }
  const badge = new Mesh(new PlaneGeometry(2.38, 0.595), sign)
  badge.position.set(3.8, 3.24, 0.161)
  front.add(badge)
  const rear = face(group, [0, 0, -3.5], Math.PI)
  glazing(rear, m, glass, -2.52, 4)
  for (const x of [2.15, 4.1]) louver(rear, m, [x, 2.14, 0], 1.62, 1.08)
  roof(group, m)
  return batchMeshes(group)
}

function power(m: Finishes) {
  const group = new Group()
  box(group, m.concrete, [6.8, 0.16, 3.9], [0, 0.08, 0])
  box(group, m.dark, [5.87, 0.22, 2.84], [0, 0.27, 0])
  box(group, m.trim, [6.04, 0.14, 3.05], [0, 0.39, 0])
  roundedBox(group, m.panel, [5.94, 2.19, 2.94], [0, 1.535, 0], 0.045)
  box(group, m.trim, [6.05, 0.12, 3.06], [0, 2.64, 0])
  box(group, m.enamel, [6.1, 0.084, 3.1], [0, 2.723, 0])
  for (let i = -5; i <= 5; i++) box(group, m.panel, [0.07, 0.04, 2.94], [i * 0.54, 2.78, 0])

  for (const side of [-1, 1]) {
    const wall = face(group, [0, 0, side * 1.47], side === 1 ? 0 : Math.PI)
    louver(wall, m, [-2.04, 1.55, 0], 1.45, 1.66)
    for (const x of [-0.62, 0.58, 1.98]) {
      box(wall, m.trim, [1.13, 1.89, 0.04], [x, 1.53, 0.013])
      box(wall, m.enamel, [1.07, 1.83, 0.05], [x, 1.53, 0.046])
      box(wall, m.dark, [0.076, 0.29, 0.075], [x + 0.39, 1.48, 0.097])
      for (const y of [0.88, 2.15]) box(wall, m.metal, [0.08, 0.19, 0.08], [x - 0.52, y, 0.082])
      louver(wall, m, [x, 2.08, 0.07], 0.77, 0.36)
    }
    box(wall, m.trim, [0.43, 0.37, 0.12], [1.87, 1.47, 0.11])
    box(wall, m.yellow, [0.34, 0.066, 0.02], [1.87, 1.54, 0.18])
    for (const x of [-3.14, 3.14]) {
      cylinder(wall, m.trim, [0.15, 0.15], 0.08, [x, 0.2, 0.24], 'y', 12)
      cylinder(wall, m.yellow, [0.09, 0.09], 0.91, [x, 0.67, 0.24], 'y', 16)
      for (const y of [0.77, 1.01]) cylinder(wall, m.dark, [0.093, 0.093], 0.098, [x, y, 0.24], 'y', 16)
    }
    const end = face(group, [side * 2.97, 0, 0], side * Math.PI / 2)
    louver(end, m, [0, 1.78, 0], 2.34, 1.18)
    // Galvanised rails and transverse rungs under the three cable runs.
    for (const y of [0.56, 0.96]) box(end, m.metal, [2.54, 0.055, 0.17], [0, y, 0.08])
    for (let i = -4; i <= 4; i++) box(end, m.metal, [0.052, 0.4, 0.07], [0.3 * i, 0.76, 0.036])
    for (const y of [0.65, 0.76, 0.87]) {
      wire(end, m.dark, [[-1.11, y, 0], [-0.92, y, 0.132], [0.92, y, 0.132], [1.11, y, 0]], 0.038)
    }
  }
  return batchMeshes(group)
}

function shell() {
  // One UV triangle per panel keeps the seams uniform, including at the
  // poles. Blend face and sphere normals for gently bowed composite panels.
  const geometry = new IcosahedronGeometry(4, 3)
  const { position, normal, uv } = geometry.attributes
  const colors = new Float32BufferAttribute(new Float32Array(position.count * 3), 3)
  const axis = new Vector3()
  const a = new Vector3()
  const b = new Vector3()
  const c = new Vector3()
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i)
    b.fromBufferAttribute(position, i + 1)
    c.fromBufferAttribute(position, i + 2)
    const flat = b.sub(a).cross(c.sub(a)).normalize()
    const tone = 0.965 + 0.035 * Math.sin(i * 1.71)
    for (let j = i; j < i + 3; j++) {
      axis.fromBufferAttribute(normal, j).lerp(flat, 0.36).normalize()
      normal.setXYZ(j, axis.x, axis.y, axis.z)
      colors.setXYZ(j, tone, tone, tone)
    }
    uv.setXY(i, 0.0625, 0.125)
    uv.setXY(i + 1, 0.9375, 0.125)
    uv.setXY(i + 2, 0.5, 0.875)
  }
  geometry.setAttribute('color', colors)
  const map = paint(256, 256, ctx => {
    ctx.fillStyle = '#eff2f2'
    ctx.fillRect(0, 0, 256, 256)
    ctx.moveTo(16, 224)
    ctx.lineTo(240, 224)
    ctx.lineTo(128, 32)
    ctx.closePath()
    ctx.lineJoin = 'round'
    ctx.lineWidth = 9
    ctx.strokeStyle = '#d6dcdc'
    ctx.stroke()
    ctx.lineWidth = 3.2
    ctx.strokeStyle = '#8d9da4'
    ctx.stroke()
  })
  const material = new MeshStandardMaterial({ map, vertexColors: true, roughness: 0.72, metalness: 0.02 })
  const surface = new Mesh(geometry, material)
  surface.position.y = 4.35
  return surface
}

function radome(m: Finishes) {
  const group = new Group()
  cylinder(group, m.concrete, [3.75, 3.81], 0.22, [0, 0.11, 0], 'y', 80)
  cylinder(group, m.trim, [3.53, 3.56], 0.17, [0, 0.285, 0], 'y', 80)
  cylinder(group, m.panel, [3.46, 3.46], 1.9, [0, 1.3, 0], 'y', 80)
  cylinder(group, m.dark, [3.58, 3.58], 0.18, [0, 2.3, 0], 'y', 80)
  turn(group, m.metal, [[3.5, 2.29], [3.65, 2.29], [3.65, 2.35], [3.52, 2.39]], [0, 0, 0], 'y')
  for (let i = 1; i < 24; i++) {
    const sector = face(group, [0, 0, 0], i * Math.PI / 12)
    box(sector, m.metal, [0.064, 1.86, 0.064], [0, 1.29, 3.465])
    for (const y of [0.45, 2.13]) {
      cylinder(sector, m.trim, [0.028, 0.028], 0.035, [0, y, 3.5], 'z', 6)
    }
    if (i % 6 === 3) louver(sector, m, [0, 1.29, 3.49], 0.82, 0.63)
  }
  box(group, m.trim, [1.32, 2.03, 0.22], [0, 1.23, 3.455])
  box(group, m.enamel, [1.13, 1.87, 0.06], [0, 1.19, 3.57])
  box(group, m.trim, [0.066, 0.32, 0.092], [0.42, 1.21, 3.63])
  box(group, m.yellow, [0.32, 0.096, 0.02], [0, 1.68, 3.61])
  box(group, m.trim, [0.58, 0.09, 0.26], [0, 2.251, 3.62])
  box(group, m.lamp, [0.38, 0.074, 0.14], [0, 2.192, 3.654])
  box(group, m.concrete, [1.62, 0.214, 0.62], [0, 0.107, 3.85])
  group.add(shell())
  return batchMeshes(group)
}

/** Metres, +Y up, +Z towards the entrance. Position the three footprints independently. */
export function createGroundFacility(site: Site) {
  const m = finishes()
  return { operations: operations(site, m), power: power(m), radome: radome(m) }
}
