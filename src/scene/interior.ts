import { Group } from 'three'
import { batchMeshes, box, cylinder, wire } from './geometry.ts'
import type { SatelliteMaterials } from './materials.ts'

export function interiorParts(m: SatelliteMaterials) {
  const power = new Group()
  const receiver = new Group()
  const flight = new Group()
  const payload = new Group()

  for (const x of [-0.2, 0, 0.2]) cylinder(power, m.brass, [0.087, 0.087], 0.62, [x, 0, -0.02], 'z', 18)
  for (const z of [-0.26, 0.23]) box(power, m.carbon, [0.64, 0.22, 0.05], [0, 0, z])
  box(power, m.metal, [0.63, 0.11, 0.73], [0, -0.13, 0])
  box(power, m.ceramic, [0.51, 0.1, 0.26], [0.025, 0.148, 0.22])
  wire(power, m.copper, [[0.21, 0.17, 0.21], [0.29, 0.22, 0.36], [0.14, 0.18, 0.43]])

  box(receiver, m.metal, [0.56, 0.23, 0.53], [0, -0.035, 0])
  box(receiver, m.titanium, [0.52, 0.056, 0.49], [0, 0.109, 0])
  for (const x of [-0.21, -0.11, -0.01, 0.09, 0.19]) box(receiver, m.titanium, [0.035, 0.054, 0.43], [x, 0.156, -0.015])
  for (const x of [-0.19, 0.18]) {
    cylinder(receiver, m.brass, [0.055, 0.055], 0.087, [x, 0, 0.285], 'z', 12)
    cylinder(receiver, m.carbon, [0.035, 0.035], 0.033, [x, 0, 0.333], 'z', 12)
  }
  wire(receiver, m.copper, [[0.17, 0, 0.326], [0.22, 0.075, 0.37], [0.25, 0.22, 0.45], [0.35, 0.28, 0.43]])

  box(flight, m.metal, [0.63, 0.055, 0.61], [0, -0.18, 0])
  for (const x of [-0.3, 0.3]) box(flight, m.titanium, [0.042, 0.39, 0.6], [x, 0, 0])
  for (const y of [-0.11, 0, 0.11]) {
    box(flight, m.board, [0.56, 0.029, 0.52], [0, y, 0.015])
    box(flight, m.carbon, [0.16, 0.07, 0.18], [-0.07, y + 0.032, 0.05])
    for (const x of [-0.23, -0.17, 0.21]) box(flight, m.brass, [0.052, 0.047, 0.1], [x, y + 0.029, 0.241])
  }

  box(payload, m.shade, [0.58, 0.41, 0.66], [0, 0, 0])
  for (const y of [-0.13, 0, 0.13]) {
    box(payload, m.metal, [0.54, 0.105, 0.07], [0, y, 0.34])
    box(payload, m.brass, [0.17, 0.047, 0.042], [-0.08, y, 0.384])
  }
  for (const x of [-0.21, -0.12, -0.03, 0.06, 0.15, 0.24]) box(payload, m.titanium, [0.025, 0.06, 0.59], [x, 0.223, 0])

  return { power: batchMeshes(power), receiver: batchMeshes(receiver), flight: batchMeshes(flight), payload: batchMeshes(payload) }
}
