import {
  BufferGeometry, CylinderGeometry, DataTexture, DoubleSide, Float32BufferAttribute, Group,
  LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, TorusGeometry,
} from 'three'
import type { Point } from '../domain/mission.ts'
import { batchMeshes, box, cylinder, roundedBox, strut, turn, wire } from './geometry.ts'

const tau = Math.PI * 2
const pivot = 8.35
const radius = 6.5
const vertex = 1.95
const focus = 5.1
const depth = (r: number) => vertex + r * r / (4 * focus)

function finishes() {
  const coat = (color: number, roughness: number, metalness: number) =>
    new MeshStandardMaterial({ color, roughness, metalness })
  return {
    white: coat(0xe4e9ec, 0.53, 0.11),
    frame: coat(0xa6b3bd, 0.58, 0.25),
    steel: coat(0x788897, 0.38, 0.54),
    dark: coat(0x334557, 0.58, 0.3),
    seal: coat(0x17222c, 0.76, 0.06),
    orange: coat(0xf97c22, 0.5, 0.09),
    concrete: coat(0x9b9c9b, 0.95, 0),
  }
}
type Finishes = ReturnType<typeof finishes>

// Coordinates in the horizontal plane of the deck and the local plane of the aperture.
const deck = (a: number, r: number, y: number): Point => [r * Math.sin(a), y, r * Math.cos(a)]
const dish = (a: number, r: number, z: number): Point => [r * Math.cos(a), r * Math.sin(a), z]

function pedestal(m: Finishes) {
  const g = new Group()
  cylinder(g, m.concrete, [3.41, 3.45], 0.24, [0, 0.12, 0], 'y', 80)
  cylinder(g, m.dark, [1.73, 1.8], 0.12, [0, 0.3, 0], 'y', 48)
  cylinder(g, m.frame, [1.66, 1.66], 0.14, [0, 0.43, 0], 'y', 48)
  cylinder(g, m.white, [1.04, 1.35], 2.67, [0, 1.81, 0], 'y', 48)
  for (let i = 0; i < 24; i++) {
    const a = i * tau / 24
    cylinder(g, m.dark, [0.065, 0.065], 0.09, deck(a, 1.55, 0.54), 'y', 6)
    if (i % 2) {
      const rib = box(g, m.frame, [0.08, 2.61, 0.17], deck(a, 1.24, 1.79))
      rib.rotation.set(-0.115, a, 0, 'YXZ')
      strut(g, m.steel, deck(a, 1.23, 2.25), deck(a, 2.04, 3.1), 0.058)
    }
  }

  // Service hatch with louvres, hinges and two cable conduits.
  roundedBox(g, m.dark, [0.88, 1.79, 0.22], [0, 1.46, 1.25], 0.044)
  roundedBox(g, m.frame, [0.8, 1.69, 0.09], [0, 1.46, 1.385], 0.035)
  for (let i = 0; i < 6; i++) box(g, m.dark, [0.46, 0.028, 0.04], [0, 1.8 + i * 0.065, 1.435])
  for (const y of [0.94, 1.92]) cylinder(g, m.steel, [0.042, 0.042], 0.2, [-0.39, y, 1.43], 'y', 8)
  box(g, m.seal, [0.055, 0.25, 0.07], [0.28, 1.4, 1.46])
  box(g, m.orange, [0.23, 0.08, 0.01], [-0.16, 1.51, 1.435])
  for (const x of [0.06, 0.2]) {
    wire(g, m.dark, [[x, 2.33, 1.29], [x, 2.52, 1.29], [x + 0.36, 2.69, 1.27], [x + 0.36, 3.1, 1.27]], 0.032)
  }

  cylinder(g, m.steel, [2.13, 2.13], 0.16, [0, 3.12, 0], 'y', 64)
  cylinder(g, m.frame, [2.16, 2.16], 0.075, [0, 3.22, 0], 'y', 64)
  cylinder(g, m.white, [1.1, 1.23], 0.47, [0, 3.49, 0], 'y', 48)
  cylinder(g, m.dark, [1.28, 1.28], 0.18, [0, 3.8, 0], 'y', 48)
  cylinder(g, m.steel, [1.31, 1.31], 0.06, [0, 3.93, 0], 'y', 48)

  const access = -0.84
  for (let i = 0; i < 16; i++) {
    const a = access + (i + 0.5) * tau / 16
    strut(g, m.frame, deck(a, 2.09, 3.25), deck(a, 2.09, 4.29), 0.034)
    if (i === 15) continue
    for (const y of [3.75, 4.27]) {
      strut(g, y > 4 ? m.orange : m.steel, deck(a, 2.09, y), deck(a + tau / 16, 2.09, y), 0.031)
    }
  }
  const ladder = new Group()
  ladder.rotation.y = access
  g.add(ladder)
  const rail = 2.24
  for (const s of [-1, 1]) {
    box(ladder, m.steel, [0.068, 4.04, 0.075], [s * 0.32, 2.26, rail])
    strut(ladder, m.orange, [s * 0.32, 4.27, rail], [s * 0.41, 4.27, 2.05], 0.034)
    strut(ladder, m.frame, [s * 0.32, 3.14, rail], [s * 0.32, 3.14, 2.03], 0.052)
    box(ladder, m.dark, [0.17, 0.07, 0.21], [s * 0.32, 0.27, rail])
  }
  for (let i = 1; i <= 10; i++) cylinder(ladder, m.frame, [0.032, 0.032], 0.64, [0, 0.24 + 0.3 * i, rail], 'x', 8)
  return batchMeshes(g)
}

