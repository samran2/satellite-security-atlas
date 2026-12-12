import { Group, Mesh, PlaneGeometry, Vector3 } from 'three'
import type { Point } from '../domain/mission.ts'
import { batchMeshes, box, cylinder, fastener, roundedBox, strut, turn, wire } from './geometry.ts'
import type { SatelliteMaterials } from './materials.ts'

function thermalBlanket(group: Group, material: SatelliteMaterials['foil'], size: Point, center: Point, radius: number, outward: Point) {
  roundedBox(group, material, size, center, radius)
  const normal = new Vector3(...outward)
  const width = size[normal.x ? 2 : 0] - 2 * radius
  const height = size[normal.y ? 2 : 1] - 2 * radius
  const depth = Math.abs(normal.x) * size[0] + Math.abs(normal.y) * size[1] + Math.abs(normal.z) * size[2]
  const geometry = new PlaneGeometry(width, height, 14, 11)
  const positions = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  const phase = center[0] * 5 + center[1] * 7 + center[2] * 9

  // Concentrate the existing grid at the turned-over edges. The blanket pulls
  // flat at the perimeter and forms shallow diagonal creases inside the hem.
  for (let i = 0; i < positions.count; i++) {
    const u = (1 - Math.cos(Math.PI * uv.getX(i))) * 0.5
    const v = (1 - Math.cos(Math.PI * uv.getY(i))) * 0.5
    const edgeDistance = Math.min(u, v, 1 - u, 1 - v)
    const hem = Math.sin(Math.PI * Math.min(edgeDistance / 0.075, 1)) ** 2
    const fade = Math.sin(Math.PI * u) * Math.sin(Math.PI * v)
    const primary = Math.sin(Math.PI * (2.4 * u + 0.85 * v) + 0.33 * Math.sin(7 * v) + phase)
    const secondary = Math.sin(Math.PI * (1.1 * u - 2.5 * v) - phase)
    const folds = 0.003 + 0.024 * (1 - Math.abs(primary)) ** 2 + 0.012 * (1 - Math.abs(secondary)) ** 3
    positions.setXYZ(i, (u - 0.5) * width, (v - 0.5) * height, 0.001 + 0.006 * hem + fade * folds)
    uv.setXY(i, u, v)
  }
  geometry.computeVertexNormals()
  const mesh = new Mesh(geometry, material)
  mesh.position.set(...center).addScaledVector(normal, depth / 2)
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), normal)
  group.add(mesh)
}

export function hull(m: SatelliteMaterials) {
  const frame = new Group()
  const skin = new Group()
  for (const x of [-0.88, 0.88]) {
    for (const z of [-0.7, 0.71]) {
      roundedBox(frame, m.titanium, [0.09, 1.56, 0.09], [x, 0, z], 0.01)
      for (const y of [-0.68, 0.66]) roundedBox(frame, m.metal, [0.17, 0.13, 0.16], [x, y, z], 0.018)
    }
    for (const y of [-0.71, 0.71]) box(frame, m.metal, [0.09, 0.11, 1.44], [x, y, 0])
  }
  for (const y of [-0.72, 0.72]) {
    for (const z of [-0.71, 0.72]) box(frame, m.metal, [1.84, 0.09, 0.1], [0, y, z])
  }
  box(frame, m.shade, [1.7, 0.04, 1.37], [0, -0.56, 0])
  box(frame, m.carbon, [1.71, 0.035, 1.35], [0, 0.02, -0.05])
  thermalBlanket(skin, m.foil, [1.77, 1.39, 0.056], [0, 0, -0.719], 0.022, [0, 0, -1])
  thermalBlanket(skin, m.foil, [0.052, 1.37, 1.43], [-0.916, 0, 0], 0.019, [-1, 0, 0])
  thermalBlanket(skin, m.foil, [1.78, 0.065, 1.42], [0, 0.745, 0], 0.024, [0, 1, 0])
  thermalBlanket(skin, m.foil, [1.76, 0.058, 1.39], [0, -0.74, 0], 0.021, [0, -1, 0])
  thermalBlanket(skin, m.foil, [1.78, 1.38, 0.064], [0, 0, 0.725], 0.023, [0, 0, 1])
  thermalBlanket(skin, m.foil, [0.056, 1.36, 1.39], [0.918, 0, -0.01], 0.021, [1, 0, 0])
  roundedBox(skin, m.shade, [0.092, 1.28, 0.036], [-0.466, 0, 0.769], 0.008)
  roundedBox(skin, m.metal, [0.55, 0.211, 0.048], [0.421, 0.343, 0.778], 0.014)
  roundedBox(skin, m.carbon, [0.395, 0.127, 0.022], [0.421, 0.343, 0.805], 0.009)
  for (const x of [0.183, 0.657]) {
    for (const y of [0.275, 0.41]) fastener(skin, m, [x, y, 0.806], 'z', 0.013)
  }
  for (const y of [-0.48, -0.13, 0.22, 0.55]) fastener(skin, m, [-0.466, y, 0.791], 'z', 0.013)
  for (const x of [-0.824, 0.824]) {
    roundedBox(skin, m.tape, [0.047, 1.28, 0.021], [x, 0, 0.759], 0.007)
    for (const y of [-0.6, -0.33, -0.06, 0.21, 0.48]) fastener(skin, m, [x, y, 0.777], 'z', 0.017)
  }
  for (const z of [-0.58, 0.55]) {
    roundedBox(skin, m.tape, [1.68, 0.019, 0.053], [0, 0.78, z], 0.007)
    for (const x of [-0.77, -0.32, 0.14, 0.59, 0.8]) {
      box(skin, m.brass, [0.045, 0.014, 0.069], [x, 0.789, z])
      fastener(skin, m, [x, 0.804, z], 'y', 0.013)
    }
  }
  roundedBox(skin, m.carbon, [0.34, 0.043, 0.3], [0.51, 0.797, -0.27], 0.016)
  roundedBox(skin, m.metal, [0.24, 0.062, 0.19], [0.51, 0.832, -0.27], 0.019)
  for (const offset of [0, 0.029]) {
    wire(skin, m.cable, [[-0.51, -0.48, 0.773 + offset], [-0.63, -0.51, 0.781 + offset], [-0.69, -0.62, 0.798 + offset], [-0.82, -0.64, 0.786 + offset], [-0.943, -0.62, 0.735 + offset], [-0.946, -0.48, 0.62 + offset]], 0.011)
  }
  for (const x of [-0.54, -0.77]) box(skin, m.metal, [0.03, 0.049, 0.036], [x, -0.59, 0.768])
  return { frame: batchMeshes(frame), skin: batchMeshes(skin) }
}

