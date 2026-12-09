import {
  Color, DataTexture, DirectionalLight, EquirectangularReflectionMapping, HemisphereLight,
  LinearSRGBColorSpace, Vector3,
} from 'three'
import type { Scene } from 'three'

// The Earth-facing lobe gives metals and coated glass a broad, cool reflection.
function earthReflection() {
  const width = 128
  const height = 64
  const pixels = new Uint8Array(width * height * 4)
  const earth = new Color(0x83a6c5)
  const earthDirection = new Vector3(-0.25, -0.84, 0.48).normalize()
  const direction = new Vector3()
  for (let y = 0; y < height; y++) {
    const latitude = Math.PI * ((y + 0.5) / height - 0.5)
    for (let x = 0; x < width; x++) {
      const longitude = Math.PI * 2 * ((x + 0.5) / width - 0.5)
      direction.set(Math.cos(latitude) * Math.cos(longitude), Math.sin(latitude), Math.cos(latitude) * Math.sin(longitude))
      const angle = direction.dot(earthDirection)
      const daylight = Math.max(0, Math.min(1, (angle - 0.42) / 0.21))
      const limb = Math.max(0, 1 - Math.abs(angle - 0.51) / 0.14)
      const brightness = daylight * (0.36 + 0.61 * Math.max(0, direction.z)) + 0.17 * limb
      const sky = 0.01 + 0.018 * Math.max(0, direction.y)
      const index = (y * width + x) * 4
      pixels[index] = Math.round(255 * (sky + earth.r * brightness))
      pixels[index + 1] = Math.round(255 * (sky + earth.g * brightness))
      pixels[index + 2] = Math.round(255 * (sky + earth.b * brightness))
      pixels[index + 3] = 255
    }
  }
  const texture = new DataTexture(pixels, width, height)
  texture.mapping = EquirectangularReflectionMapping
  texture.colorSpace = LinearSRGBColorSpace
  texture.needsUpdate = true
  return texture
}

export function lightSatellite(scene: Scene) {
  const reflection = earthReflection()
  scene.environment = reflection
  scene.environmentIntensity = 1.37
  const sun = new DirectionalLight(0xffeddb, 3.95)
  sun.position.set(-6.5, 4.9, 3.8)
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.radius = 1.85
  sun.shadow.bias = -0.00029
  sun.shadow.normalBias = 0.016
  Object.assign(sun.shadow.camera, { left: -5.2, right: 5.2, bottom: -3.1, top: 3.1, near: 0.3, far: 21 })
  sun.shadow.camera.updateProjectionMatrix()
  const reflectedLight = new DirectionalLight(0xa7c6ec, 1.1)
  reflectedLight.position.set(3.6, -3.9, 4.6)
  const edgeLight = new DirectionalLight(0xc7d7e9, 1.35)
  edgeLight.position.set(1.8, 2.4, -5.8)
  scene.add(sun, reflectedLight, edgeLight, new HemisphereLight(0xd3e0ee, 0x7890b2, 0.65))
  return () => {
    reflection.dispose()
    sun.shadow.dispose()
  }
}
