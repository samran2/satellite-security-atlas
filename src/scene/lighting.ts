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
  const earth = new Color(0x9baec8)
  const earthDirection = new Vector3(-0.25, -0.84, 0.48).normalize()
  const direction = new Vector3()
  for (let y = 0; y < height; y++) {
    const latitude = Math.PI * ((y + 0.5) / height - 0.5)
    for (let x = 0; x < width; x++) {
      const longitude = Math.PI * 2 * ((x + 0.5) / width - 0.5)
      direction.set(Math.cos(latitude) * Math.cos(longitude), Math.sin(latitude), Math.cos(latitude) * Math.sin(longitude))
      const angle = direction.dot(earthDirection)
      const daylight = Math.max(0, Math.min(1, (angle - 0.42) / 0.21))
      const brightness = daylight * (0.32 + 0.6 * Math.max(0, direction.z))
      const sky = 0.013 + 0.026 * Math.max(0, direction.y)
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
  scene.environmentIntensity = 1.2
  const sun = new DirectionalLight(0xfff1dd, 3.75)
  sun.position.set(-4.6, 6.1, 5.2)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.radius = 1.55
  sun.shadow.bias = -0.00029
  sun.shadow.normalBias = 0.016
  Object.assign(sun.shadow.camera, { left: -5.2, right: 5.2, bottom: -3.1, top: 3.1, near: 0.3, far: 21 })
  sun.shadow.camera.updateProjectionMatrix()
  const reflectedLight = new DirectionalLight(0xc5d5ef, 0.95)
  reflectedLight.position.set(3.2, -3.3, 5.6)
  scene.add(sun, reflectedLight, new HemisphereLight(0xe4eafb, 0x7d91ad, 0.65))
  return () => {
    reflection.dispose()
    sun.shadow.dispose()
  }
}
