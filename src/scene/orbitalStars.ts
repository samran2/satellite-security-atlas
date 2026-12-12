import { MakeTime, RotateVector, Rotation_EQJ_EQD, Vector } from 'astronomy-engine'
import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3 } from 'three'
import type { PerspectiveCamera, Quaternion, Scene } from 'three'
import catalog from './orbitalStars.json' with { type: 'json' }

interface OccultingBody {
  id: string
  inertialDirection: Vector3
  angularRadiusRad: number
}

const radians = Math.PI / 180
const spriteCssDiameter = 4.2

const vertexShader = /* glsl */ `
  attribute float flux;
  uniform vec3 earthDirection, moonDirection;
  uniform float horizonFadeStart, horizonCutoff, moonCutoff, spriteDiameter;
  varying float intensity;

  void main() {
    float earthAlignment = dot(position, earthDirection);
    if (earthAlignment >= horizonCutoff || dot(position, moonDirection) >= moonCutoff) {
      gl_Position = vec4(2.0, 0.0, 0.0, 1.0);
      gl_PointSize = 1.0;
      return;
    }
    intensity = flux * (1.0 - smoothstep(horizonFadeStart, horizonCutoff, earthAlignment));
    // Stars are infinitely distant. Camera rotation matters, camera translation does not.
    gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0);
    gl_Position.z = gl_Position.w;
    gl_PointSize = spriteDiameter;
  }
`

const fragmentShader = /* glsl */ `
  uniform float exposure;
  varying float intensity;
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    float r2 = dot(p, p);
    if (r2 >= 1.0) discard;
    gl_FragColor = vec4(vec3(intensity * exp(-4.5 * r2)), exposure);
    #include <colorspace_fragment>
  }
`

export function createOrbitalStars(scene: Scene, epochMs: number) {
  const positions = new BufferAttribute(new Float32Array(catalog.stars.length * 3), 3)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', positions)
  geometry.setAttribute('flux', new BufferAttribute(Float32Array.from(catalog.stars, ([, , magnitude]) => {
    const flux = 0.95 * 10 ** (-0.4 * magnitude)
    return flux / (1 + flux)
  }), 1))

  function setEpoch(epoch: number) {
    const time = MakeTime(new Date(epoch))
    const rotation = Rotation_EQJ_EQD(time)
    catalog.stars.forEach(([ra, dec], index) => {
      const longitude = ra * 15 * radians
      const latitude = dec * radians
      const parallel = Math.cos(latitude)
      const j2000 = new Vector(parallel * Math.cos(longitude), parallel * Math.sin(longitude), Math.sin(latitude), time)
      const direction = RotateVector(rotation, j2000)
      positions.setXYZ(index, direction.x, direction.z, -direction.y)
    })
    positions.needsUpdate = true
  }
  setEpoch(epochMs)

  const uniforms = {
    earthDirection: { value: new Vector3() }, moonDirection: { value: new Vector3() },
    horizonFadeStart: { value: 0 }, horizonCutoff: { value: 0 }, moonCutoff: { value: 2 },
    exposure: { value: 0 }, spriteDiameter: { value: spriteCssDiameter },
  }
  const material = new ShaderMaterial({
    uniforms, vertexShader, fragmentShader, blending: AdditiveBlending, transparent: true,
    depthTest: true, depthWrite: false, toneMapped: false,
  })
  const stars = new Points(geometry, material)
  stars.name = 'Orbital catalogue stars'
  stars.frustumCulled = false
  stars.renderOrder = -999
  stars.visible = false
  stars.onBeforeRender = renderer => { uniforms.spriteDiameter.value = spriteCssDiameter * renderer.getPixelRatio() }
  scene.add(stars)

  return {
    setEpoch,
    update(origin: Vector3, modelToInertial: Quaternion, level: number, camera: PerspectiveCamera, heightCssPixels: number, bodies: readonly OccultingBody[]) {
      stars.visible = level > 0
      if (!stars.visible) return
      uniforms.exposure.value = Math.min(level, 1)
      stars.quaternion.copy(modelToInertial).invert()
      // Pad each occulting disc by the sprite radius so its bright pixels cannot bleed over the limb.
      const pixelAngle = 2 * Math.tan(camera.getEffectiveFOV() * radians / 2) / Math.max(heightCssPixels, 1)
      const margin = 0.5 * spriteCssDiameter * pixelAngle
      const horizon = Math.asin(1 / origin.length()) + margin
      uniforms.earthDirection.value.copy(origin).normalize().negate()
      uniforms.horizonCutoff.value = Math.cos(horizon)
      uniforms.horizonFadeStart.value = Math.cos(horizon + 1.3 * radians)
      const moon = bodies.find(body => body.id === 'Moon')
      uniforms.moonCutoff.value = moon ? Math.cos(moon.angularRadiusRad + margin) : 2
      if (moon) uniforms.moonDirection.value.copy(moon.inertialDirection)
    },
    dispose() {
      stars.removeFromParent()
      geometry.dispose()
      material.dispose()
    },
  }
}
