import { Group, LatheGeometry, Mesh, PlaneGeometry, SphereGeometry, Vector2 } from 'three'
import { batchMeshes, box, cylinder, strut, wire } from './geometry.ts'
import type { SatelliteMaterials } from './materials.ts'

export function hull(m: SatelliteMaterials) {
  const frame = new Group()
  const skin = new Group()
  for (const x of [-0.88, 0.88]) {
    for (const z of [-0.7, 0.71]) {
      box(frame, m.titanium, [0.09, 1.56, 0.09], [x, 0, z])
      for (const y of [-0.68, 0.66]) box(frame, m.metal, [0.17, 0.13, 0.16], [x, y, z])
    }
    for (const y of [-0.71, 0.71]) box(frame, m.metal, [0.09, 0.11, 1.44], [x, y, 0])
  }
  for (const y of [-0.72, 0.72]) {
    for (const z of [-0.71, 0.72]) box(frame, m.metal, [1.84, 0.09, 0.1], [0, y, z])
  }
  box(frame, m.shade, [1.7, 0.04, 1.37], [0, -0.56, 0])
  box(frame, m.carbon, [1.71, 0.035, 1.35], [0, 0.02, -0.05])
  box(skin, m.foil, [1.71, 1.39, 0.04], [0, 0, -0.713])
  box(skin, m.foil, [0.03, 1.33, 1.38], [-0.921, 0, 0])
  box(skin, m.foil, [1.73, 0.045, 1.36], [0, 0.751, 0])
  box(skin, m.shade, [1.72, 0.06, 1.35], [0, -0.737, 0])
  box(skin, m.foil, [0.55, 1.29, 0.045], [-0.55, 0.001, 0.728])
  box(skin, m.foil, [0.35, 1.31, 0.045], [0.695, -0.01, 0.727])
  box(skin, m.carbon, [0.84, 0.17, 0.06], [0.11, -0.62, 0.747])
  box(skin, m.foil, [0.86, 0.2, 0.044], [0.105, 0.59, 0.734])
  box(skin, m.shade, [0.038, 1.27, 1.32], [0.91, 0, -0.01])
  for (const x of [-0.79, 0.77]) {
    for (const y of [-0.62, -0.31, 0, 0.31, 0.62]) cylinder(skin, m.titanium, [0.03, 0.03], 0.029, [x, y, 0.764], 'z', 8)
  }
  for (const x of [-0.66, 0.68]) {
    box(skin, m.carbon, [0.38, 0.042, 0.41], [x, 0.79, -0.1])
    box(skin, m.titanium, [0.21, 0.056, 0.07], [x, 0.824, -0.22])
  }
  for (const offset of [-0.036, 0.026]) wire(skin, m.copper, [[-0.77, -0.62, 0.774], [-0.67, -0.48, 0.79], [-0.54, -0.47 + offset, 0.793], [-0.38, -0.56 + offset, 0.795]], 0.013)
  return { frame: batchMeshes(frame), skin: batchMeshes(skin) }
}

export function wings(m: SatelliteMaterials) {
  const group = new Group()
  for (const sign of [-1, 1]) {
    const wing = new Group()
    for (const index of [0, 1]) {
      const center = sign * (1.85 + index * 1.43)
      box(wing, m.shade, [1.37, 1.16, 0.045], [center, 0, 0])
      const face = new Mesh(new PlaneGeometry(1.33, 1.1), m.solar)
      face.position.set(center, 0, 0.025)
      wing.add(face)
      for (const y of [-0.573, 0.573]) box(wing, m.titanium, [1.41, 0.036, 0.062], [center, y, 0])
      for (const x of [-0.682, 0.682]) box(wing, m.metal, [0.036, 1.18, 0.062], [center + x, 0, 0])
      for (const y of [-0.36, 0.36]) cylinder(wing, m.brass, [0.053, 0.053], 0.15, [center + sign * 0.707, y, 0], 'x', 10)
      for (const y of [-0.48, 0.48]) box(wing, m.carbon, [1.29, 0.035, 0.07], [center, y, -0.05])
      box(wing, m.metal, [0.91, 0.047, 0.068], [center, 0, -0.05]).rotation.z = sign * 0.5
    }
    cylinder(wing, m.metal, [0.12, 0.12], 0.32, [sign * 1.04, 0, 0], 'x')
    box(wing, m.carbon, [0.28, 0.27, 0.11], [sign * 1.145, 0, 0])
    strut(wing, m.copper, [sign * 1.15, -0.15, -0.025], [sign * 1.67, -0.43, -0.025], 0.019)
    wing.rotation.y = sign * 0.13
    wing.rotation.z = sign * 0.062
    group.add(wing)
  }
  return batchMeshes(group)
}