function yoke(m: Finishes) {
  const g = new Group()
  cylinder(g, m.seal, [1.2, 1.2], 0.18, [0, 4, 0], 'y', 48)
  cylinder(g, m.frame, [1.35, 1.35], 0.21, [0, 4.16, 0], 'y', 48)
  roundedBox(g, m.white, [3.28, 0.59, 1.7], [0, 4.5, 0], 0.13)
  for (let i = 0; i < 24; i++) {
    cylinder(g, m.dark, [0.049, 0.049], 0.065, deck(i * tau / 24, 1.26, 4.29), 'y', 6)
  }
  for (const s of [-1, 1]) {
    const x = s * 1.29
    roundedBox(g, m.frame, [0.68, 3.86, 1.26], [x, 6.43, 0], 0.09)
    for (const side of [-1, 1]) {
      const flange = box(g, m.white, [0.78, 3.58, 0.17], [x, 6.51, side * 0.65])
      flange.rotation.x = -side * 0.07
    }
    // Outer drive housing and its cooling fins.
    roundedBox(g, m.dark, [0.38, 1.32, 0.97], [s * 1.78, 6.47, -0.08], 0.07)
    cylinder(g, m.steel, [0.34, 0.34], 0.91, [s * 1.9, 6.47, 0], 'y', 20)
    for (let j = 0; j < 6; j++) {
      cylinder(g, m.frame, [0.37, 0.37], 0.038, [s * 1.9, 6.19 + j * 0.105, 0], 'y', 20)
    }
    wire(g, m.seal, [[s * 1.9, 6.07, 0], [s * 1.9, 5.71, -0.14], [s * 1.79, 5.47, -0.44], [s * 1.58, 4.63, -0.47]], 0.055)
    cylinder(g, m.dark, [0.53, 0.53], 0.42, [s * 1.02, pivot, 0], 'x')
    cylinder(g, m.white, [0.8, 0.8], 0.81, [s * 1.41, pivot, 0], 'x', 40)
    cylinder(g, m.steel, [0.68, 0.68], 0.125, [s * 1.87, pivot, 0], 'x', 40)
    cylinder(g, m.dark, [0.52, 0.52], 0.2, [s * 1.98, pivot, 0], 'x')
    cylinder(g, m.orange, [0.43, 0.43], 0.04, [s * 2.09, pivot, 0], 'x')
    cylinder(g, m.frame, [0.38, 0.38], 0.13, [s * 2.14, pivot, 0], 'x')
    for (let i = 0; i < 12; i++) {
      const a = i * tau / 12
      cylinder(g, m.dark, [0.04, 0.04], 0.07, [s * 1.95, pivot + 0.6 * Math.sin(a), 0.6 * Math.cos(a)], 'x', 6)
    }
  }
  return batchMeshes(g)
}