export function wings(m: SatelliteMaterials) {
  const group = new Group()
  const sectionWidth = 1.23
  const edgeX = sectionWidth / 2 - 0.01
  // Narrow bridges leave the gaps between photovoltaic sections visible.
  for (let section = -2; section <= 2; section++) {
    const x = section * 1.37
    roundedBox(group, m.carbon, [sectionWidth, 1.41, 0.045], [x, 0, 0], 0.012)
    const face = new PlaneGeometry(sectionWidth - 0.041, 1.36)
    // The showroom image shows the exposed centre strip running across four
    // wings and lengthwise on the outboard wing. Rotate both surface maps together.
    if (section === 2) {
      const uv = face.getAttribute('uv')
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), 1 - uv.getX(i))
    }
    const cells = new Mesh(face, m.solar)
    cells.position.set(x, 0, 0.024)
    group.add(cells)
    for (const y of [-0.694, 0.694]) {
      box(group, m.metal, [sectionWidth - 0.01, 0.023, 0.057], [x, y, 0])
    }
    for (const edge of [-edgeX, edgeX]) {
      box(group, m.shade, [0.022, 1.38, 0.058], [x + edge, 0, 0])
      for (const y of [-0.52, 0.52]) fastener(group, m, [x + edge, y, 0.032], 'z', 0.009)
    }
    box(group, m.shade, [sectionWidth - 0.06, 0.031, 0.031], [x, 0, -0.032])
    if (section < 2) {
      for (const y of [-0.48, 0.48]) {
        box(group, m.metal, [0.196, 0.026, 0.024], [x + 0.685, y, -0.004])
      }
      box(group, m.metal, [0.19, 0.015, 0.017], [x + 0.685, 0, -0.004])
    }
  }
  for (const x of [-0.61, 0.61]) {
    strut(group, m.metal, [x, -0.62, -0.24], [x * 1.5, 0.23, -0.047], 0.046)
    cylinder(group, m.metal, [0.094, 0.094], 0.19, [x, -0.27, -0.036], 'x', 24)
  }
  return batchMeshes(group)
}

export function radar(m: SatelliteMaterials) {
  const group = new Group()
  const array = new Group()
  array.rotation.x = -0.94
  // Keep the front faces flush and the thicker deployment detail behind them.
  for (let section = -2; section <= 2; section++) {
    const x = section * 1.43
    roundedBox(array, m.carbon, [1.422, 0.93, 0.08], [x, 0, 0], 0.009)
    const surface = new Mesh(new PlaneGeometry(1.404, 0.91), m.radar)
    surface.position.set(x, 0, 0.041)
    array.add(surface)
    for (const y of [-0.46, 0.46]) {
      box(array, m.metal, [1.405, 0.009, 0.02], [x, y, 0.034])
      for (const offset of [-0.49, 0.49]) box(array, m.shade, [0.042, 0.02, 0.008], [x + offset, y, 0.044])
    }
    for (const y of [-0.258, 0.258]) {
      box(array, m.metal, [1.39, 0.039, 0.042], [x, y, -0.05])
      if (section < 2) {
        const seam = x + 0.715
        cylinder(array, m.titanium, [0.022, 0.022], 0.158, [seam, y, -0.047], 'x', 12)
        cylinder(array, m.shade, [0.034, 0.034], 0.047, [seam, y, -0.047], 'x', 12)
        for (const direction of [-1, 1]) {
          box(array, m.metal, [0.108, 0.084, 0.034], [seam + direction * 0.081, y, -0.045])
          cylinder(array, m.metal, [0.031, 0.031], 0.043, [seam + direction * 0.048, y, -0.047], 'x', 12)
        }
      }
    }
  }
  group.add(array)
  for (const x of [-0.7, 0.7]) {
    box(group, m.metal, [0.22, 0.41, 0.045], [x, -0.04, -0.315])
    for (const y of [-0.184, 0.104]) fastener(group, m, [x, y, -0.291], 'z', 0.02)
    strut(group, m.metal, [x, 0.13, -0.291], [x * 1.65, 0.03, -0.067], 0.044)
    strut(group, m.shade, [x, -0.21, -0.291], [x * 1.65, -0.1, 0.04], 0.036)
    cylinder(group, m.titanium, [0.052, 0.052], 0.16, [x * 1.65, -0.04, -0.027], 'x', 12)
  }
  return batchMeshes(group)
}