export function optic(m: SatelliteMaterials) {
  const group = new Group()
  box(group, m.metal, [1.28, 1.27, 0.1], [0, 0, 0])
  for (const x of [-0.55, 0.55]) for (const y of [-0.54, 0.54]) cylinder(group, m.titanium, [0.046, 0.046], 0.11, [x, y, 0.045], 'z', 10)
  cylinder(group, m.carbon, [0.52, 0.59], 0.75, [0, 0, 0.45], 'z', 56, true)
  cylinder(group, m.carbon, [0.477, 0.51], 0.74, [0, 0, 0.44], 'z', 56, true).material = m.shade
  cylinder(group, m.shade, [0.575, 0.575], 0.1, [0, 0, 0.14], 'z', 56)
  cylinder(group, m.glass, [0.403, 0.403], 0.071, [0, 0, 0.34], 'z', 56)
  const lens = new Mesh(new SphereGeometry(0.456, 48, 16, 0, Math.PI * 2, 0, 1.16), m.glassEdge)
  lens.scale.y = 0.24
  lens.rotation.x = Math.PI / 2
  lens.position.z = 0.327
  group.add(lens)
  for (const z of [0.2, 0.39, 0.62, 0.802]) {
    const radius = 0.59 - (z - 0.075) * 0.093 + 0.014
    const profile = [new Vector2(radius - 0.055, 0), new Vector2(radius, 0), new Vector2(radius + 0.008, 0.015), new Vector2(radius, 0.038), new Vector2(radius - 0.058, 0.038), new Vector2(radius - 0.055, 0)]
    const band = new Mesh(new LatheGeometry(profile, 56), z === 0.802 ? m.titanium : m.shade)
    band.rotation.x = Math.PI / 2
    band.position.z = z
    group.add(band)
  }
  for (const a of [0.43, 1.87, 3.32, 4.85]) {
    const x = Math.cos(a) * 0.53
    const y = Math.sin(a) * 0.53
    const rib = box(group, m.metal, [0.063, 0.065, 0.55], [x, y, 0.32])
    rib.rotation.z = a
  }
  return batchMeshes(group)
}

export function antenna(m: SatelliteMaterials) {
  const group = new Group()
  const dish = new Group()
  box(group, m.metal, [0.48, 0.075, 0.38], [0, -0.07, 0])
  cylinder(group, m.brass, [0.12, 0.16], 0.25, [0, 0.1, 0])
  strut(group, m.titanium, [0, 0.1, 0], [-0.075, 0.55, 0.06], 0.075)
  dish.position.set(-0.075, 0.54, 0.06)
  dish.rotation.set(0.64, 0, -0.38)
  const points = [new Vector2(0, 0.01), new Vector2(0.1, 0.02), new Vector2(0.2, 0.052), new Vector2(0.31, 0.099), new Vector2(0.46, 0.187), new Vector2(0.48, 0.187), new Vector2(0.47, 0.154), new Vector2(0.31, 0.076), new Vector2(0.18, 0.015), new Vector2(0, -0.015)]
  dish.add(new Mesh(new LatheGeometry(points, 52), m.ceramic))
  const rim = [new Vector2(0.46, 0.181), new Vector2(0.49, 0.181), new Vector2(0.49, 0.202), new Vector2(0.47, 0.207), new Vector2(0.46, 0.181)]
  dish.add(new Mesh(new LatheGeometry(rim, 52), m.titanium))
  for (const angle of [0, 2.09, 4.19]) {
    strut(dish, m.brass, [Math.cos(angle) * 0.405, 0.156, Math.sin(angle) * 0.405], [0, 0.42, 0], 0.013)
  }
  cylinder(dish, m.brass, [0.06, 0.072], 0.135, [0, 0.382, 0])
  cylinder(dish, m.carbon, [0.038, 0.044], 0.04, [0, 0.467, 0])
  group.add(dish)
  wire(group, m.copper, [[0.08, -0.037, 0.13], [0.19, 0.14, 0.15], [0.031, 0.34, 0.065], [-0.055, 0.5, 0.12]])
  return batchMeshes(group)
}

export function secondaryParts(m: SatelliteMaterials) {
  const attitude = new Group()
  const clock = new Group()
  const thermal = new Group()
  box(attitude, m.metal, [0.44, 0.34, 0.34], [0, 0.09, 0])
  cylinder(attitude, m.carbon, [0.18, 0.196], 0.29, [0.04, 0.24, 0], 'y')
  cylinder(attitude, m.glass, [0.126, 0.126], 0.021, [0.04, 0.394, 0])
  for (const x of [-0.15, 0.15]) cylinder(attitude, m.titanium, [0.14, 0.14], 0.12, [x, -0.47, -0.09], 'z', 18)
  box(clock, m.brass, [0.4, 0.1, 0.41], [0, 0.016, 0])
  box(clock, m.ceramic, [0.31, 0.08, 0.29], [0, 0.105, 0])
  strut(clock, m.titanium, [0, 0.12, 0], [0.05, 0.55, -0.16], 0.016)
  box(clock, m.metal, [0.31, 0.14, 0.34], [0, -0.29, 0.14])
  box(thermal, m.metal, [0.087, 1.18, 1.25], [0.033, 0, 0])
  for (let i = 0; i < 13; i++) box(thermal, i % 4 === 0 ? m.titanium : m.ceramic, [0.08, 1.07, 0.072], [0.099, 0, -0.55 + i * 0.091])
  for (const y of [-0.59, 0.59]) box(thermal, m.titanium, [0.139, 0.069, 1.29], [0.06, y, 0])
  box(thermal, m.copper, [0.13, 0.13, 0.25], [-0.19, 0, 0.27])
  return { attitude: batchMeshes(attitude), clock: batchMeshes(clock), thermal: batchMeshes(thermal) }
}
