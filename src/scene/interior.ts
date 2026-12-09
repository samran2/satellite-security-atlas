import { Group } from 'three'
import { batchMeshes, box, cylinder, fastener, roundedBox, wire } from './geometry.ts'
import type { SatelliteMaterials } from './materials.ts'

export function interiorParts(m: SatelliteMaterials) {
  const power = new Group()
  const receiver = new Group()
  const flight = new Group()
  const payload = new Group()

  for (const x of [-0.2, 0, 0.2]) {
    cylinder(power, m.brass, [0.087, 0.087], 0.62, [x, 0, -0.02], 'z', 24)
    cylinder(power, m.black, [0.07, 0.07], 0.025, [x, 0, 0.297], 'z', 16)
    cylinder(power, m.copper, [0.043, 0.043], 0.021, [x, 0, 0.314], 'z', 16)
  }
  for (const z of [-0.24, 0.21]) roundedBox(power, m.carbon, [0.64, 0.19, 0.05], [0, 0, z], 0.011)
  roundedBox(power, m.metal, [0.67, 0.079, 0.736], [0, -0.132, 0], 0.014)
  roundedBox(power, m.shade, [0.52, 0.104, 0.265], [0.025, 0.148, 0.192], 0.013)
  box(power, m.ceramic, [0.19, 0.003, 0.108], [-0.08, 0.202, 0.17])
  for (const x of [-0.2, 0.22]) {
    fastener(power, m, [x, 0.203, 0.23], 'y', 0.015)
    wire(power, m.cable, [[x, 0.013, 0.326], [x, 0.052, 0.401], [x + 0.03, 0.114, 0.398], [x + 0.03, 0.145, 0.324]], 0.018)
  }

  roundedBox(receiver, m.shade, [0.61, 0.047, 0.63], [0, -0.157, 0.041], 0.012)
  roundedBox(receiver, m.metal, [0.545, 0.225, 0.512], [0, -0.033, 0], 0.021)
  roundedBox(receiver, m.titanium, [0.532, 0.046, 0.495], [0, 0.105, 0], 0.012)
  for (const x of [-0.172, -0.103, -0.034, 0.035, 0.104, 0.173]) {
    roundedBox(receiver, m.metal, [0.023, 0.047, 0.369], [x, 0.145, -0.006], 0.007)
  }
  for (const x of [-0.219, 0.219]) for (const z of [-0.211, 0.211]) fastener(receiver, m, [x, 0.135, z], 'y', 0.016)
  for (const x of [-0.19, 0.18]) {
    cylinder(receiver, m.titanium, [0.061, 0.061], 0.035, [x, 0, 0.273], 'z', 6)
    cylinder(receiver, m.brass, [0.039, 0.039], 0.061, [x, 0, 0.32], 'z', 16)
    cylinder(receiver, m.carbon, [0.031, 0.031], 0.042, [x, 0, 0.361], 'z', 14)
  }
  box(receiver, m.ceramic, [0.114, 0.035, 0.004], [-0.02, 0.037, 0.257])
  roundedBox(receiver, m.carbon, [0.205, 0.059, 0.084], [0.146, -0.155, 0.36], 0.012)
  for (const x of [0.09, 0.202]) cylinder(receiver, m.titanium, [0.03, 0.038], 0.039, [x, -0.124, 0.36], 'y', 12)
  wire(receiver, m.cable, [[0.18, 0, 0.374], [0.236, -0.014, 0.429], [0.247, -0.07, 0.408], [0.202, -0.104, 0.36]], 0.016)
  wire(receiver, m.copper, [[-0.19, 0, 0.374], [-0.196, -0.037, 0.448], [-0.065, -0.091, 0.436], [0.058, -0.068, 0.394], [0.09, -0.104, 0.36]], 0.015)

  roundedBox(flight, m.metal, [0.63, 0.055, 0.61], [0, -0.18, 0], 0.013)
  for (const x of [-0.3, 0.3]) roundedBox(flight, m.shade, [0.042, 0.39, 0.6], [x, 0, 0], 0.009)
  for (const y of [-0.11, 0, 0.11]) {
    box(flight, m.board, [0.56, 0.029, 0.52], [0, y, 0.015])
    box(flight, m.black, [0.16, 0.025, 0.18], [-0.07, y + 0.028, 0.05])
    for (const x of [-0.152, 0.012]) for (let pin = 0; pin < 8; pin++) {
      box(flight, m.titanium, [0.037, 0.008, 0.007], [x, y + 0.018, -0.019 + pin * 0.019])
    }
    for (const x of [-0.226, -0.161, 0.173, 0.228]) {
      roundedBox(flight, m.metal, [0.049, 0.04, 0.055], [x, y + 0.028, 0.274], 0.005)
      box(flight, m.black, [0.027, 0.019, 0.005], [x, y + 0.029, 0.302])
    }
    for (const x of [-0.235, 0.235]) cylinder(flight, m.titanium, [0.018, 0.018], 0.095, [x, y + 0.036, -0.162], 'y', 12)
  }

  roundedBox(payload, m.shade, [0.58, 0.41, 0.66], [0, 0, 0], 0.029)
  for (const y of [-0.13, 0, 0.13]) {
    roundedBox(payload, m.metal, [0.54, 0.105, 0.07], [0, y, 0.34], 0.012)
    roundedBox(payload, m.brass, [0.17, 0.047, 0.035], [-0.08, y, 0.387], 0.008)
    box(payload, m.black, [0.137, 0.023, 0.009], [-0.08, y, 0.403])
    for (const x of [-0.237, 0.237]) fastener(payload, m, [x, y, 0.38], 'z', 0.013)
  }
  for (const x of [-0.21, -0.12, -0.03, 0.06, 0.15, 0.24]) {
    roundedBox(payload, m.titanium, [0.025, 0.046, 0.576], [x, 0.222, 0], 0.006)
  }

  return { power: batchMeshes(power), receiver: batchMeshes(receiver), flight: batchMeshes(flight), payload: batchMeshes(payload) }
}