// Each wedge has its own UV island. Mipmaps keep the fine recessed seams and
// corner fasteners visible without a second, nearly coincident surface.
function panelFinish() {
  const size = 128
  const pixels = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = Math.min(x, size - x - 1)
      const v = Math.min(y, size - y - 1)
      const edge = Math.min(u, v)
      let light = [44, 178, 221, 246][edge] ?? 253
      if ((u - 5) ** 2 + (v - 5) ** 2 <= 2) light = 113
      pixels.set([light, light, Math.min(255, light + 4), 255], (x + y * size) * 4)
    }
  }
  const map = new DataTexture(pixels, size, size)
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  const material = new MeshStandardMaterial({
    map, color: 0xf1f4f6, vertexColors: true, roughness: 0.51, metalness: 0.085, side: DoubleSide,
  })
  material.addEventListener('dispose', () => map.dispose())
  return material
}

function reflector() {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const uv: number[] = []
  const indices: number[] = []
  const rings = [0.61, 1.7, 2.85, 4.07, 5.29, radius]
  // Every ring meets at the same 144 azimuth samples. Normals come from the
  // slope of the parabola so the reflected light stays smooth across joints.
  for (const [row, count] of [12, 24, 24, 48, 48].entries()) {
    const steps = 144 / count
    for (let panel = 0; panel < count; panel++) {
      const tone = 0.953 + 0.044 * Math.sin(17 * panel + 5.7 * row)
      for (let j = 0; j <= 4; j++) {
        const r = rings[row] + (rings[row + 1] - rings[row]) * j / 4
        const slope = r / (2 * focus)
        const nz = 1 / Math.hypot(slope, 1)
        for (let i = 0; i <= steps; i++) {
          const a = (panel + i / steps) * tau / count
          const k = positions.length / 3
          positions.push(...dish(a, r, depth(r)))
          normals.push(...dish(a, -slope * nz, nz))
          colors.push(tone, tone, tone)
          uv.push(i / steps, j / 4)
          if (i && j) indices.push(k - steps - 2, k - 1, k, k - steps - 2, k, k - steps - 1)
        }
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  const mesh = new Mesh(geometry, panelFinish())
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function backing(g: Group, m: Finishes) {
  // The balance weights sweep between the arms of the fork.
  roundedBox(g, m.dark, [1.57, 1.42, 2.68], [0, 0, -0.22], 0.14)
  cylinder(g, m.steel, [0.46, 0.46], 2.14, [0, 0, 0], 'x')
  for (let i = 0; i < 4; i++) {
    roundedBox(g, m.frame, [1.72, 1.68, 0.235], [0, 0, -1.57 - i * 0.243], 0.05)
  }
  cylinder(g, m.steel, [1.42, 1.13], 0.36, [0, 0, 1.11], 'z', 40)
  cylinder(g, m.white, [1.57, 1.34], 0.68, [0, 0, 1.6], 'z', 40)
  cylinder(g, m.frame, [0.68, 0.68], 0.16, [0, 0, 1.95], 'z', 48)
  cylinder(g, m.dark, [0.54, 0.54], 0.045, [0, 0, 2.04], 'z', 48)
  cylinder(g, m.white, [0.43, 0.48], 0.09, [0, 0, 2.09], 'z', 48)

  const rim = depth(radius)
  const skirt = new Mesh(new CylinderGeometry(radius, radius, 0.16, 144, 1, true), m.white)
  skirt.rotation.x = Math.PI / 2
  skirt.position.z = rim - 0.08
  g.add(skirt)
  for (const z of [rim, rim - 0.16]) {
    const lip = new Mesh(new TorusGeometry(radius, 0.039, 6, 144), z === rim ? m.white : m.frame)
    lip.position.z = z
    g.add(lip)
  }

  // The truss tapers before the 4.23 m ring to clear the access ladder at zero elevation.
  const stations = [[1.24, 1.07], [2.67, 1.48], [4.23, 2.58], [5.66, 3.23], [radius, rim - 0.16]]
  for (let i = 0; i < 16; i++) {
    const a = i * tau / 16
    const next = (i + 1) * tau / 16
    for (let k = 1; k < stations.length; k++) {
      const [r, z] = stations[k]
      const [prevR, prevZ] = stations[k - 1]
      const back = dish(a, r, z)
      const front = dish(a, r, depth(r) - 0.042)
      const inner = dish(a, prevR, prevZ)
      strut(g, m.white, inner, back, 0.061)
      strut(g, m.frame, dish(a, prevR, depth(prevR) - 0.042), front, 0.047)
      strut(g, m.frame, back, front, 0.037)
      strut(g, m.white, inner, front, 0.041)
      if (k < stations.length - 1) {
        strut(g, m.steel, back, dish(next, r, z), 0.034)
        strut(g, m.frame, back, dish(next, prevR, prevZ), 0.029)
      }
    }
    cylinder(g, m.steel, [0.036, 0.036], 0.034, dish(a, 0.612, 2.042), 'z', 6)
  }
}

function receiver(g: Group, m: Finishes) {
  const f = vertex + focus
  // The horn opens back towards the aperture, with its mouth near the focus.
  turn(g, m.steel, [[0.35, 0], [0.38, 0.045], [0.19, 0.37], [0.19, 0.49]], [0, 0, f], 'z')
  cylinder(g, m.seal, [0.35, 0.35], 0.05, [0, 0, f], 'z')
  cylinder(g, m.frame, [0.405, 0.405], 0.055, [0, 0, f + 0.05], 'z')
  cylinder(g, m.dark, [0.44, 0.44], 0.19, [0, 0, f + 0.47], 'z')
  cylinder(g, m.white, [0.32, 0.4], 0.58, [0, 0, f + 0.84], 'z')
  cylinder(g, m.orange, [0.379, 0.389], 0.08, [0, 0, f + 0.69], 'z')
  cylinder(g, m.steel, [0.29, 0.29], 0.042, [0, 0, f + 1.14], 'z')
  cylinder(g, m.white, [0.23, 0.25], 0.046, [0, 0, f + 1.18], 'z')
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * tau / 4
    const base = dish(a, 5.45, depth(5.45) + 0.075)
    const tip = dish(a, 0.34, f + 0.48)
    const at = (t: number): Point => dish(a, 5.45 - 5.11 * t, base[2] + t * (tip[2] - base[2]))
    cylinder(g, m.frame, [0.17, 0.24], 0.33, base, 'z', 12)
    strut(g, m.steel, base, tip, 0.079)
    strut(g, m.dark, base, at(0.062), 0.113)
    strut(g, m.orange, at(0.062), at(0.08), 0.087)
    strut(g, m.frame, at(0.93), tip, 0.115)
    if (i === 3) {
      wire(g, m.seal, [base, dish(a, 5.12, base[2] + 0.49), dish(a, 0.76, tip[2] - 0.13), tip], 0.04)
    }
  }
}

/** Metres, Y up. Azimuth in radians turns +Z towards +X. Elevation lifts above the horizon. */
export function createGroundDish() {
  const m = finishes()
  const root = pedestal(m)
  const bearing = yoke(m)
  const moving = new Group()
  backing(moving, m)
  receiver(moving, m)
  const antenna = batchMeshes(moving)
  antenna.add(reflector())
  antenna.position.y = pivot
  bearing.add(antenna)
  root.add(bearing)

  function point(azimuth: number, elevation: number) {
    bearing.rotation.y = azimuth
    antenna.rotation.x = -elevation
  }
  return { root, point }
}
