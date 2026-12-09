import {
  BoxGeometry, ConeGeometry, Group, Mesh, MeshBasicMaterial, OctahedronGeometry,
  RingGeometry, Vector3, WireframeGeometry, LineSegments, LineBasicMaterial,
} from 'three'
import type { Asset } from '../domain/mission.ts'
import { antenna, hull, optic, secondaryParts, wings } from './exterior.ts'
import { batchMeshes, box } from './geometry.ts'
import { satelliteMaterials } from './materials.ts'

interface ScenePart {
  node: Group
  asset: Asset
  center: Vector3
  marker: Vector3
  direction: Vector3
  hit: Mesh
}

export function createSatellite(assets: Asset[]) {
  const materials = satelliteMaterials()
  const root = new Group()
  root.name = 'kiertorata'
  root.rotation.z = 0.13
  const physical = new Group()
  const ground = new Group()
  root.add(physical, ground)
  const { frame, skin } = hull(materials)
  const visual: Record<string, Group> = { bus: frame, antenna: antenna(materials), optics: optic(materials), wings: wings(materials), ...secondaryParts(materials) }
  const hitMaterial = new MeshBasicMaterial()
  const stationMarker = new MeshBasicMaterial({ color: 0x71dacc })
  const serviceMarker = new LineBasicMaterial({ color: 0x94bfff })
  const parts = new Map<string, ScenePart>()

  for (const asset of assets) {
    const node = new Group()
    node.name = asset.anchor.node
    node.userData.assetId = asset.id
    const center = new Vector3(...asset.anchor.position)
    node.position.copy(center)
    const marker = new Vector3(...asset.anchor.offset)
    const direction = new Vector3(...asset.anchor.explosion)
    const hit = new Mesh(new BoxGeometry(...asset.anchor.pickSize), hitMaterial)
    hit.visible = false
    if (asset.id === 'antenna') hit.position.y = 0.52
    if (asset.id === 'optics') hit.position.z = 0.51
    node.add(hit)
    if (asset.kind === 'Satelliitin osa') {
      physical.add(node)
      if (visual[asset.id]) node.add(visual[asset.id])
      if (asset.id === 'bus') node.add(skin)
      if (!visual[asset.id] && !asset.anchor.interior) node.add(genericPart(asset))
    } else {
      ground.add(node)
      if (asset.kind === 'Maa-asema') {
        const ring = new Mesh(new RingGeometry(0.17, 0.212, 32), stationMarker)
        ring.rotation.x = -Math.PI / 2
        const markerMesh = new Mesh(new ConeGeometry(0.12, 0.24, 4), stationMarker)
        markerMesh.position.y = 0.15
        node.add(ring, markerMesh)
      } else {
        const geometry = new OctahedronGeometry(0.2)
        node.add(new LineSegments(new WireframeGeometry(geometry), serviceMarker))
        geometry.dispose()
      }
    }
    parts.set(asset.id, { node, asset, center, marker, direction, hit })
  }

  let interior: Promise<void> | undefined
  let disposed = false
  function loadInterior() {
    interior ??= import('./interior.ts').then(({ interiorParts }) => {
      if (disposed) return
      const modules = interiorParts(materials)
      for (const part of parts.values()) {
        if (!part.asset.anchor.interior) continue
        const key = part.asset.id as keyof typeof modules
        part.node.add(modules[key] ?? genericPart(part.asset))
      }
      for (const [id, module] of Object.entries(modules)) if (!parts.get(id)?.asset.anchor.interior) disposeGeometry(module)
    }).catch(error => {
      interior = undefined
      throw error
    })
    return interior
  }

  function genericPart(asset: Asset) {
    const object = new Group()
    const size = asset.anchor.pickSize.map(value => value * 0.82) as [number, number, number]
    box(object, materials.metal, size, [0, 0, 0])
    box(object, materials.brass, [size[0] * 0.8, size[1] * 0.25, size[2] * 0.8], [0, size[1] * 0.52, 0])
    return batchMeshes(object)
  }

  function dispose() {
    disposed = true
    disposeGeometry(root)
    for (const material of Object.values(materials)) {
      material.map?.dispose()
      material.dispose()
    }
    hitMaterial.dispose()
    stationMarker.dispose()
    serviceMarker.dispose()
  }

  return { root, physical, ground, parts, skin, loadInterior, dispose }
}

function disposeGeometry(group: Group) {
  group.traverse(object => {
    if (object instanceof Mesh || object instanceof LineSegments) object.geometry.dispose()
  })
}
