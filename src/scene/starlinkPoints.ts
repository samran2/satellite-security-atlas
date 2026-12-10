import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Points, ShaderMaterial } from 'three'
import type { Scene } from 'three'

interface ProjectedPoint {
  x: number
  y: number
  strength: number
}

function pointGeometry(capacity: number) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(DynamicDrawUsage))
  geometry.setAttribute('strength', new BufferAttribute(new Float32Array(capacity), 1).setUsage(DynamicDrawUsage))
  geometry.setDrawRange(0, 0)
  return geometry
}

const vertexShader = /* glsl */ `
  attribute float strength;
  varying float pointStrength;

  void main() {
    pointStrength = strength;
    gl_Position = vec4(position.xy, 0.0, 1.0);
    gl_PointSize = 3.0;
  }
`

const fragmentShader = /* glsl */ `
  varying float pointStrength;

  void main() {
    vec2 offset = gl_PointCoord * 2.0 - 1.0;
    float radiusSquared = dot(offset, offset);
    if (radiusSquared > 0.6) discard;
    float light = pointStrength * exp(-4.5 * radiusSquared);
    gl_FragColor = vec4(vec3(light), 1.0);
    #include <colorspace_fragment>
  }
`

export function createStarlinkPoints(scene: Scene) {
  const material = new ShaderMaterial({
    vertexShader, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
  })
  let capacity = 32
  const cloud = new Points(pointGeometry(capacity), material)
  cloud.frustumCulled = false
  cloud.renderOrder = -999
  cloud.visible = false
  scene.add(cloud)

  return {
    update(points: readonly ProjectedPoint[]) {
      if (points.length > capacity) {
        capacity = Math.max(points.length, capacity * 2)
        cloud.geometry.dispose()
        cloud.geometry = pointGeometry(capacity)
      }

      const positions = cloud.geometry.getAttribute('position')
      const strengths = cloud.geometry.getAttribute('strength')
      let count = 0
      for (const { x, y, strength } of points) {
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(strength) || strength <= 0) continue
        positions.setXYZ(count, x, y, 0)
        strengths.setX(count, Math.min(strength, 1))
        count++
      }

      cloud.visible = count > 0
      cloud.geometry.setDrawRange(0, count)
      if (count) {
        positions.needsUpdate = true
        strengths.needsUpdate = true
      }
    },
    dispose() {
      cloud.removeFromParent()
      cloud.geometry.dispose()
      material.dispose()
    },
  }
}
