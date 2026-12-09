import {
  BoxGeometry, CatmullRomCurve3, CylinderGeometry, Group, Mesh, TubeGeometry, Vector3,
} from 'three'
import type { Material } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Point } from '../domain/mission.ts'

export function box(group: Group, material: Material, size: Point, position: Point) {
  const mesh = new Mesh(new BoxGeometry(...size), material)
  mesh.position.set(...position)
  group.add(mesh)
  return mesh
}

export function cylinder(group: Group, material: Material, radii: [number, number], height: number, at: Point, axis: 'x' | 'y' | 'z' = 'y', segments = 32, open = false) {
  const mesh = new Mesh(new CylinderGeometry(...radii, height, segments, 1, open), material)
  mesh.position.set(...at)
  if (axis === 'z') mesh.rotation.x = Math.PI / 2
  if (axis === 'x') mesh.rotation.z = Math.PI / 2
  group.add(mesh)
  return mesh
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
    if (combined) result.add(new Mesh(combined, material))
    for (const geometry of geometries) geometry.dispose()
  }
  return result
}
