import { Group, Mesh, PlaneGeometry, SphereGeometry } from 'three'
import { batchMeshes, box, cylinder, fastener, roundedBox, strut, turn, wire } from './geometry.ts'
import type { SatelliteMaterials } from './materials.ts'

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
  roundedBox(skin, m.foil, [1.77, 1.39, 0.056], [0, 0, -0.719], 0.022)
  roundedBox(skin, m.foil, [0.052, 1.37, 1.43], [-0.916, 0, 0], 0.019)
  roundedBox(skin, m.foil, [1.78, 0.065, 1.42], [0, 0.745, 0], 0.024)
  roundedBox(skin, m.foil, [1.76, 0.058, 1.39], [0, -0.74, 0], 0.021)
  roundedBox(skin, m.foil, [1.78, 1.38, 0.064], [0, 0, 0.725], 0.023)
  roundedBox(skin, m.foil, [0.056, 1.36, 1.39], [0.918, 0, -0.01], 0.021)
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
  for (const sign of [-1, 1]) {
    const wing = new Group()
    for (const index of [0, 1]) {
      const center = sign * (1.85 + index * 1.43)
      roundedBox(wing, m.carbon, [1.386, 1.172, 0.049], [center, 0, 0], 0.015)
      const face = new Mesh(new PlaneGeometry(1.327, 1.11), m.solar)
      face.position.set(center, 0, 0.0258)
      wing.add(face)
      for (const y of [-0.571, 0.571]) roundedBox(wing, m.metal, [1.39, 0.026, 0.057], [center, y, 0], 0.006)
      for (const x of [-0.682, 0.682]) {
        roundedBox(wing, m.titanium, [0.027, 1.16, 0.055], [center + x, 0, 0], 0.007)
        for (const y of [-0.527, 0.527]) fastener(wing, m, [center + x, y, 0.031], 'z', 0.01)
      }
      for (const y of [-0.365, 0.365]) {
        cylinder(wing, m.shade, [0.038, 0.038], 0.103, [center + sign * 0.713, y, -0.012], 'x', 14)
        cylinder(wing, m.titanium, [0.035, 0.035], 0.12, [center + sign * 0.713, y, -0.012], 'x', 14)
        roundedBox(wing, m.metal, [0.14, 0.069, 0.03], [center + sign * 0.61, y, -0.034], 0.008)
      }
      for (const y of [-0.45, 0.45]) box(wing, m.shade, [1.28, 0.029, 0.046], [center, y, -0.039])
      box(wing, m.metal, [1.45, 0.032, 0.034], [center, 0, -0.042]).rotation.z = sign * 0.55
      wire(wing, m.cable, [[center - 0.57, -0.36, -0.034], [center - 0.42, -0.385, -0.059], [center + 0.39, -0.381, -0.06], [center + 0.57, -0.345, -0.037]], 0.009)
    }
    cylinder(wing, m.metal, [0.137, 0.137], 0.23, [sign * 1.016, 0, 0], 'x')
    for (const x of [0.94, 1.134]) cylinder(wing, m.titanium, [0.154, 0.154], 0.044, [sign * x, 0, 0], 'x', 24)
    cylinder(wing, m.carbon, [0.087, 0.087], 0.2, [sign * 1.21, 0, 0], 'x')
    roundedBox(wing, m.metal, [0.27, 0.21, 0.12], [sign * 1.29, 0, 0], 0.025)
    strut(wing, m.titanium, [sign * 1.24, -0.074, -0.053], [sign * 1.61, -0.39, -0.052], 0.019)
    strut(wing, m.metal, [sign * 1.24, 0.074, -0.053], [sign * 1.61, 0.39, -0.052], 0.019)
    wire(wing, m.cable, [[sign * 0.94, -0.12, 0.04], [sign * 1.06, -0.187, -0.053], [sign * 1.26, -0.13, -0.106], [sign * 1.34, -0.055, -0.058]], 0.012)
    wing.rotation.y = sign * 0.13
    wing.rotation.z = sign * 0.062
    group.add(wing)
  }
  return batchMeshes(group)
}

