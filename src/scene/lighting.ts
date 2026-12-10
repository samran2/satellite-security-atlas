import {
  AmbientLight, Color, DataTexture, DirectionalLight, EquirectangularReflectionMapping,
  LinearSRGBColorSpace, MathUtils, Matrix4, Quaternion, Vector3,
} from 'three'
import type { Scene } from 'three'
import { EARTH_RADIUS_KM, ORBIT_RADIUS_KM } from './circularOrbit.ts'

const referenceEarth = new Vector3(-0.15, -0.94, -0.30).normalize()
const referenceSunPosition = new Vector3(-6.5, 4.9, 5.3)
const sunDistance = referenceSunPosition.length()
const referenceSun = referenceSunPosition.clone().normalize()
const sunIntensity = 4.2
const shadowStepCosine = Math.cos(MathUtils.degToRad(0.6))
const shadowIntervalMs = 100

function earthPhase(cosine: number) {
  const clamped = MathUtils.clamp(cosine, -1, 1)
  const angle = Math.acos(clamped)
  // Lambertian phase with a small floor for the atmosphere and night side.
  return 0.15 + 0.85 * (Math.sin(angle) + (Math.PI - angle) * clamped) / Math.PI
}

const referencePhase = earthPhase(-referenceEarth.dot(referenceSun))
const referenceSunward = referenceSun.clone().addScaledVector(referenceEarth, -referenceSun.dot(referenceEarth)).normalize()
const referenceBasis = new Matrix4().makeBasis(
  referenceSunward, referenceEarth, new Vector3().crossVectors(referenceSunward, referenceEarth),
).invert()

// A nearby Earth disk provides both diffuse fill and broad reflections.
function earthReflection() {
  const width = 128
  const height = 64
  const pixels = new Uint8Array(width * height * 4)
  const earth = new Color(0xb7cee3)
  const earthRadius = EARTH_RADIUS_KM / ORBIT_RADIUS_KM
  const horizon = Math.sqrt(1 - earthRadius * earthRadius)
  const spaceRadiance = 0.018
  const direction = new Vector3()
  const surfaceNormal = new Vector3()
  for (let y = 0; y < height; y++) {
    const latitude = Math.PI * ((y + 0.5) / height - 0.5)
    const latitudeCosine = Math.cos(latitude)
    const latitudeSine = Math.sin(latitude)
    for (let x = 0; x < width; x++) {
      const longitude = Math.PI * 2 * ((x + 0.5) / width - 0.5)
      direction.set(latitudeCosine * Math.cos(longitude), latitudeSine, latitudeCosine * Math.sin(longitude))
      const towardEarth = direction.dot(referenceEarth)
      let brightness = 0.085 * Math.max(0, 1 - Math.abs(towardEarth - horizon) / 0.075)
      if (towardEarth > horizon) {
        const distance = towardEarth - Math.sqrt(towardEarth * towardEarth - horizon * horizon)
        surfaceNormal.copy(direction).multiplyScalar(distance).sub(referenceEarth).normalize()
        const daylight = Math.max(0, surfaceNormal.dot(referenceSun))
        brightness += 0.025 + 0.72 * daylight
      }
      const index = (y * width + x) * 4
      pixels[index] = Math.round(255 * (spaceRadiance + earth.r * brightness))
      pixels[index + 1] = Math.round(255 * (spaceRadiance + earth.g * brightness))
      pixels[index + 2] = Math.round(255 * (spaceRadiance + earth.b * brightness))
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
  const sun = new DirectionalLight(0xfff1de, sunIntensity)
  sun.position.copy(referenceSunPosition)
  const reflection = earthReflection()
  scene.environment = reflection
  scene.environmentIntensity = 1.65
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.radius = 1.85
  sun.shadow.bias = -0.00029
  sun.shadow.normalBias = 0.016
  Object.assign(sun.shadow.camera, { left: -5.2, right: 5.2, bottom: -5.2, top: 5.2, near: 0.3, far: 21 })
  sun.shadow.camera.updateProjectionMatrix()
  const inspectionFill = new AmbientLight(0xc8d7e8, 0)
  scene.add(sun, inspectionFill)

  const shadowSun = referenceSun.clone()
  const currentSun = new Vector3()
  const currentEarth = new Vector3()
  const sunward = new Vector3()
  const east = new Vector3()
  const environmentBasis = new Matrix4()
  const environmentFallback = new Quaternion()
  let visibleSun = 1
  let relativeEarthPhase = 1
  let lastShadowUpdate = -Infinity
  let inspecting = false

  function applyFill() {
    // Keep unlit parts readable in eclipse and preserve the teaching light in cutaways.
    inspectionFill.intensity = inspecting ? 0.85 : 0.12 * (1 - visibleSun)
    scene.environmentIntensity = inspecting
      ? 2.05 * Math.max(1, relativeEarthPhase)
      : 1.65 * relativeEarthPhase
  }

  return {
    setInspection(active: boolean) {
      inspecting = active
      applyFill()
    },
    setOrbitLight(sunDirection: Vector3, earthDirection: Vector3, solarVisibility: number): boolean {
      currentSun.copy(sunDirection).normalize()
      currentEarth.copy(earthDirection).normalize()
      const nextVisibility = MathUtils.clamp(solarVisibility, 0, 1)
      const now = performance.now()
      // Move the direct light and its shadow map together at bounded angular and time intervals.
      const updateShadow = nextVisibility > 0 && (visibleSun === 0 || (
        shadowSun.dot(currentSun) < shadowStepCosine && now - lastShadowUpdate >= shadowIntervalMs
      ))
      if (updateShadow) {
        shadowSun.copy(currentSun)
        sun.position.copy(shadowSun).multiplyScalar(sunDistance)
        lastShadowUpdate = now
      }
      visibleSun = nextVisibility
      sun.intensity = sunIntensity * visibleSun

      const alignment = currentEarth.dot(currentSun)
      relativeEarthPhase = earthPhase(-alignment) / referencePhase
      sunward.copy(currentSun).addScaledVector(currentEarth, -alignment)
      // Rotate the already-prefiltered Earth map to the live planet and its sunward azimuth.
      if (sunward.lengthSq() > 1e-8) {
        sunward.normalize()
        east.crossVectors(sunward, currentEarth)
        environmentBasis.makeBasis(sunward, currentEarth, east).multiply(referenceBasis)
        scene.environmentRotation.setFromRotationMatrix(environmentBasis)
      } else {
        environmentFallback.setFromUnitVectors(referenceEarth, currentEarth)
        scene.environmentRotation.setFromQuaternion(environmentFallback)
      }
      applyFill()
      return updateShadow
    },
    dispose() {
      scene.environment = null
      scene.remove(sun, inspectionFill)
      reflection.dispose()
      sun.shadow.dispose()
    },
  }
}
