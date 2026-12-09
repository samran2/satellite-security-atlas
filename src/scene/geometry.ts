import {
  BoxGeometry, CatmullRomCurve3, CylinderGeometry, Group, LatheGeometry, Mesh, TubeGeometry, Vector2, Vector3,
} from 'three'
import type { Material } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Point } from '../domain/mission.ts'
import type { SatelliteMaterials } from './materials.ts'

export function box(group: Group, material: Material, size: Point, position: Point) {
  const mesh = new Mesh(new BoxGeometry(...size), material)
  mesh.position.set(...position)
  group.add(mesh)
  return mesh
}

export function roundedBox(group: Group, material: Material, size: Point, position: Point, radius: number) {
  const mesh = new Mesh(new RoundedBoxGeometry(...size, 1, radius), material)
  mesh.position.set(...position)
  group.add(mesh)
  return mesh
}

export function cylinder(group: Group, material: Material, radii: [number, number], height: number, at: Point, axis: 'x' | 'y' | 'z' = 'y', segments = 32) {
  const mesh = new Mesh(new CylinderGeometry(...radii, height, segments), material)
  mesh.position.set(...at)
  if (axis === 'z') mesh.rotation.x = Math.PI / 2
  if (axis === 'x') mesh.rotation.z = Math.PI / 2
  group.add(mesh)
  return mesh
}

export function turn(group: Group, material: Material, profile: [number, number][], position: Point, axis: 'y' | 'z') {
  const geometry = new LatheGeometry(profile.map(([radius, length]) => new Vector2(radius, length)), 64)
  const mesh = new Mesh(geometry, material)
  mesh.position.set(...position)
  if (axis === 'z') mesh.rotation.x = Math.PI / 2
  group.add(mesh)
  return mesh
}

export function fastener(group: Group, materials: SatelliteMaterials, at: Point, axis: 'x' | 'y' | 'z', radius = 0.021) {
  const socket: Point = [...at]
  socket[{ x: 0, y: 1, z: 2 }[axis]] += radius * 0.32
  cylinder(group, materials.titanium, [radius, radius * 1.08], radius * 0.65, at, axis, 10)
  cylinder(group, materials.carbon, [radius * 0.33, radius * 0.33], radius * 0.08, socket, axis, 6)
}

export function strut(group: Group, material: Material, from: Point, to: Point, radius: number) {
  const start = new Vector3(...from)
  const end = new Vector3(...to)
  const vector = end.clone().sub(start)
  const mesh = cylinder(group, material, [radius, radius], vector.length(), [0, 0, 0], 'y', 8)
  mesh.position.copy(start).addScaledVector(vector, 0.5)
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), vector.normalize())
}

export function wire(group: Group, material: Material, points: Point[], thickness = 0.014) {
  const curve = new CatmullRomCurve3(points.map(point => new Vector3(...point)))
  group.add(new Mesh(new TubeGeometry(curve, 16, thickness, 5), material))
}

export function batchMeshes(source: Group) {
  source.updateMatrixWorld(true)
  const batches = new Map<Material, Mesh[]>()
  source.traverse(object => {
    if (!(object instanceof Mesh) || Array.isArray(object.material)) return
    const material = object.material as Material
    if (!batches.has(material)) batches.set(material, [])
    batches.get(material)?.push(object)
  })
  const result = new Group()
  for (const [material, meshes] of batches) {
    const geometries = meshes.map(mesh => {
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
      if (!geometry.getAttribute('normal')) geometry.computeVertexNormals()
      geometry.applyMatrix4(mesh.matrixWorld)
      mesh.geometry.dispose()
      return geometry
    })
    const combined = mergeGeometries(geometries)
    if (combined) {
      const mesh = new Mesh(combined, material)
      mesh.castShadow = true
      mesh.receiveShadow = true
      result.add(mesh)
    }
    for (const geometry of geometries) geometry.dispose()
  }
  return result
}