export function optic(m: SatelliteMaterials) {
  const group = new Group()
  roundedBox(group, m.shade, [1.12, 1.08, 0.11], [0, 0, 0], 0.06)
  roundedBox(group, m.metal, [1.043, 1.01, 0.048], [0, 0, 0.058], 0.02)
  for (const x of [-0.466, 0.466]) {
    for (const y of [-0.447, 0.447]) fastener(group, m, [x, y, 0.09], 'z', 0.029)
  }
  turn(group, m.carbon, [
    [0.42, 0.103], [0.49, 0.103], [0.5, 0.132], [0.478, 0.25], [0.476, 0.59], [0.511, 0.735],
    [0.514, 0.782], [0.496, 0.795], [0.465, 0.791], [0.445, 0.606], [0.424, 0.219], [0.42, 0.103],
  ], [0, 0, 0], 'z')
  for (const [radius, z] of [[0.452, 0.35], [0.458, 0.51], [0.478, 0.67]]) {
    turn(group, m.black, [[radius - 0.059, 0], [radius, 0], [radius, 0.024], [radius - 0.059, 0.016], [radius - 0.059, 0]], [0, 0, z], 'z')
  }
  turn(group, m.shade, [[0.461, 0], [0.508, 0], [0.521, 0.016], [0.52, 0.04], [0.481, 0.044], [0.461, 0.033], [0.461, 0]], [0, 0, 0.745], 'z')
  cylinder(group, m.black, [0.416, 0.416], 0.046, [0, 0, 0.24], 'z', 48)
  const lens = new Mesh(new SphereGeometry(0.401, 48, 16, 0, Math.PI * 2, 0, 1.19), m.glass)
  lens.scale.y = 0.17
  lens.rotation.x = Math.PI / 2
  lens.position.z = 0.236
  group.add(lens)
  for (const angle of [0.4, 1.97, 3.54, 5.11]) {
    const at = (radius: number, z: number): [number, number, number] => [Math.cos(angle) * radius, Math.sin(angle) * radius, z]
    roundedBox(group, m.shade, [0.063, 0.093, 0.11], at(0.486, 0.23), 0.015).rotation.z = angle
    fastener(group, m, at(0.481, 0.299), 'z', 0.013)
  }
  roundedBox(group, m.metal, [0.26, 0.13, 0.17], [-0.38, -0.4, 0.148], 0.023)
  wire(group, m.cable, [[-0.32, -0.422, 0.22], [-0.44, -0.464, 0.232], [-0.52, -0.44, 0.19], [-0.54, -0.397, 0.066]], 0.012)
  return batchMeshes(group)
}

export function antenna(m: SatelliteMaterials) {
  const group = new Group()
  const dish = new Group()
  roundedBox(group, m.metal, [0.47, 0.061, 0.385], [0, -0.062, 0], 0.018)
  for (const x of [-0.18, 0.18]) for (const z of [-0.14, 0.14]) fastener(group, m, [x, -0.023, z], 'y', 0.019)
  cylinder(group, m.shade, [0.128, 0.151], 0.175, [0, 0.058, 0])
  cylinder(group, m.titanium, [0.153, 0.153], 0.038, [0, 0.142, 0], 'y', 24)
  roundedBox(group, m.metal, [0.24, 0.177, 0.18], [-0.038, 0.214, 0.01], 0.035)
  cylinder(group, m.shade, [0.068, 0.068], 0.262, [-0.038, 0.214, 0.025], 'x', 24)
  for (const x of [-0.175, 0.102]) cylinder(group, m.titanium, [0.056, 0.056], 0.02, [x, 0.214, 0.025], 'x', 20)
  for (const x of [-0.114, 0.046]) strut(group, m.metal, [x, 0.245, 0.008], [-0.075, 0.526, 0.06], 0.039)
  dish.position.set(-0.075, 0.54, 0.06)
  dish.rotation.set(0.64, 0, -0.38)
  const reflector: [number, number][] = Array.from({ length: 14 }, (_, i) => {
    const radius = i * 0.036
    return [radius, 0.76 * radius ** 2]
  })
  turn(dish, m.carbon, reflector.map(([radius, lift]) => [radius, lift - 0.019]), [0, 0, 0], 'y')
  turn(dish, m.ceramic, reflector.toReversed(), [0, 0, 0], 'y')
  turn(dish, m.titanium, [[0.456, 0.14], [0.471, 0.145], [0.475, 0.164], [0.469, 0.176], [0.461, 0.169], [0.456, 0.14]], [0, 0, 0], 'y')
  for (const angle of [0.3, 2.394, 4.489]) {
    const x = Math.cos(angle) * 0.415
    const z = Math.sin(angle) * 0.415
    cylinder(dish, m.metal, [0.024, 0.03], 0.025, [x, 0.143, z], 'y', 12)
    strut(dish, m.titanium, [x, 0.148, z], [0, 0.32, 0], 0.011)
  }
  turn(dish, m.brass, [[0, 0.286], [0.065, 0.286], [0.067, 0.308], [0.043, 0.36], [0.042, 0.4], [0.032, 0.405], [0, 0.405]], [0, 0, 0], 'y')
  cylinder(dish, m.black, [0.031, 0.036], 0.016, [0, 0.41, 0], 'y', 24)
  group.add(dish)
  wire(group, m.cable, [[0.097, -0.035, 0.14], [0.189, 0.119, 0.15], [0.162, 0.269, 0.127], [0.034, 0.389, 0.091], [-0.064, 0.521, 0.077]], 0.014)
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