export function antenna(m: SatelliteMaterials) {
  const group = new Group()
  roundedBox(group, m.metal, [0.275, 0.082, 0.21], [0, -0.01, 0], 0.015)
  for (const x of [-0.1, 0.1]) fastener(group, m, [x, 0.005, 0.08], 'y', 0.012)
  cylinder(group, m.titanium, [0.073, 0.058], 0.16, [0, -0.098, 0])
  strut(group, m.carbon, [0, -0.14, 0.015], [0.116, -1.06, 0.261], 0.033)
  strut(group, m.metal, [0.045, -0.42, 0.09], [0.067, -0.57, 0.13], 0.049)
  strut(group, m.metal, [0.116, -1.057, 0.261], [0.075, -1.102, 0.277], 0.012)
  strut(group, m.metal, [0.116, -1.057, 0.261], [0.222, -1.147, 0.342], 0.012)
  const plate = roundedBox(group, m.metal, [0.23, 0.018, 0.156], [0.149, -1.129, 0.311], 0.005)
  plate.rotation.set(0.16, 0, -0.3)
  wire(group, m.cable, [[-0.09, -0.028, 0.068], [-0.09, -0.145, 0.076], [-0.015, -0.229, 0.073], [0.03, -0.343, 0.078]], 0.009)
  return batchMeshes(group)
}

export function secondaryParts(m: SatelliteMaterials) {
  const attitude = new Group()
  const clock = new Group()
  const thermal = new Group()
  roundedBox(attitude, m.metal, [0.36, 0.29, 0.33], [0, 0.084, 0], 0.027)
  turn(attitude, m.carbon, [[0.105, 0], [0.152, 0], [0.154, 0.2], [0.142, 0.21], [0.117, 0.21], [0.103, 0.16], [0.105, 0]], [0.04, 0.219, 0], 'y')
  cylinder(attitude, m.glass, [0.103, 0.103], 0.015, [0.04, 0.31, 0], 'y', 32)
  for (const x of [-0.127, 0.124]) fastener(attitude, m, [x, 0.114, 0.171], 'z', 0.017)
  for (const x of [-0.15, 0.15]) cylinder(attitude, m.titanium, [0.14, 0.14], 0.12, [x, -0.47, -0.09], 'z', 18)
  roundedBox(clock, m.metal, [0.4, 0.098, 0.39], [0, 0, 0], 0.024)
  roundedBox(clock, m.ceramic, [0.294, 0.066, 0.284], [0, 0.071, 0], 0.024)
  for (const x of [-0.171, 0.171]) for (const z of [-0.145, 0.145]) fastener(clock, m, [x, 0.052, z], 'y', 0.012)
  roundedBox(clock, m.shade, [0.31, 0.14, 0.34], [0, -0.29, 0.14], 0.018)
  roundedBox(thermal, m.shade, [0.076, 1.16, 1.26], [0.032, 0.04, 0], 0.017)
  for (let row = 0; row < 6; row++) {
    for (let column = 0; column < 5; column++) {
      const material = (row * 3 + column) % 7 === 0 ? m.ceramic : m.reflector
      box(thermal, material, [0.012, 0.17, 0.222], [0.074, -0.43 + row * 0.185, -0.478 + column * 0.239])
    }
  }
  for (const y of [-0.541, 0.617]) roundedBox(thermal, m.titanium, [0.105, 0.032, 1.272], [0.054, y, 0], 0.009)
  for (const y of [-0.485, 0.566]) for (const z of [-0.602, 0.602]) fastener(thermal, m, [0.083, y, z], 'x', 0.013)
  wire(thermal, m.copper, [[0.032, -0.536, 0.47], [0.001, -0.565, 0.31], [-0.073, -0.547, 0.15], [-0.14, -0.433, 0.13]], 0.021)
  return { attitude: batchMeshes(attitude), clock: batchMeshes(clock), thermal: batchMeshes(thermal) }
}
