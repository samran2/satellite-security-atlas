import {
  DataTexture, LinearFilter, Matrix4, Mesh, NoColorSpace, PlaneGeometry, Quaternion, RepeatWrapping, ShaderMaterial, SRGBColorSpace, Texture, TextureLoader, Vector3, Vector4,
} from 'three'
import type { PerspectiveCamera, Scene } from 'three'
import { celestialDiscShader } from './celestialDiscShader.ts'
import { createCelestialProjection } from './celestialProjection.ts'
import { cloudRelief } from './cloudRelief.ts'
import { EARTH_RADIUS_KM, ORBIT_MEAN_MOTION_RAD_PER_S, ORBIT_RADIUS_KM } from './circularOrbit.ts'
import { earthAtmosphereShader } from './earthAtmosphereShader.ts'
import { coverageAt, dominantSource, geographicPoint, globeNormal, projectGlobePoint } from './earthInspection.ts'
import { maskHeight, maskWidth, scanCoverage } from './observationCoverage.ts'
import { earthDetailShader } from './earthDetailShader.ts'
import { createEarthDetailTiles, createEarthTerrainTiles } from './earthDetailTiles.ts'
import { eclipseAdaptation } from './earthshine.ts'
import { GROUND_OBSERVER_LATITUDE_DEG, GROUND_CROSSING_OFFSET_DEG, STORY_TRANSIT_SECONDS, STORY_LONGITUDE_DEG } from './circularOrbit.ts'
import { orbitalEphemeris, siderealGreenwichRadians } from './orbitalEphemeris.ts'

type StarlinkOverlay = ReturnType<typeof import('./starlinkOverlay.ts').createStarlinkOverlay>
interface OrbitalEarthOptions { storyEpoch?: number; event?: 'starlink'; maxAnisotropy?: number }

const turn = Math.PI * 2
const earthRotationRate = turn / 86_164.0905 // One sidereal day, in seconds.
const orbitInclination = 97.6 * Math.PI / 180
const startingPhase = 24 * Math.PI / 180
const radiusRatio = ORBIT_RADIUS_KM / EARTH_RADIUS_KM
const earthAngularRadius = Math.asin(1 / radiusRatio)
// A separate virtual camera, 34,000 km above the surface. The simulation
// clock and the spacecraft's own orbit continue underneath this view.
const portraitRadius = 1 + 34_000 / EARTH_RADIUS_KM
const portraitTangent = 1 / Math.sqrt(portraitRadius * portraitRadius - 1)
const cameraPitch = Math.PI / 2 - earthAngularRadius - 4.5 * Math.PI / 180
const pitchCos = Math.cos(cameraPitch)
const pitchSin = Math.sin(cameraPitch)
const cameraRoll = -5 * Math.PI / 180
const rollCos = Math.cos(cameraRoll)
const rollSin = Math.sin(cameraRoll)
const worldUp = new Vector3(0, 1, 0)

const vertexShader = /* glsl */ `
varying vec2 screen;
uniform vec4 frameWindow;

void main() {
  screen = frameWindow.xy + position.xy * frameWindow.zw;
  gl_Position = vec4(position.xy, 0.999, 1.0);
}
`

const fragmentShader = /* glsl */ `
varying vec2 screen;
uniform sampler2D earthMap;
uniform sampler2D cloudShape;
uniform bool cloudDetailReady;
uniform float darkAdaptation;
uniform bool portrait;
uniform sampler2D nightLights;
uniform bool nightLightsReady;
uniform sampler2D waterMask;
uniform bool waterMaskReady;
uniform vec3 origin, forwardRay, rightRay, upRay, sunlight;
uniform float aspect, halfFrustum, greenwich;

const float PI = 3.141592653589793;

${celestialDiscShader}
${earthDetailShader}
${earthAtmosphereShader}

void main() {
  vec3 ray = normalize(forwardRay + halfFrustum * (screen.x * aspect * rightRay + screen.y * upRay));
  // Solve the ray intersection in Earth radii. All camera vectors share this orbital frame.
  float approach = -dot(origin, ray);
  vec3 tangentPoint = origin + max(approach, 0.0) * ray;
  float tangentRadiusSquared = dot(tangentPoint, tangentPoint);
  float clearance = 1.0 - tangentRadiusSquared;
  vec3 rayDx = dFdx(ray);
  vec3 rayDy = dFdy(ray);
  float edge = max(fwidth(clearance) * 0.5, 0.000001);
  vec3 color = vec3(0.0);
  if (approach <= 0.0 || clearance <= edge) {
    vec3 space = portrait ? vec3(0.0) : drawCelestialBodies(vec3(0.0013, 0.0022, 0.0053), ray);
    color = approach > 0.0 ? atmosphericLimb(space, tangentPoint, tangentRadiusSquared, ray) : space;
  }
  if (approach > 0.0 && clearance > -edge) {
    float distance = approach - sqrt(max(clearance, 0.0));
    vec3 surface = origin + distance * ray;
    if (clearance <= edge) surface = normalize(surface);
    vec3 ground = earthSurface(surface, ray, distance, rayDx, rayDy);
    color = mix(color, ground, smoothstep(-edge, edge, clearance));
  }

  float lowerFade = mix(0.78, 1.0, smoothstep(-1.0, -0.55, screen.y));
  float vignette = 1.0 - 0.06 * min(dot(screen, screen), 1.5);
  gl_FragColor = vec4(portrait ? color : color * lowerFade * vignette, 1.0);
  #include <colorspace_fragment>
}
`

export function createOrbitalEarth(
  scene: Scene, invalidate: () => void, referenceDirection = new Vector3(0, 0, 1), options: OrbitalEarthOptions = {},
) {
  let epochMs = options.storyEpoch ?? Date.now()
  const epoch = new Date(epochMs)
  let startingGreenwich = siderealGreenwichRadians(epoch)
  let phaseAtEpoch = startingPhase
  // Choose the illustrative orbit's node once so the first tracking view starts near dawn.
  const sunAtEpoch = orbitalEphemeris(epoch, [ORBIT_RADIUS_KM, 0, 0]).find(body => body.id === 'sun')
  const solarRightAscension = sunAtEpoch ? Math.atan2(sunAtEpoch.direction[1], sunAtEpoch.direction[0]) : 0
  const solarDeclination = sunAtEpoch ? Math.asin(sunAtEpoch.direction[2]) : 0
  const startingArc = Math.atan2(Math.sin(startingPhase) * Math.cos(orbitInclination), Math.cos(startingPhase))
  const orbitNode = solarRightAscension - Math.PI / 3 - startingArc
  const orbitRadialAtZero = new Vector3(Math.cos(orbitNode), 0, -Math.sin(orbitNode))
  const orbitTangentAtZero = new Vector3(-Math.sin(orbitNode), 0, -Math.cos(orbitNode))
    .multiplyScalar(Math.cos(orbitInclination)).addScaledVector(worldUp, Math.sin(orbitInclination))
  if (options.storyEpoch !== undefined) {
    // Match the eastbound meridian pass drawn by the ground station.
    const transit = siderealGreenwichRadians(new Date(epochMs + STORY_TRANSIT_SECONDS * 1000))
      + STORY_LONGITUDE_DEG * Math.PI / 180
    const latitude = (GROUND_OBSERVER_LATITUDE_DEG + GROUND_CROSSING_OFFSET_DEG) * Math.PI / 180
    orbitRadialAtZero.set(Math.cos(latitude) * Math.cos(transit), Math.sin(latitude), -Math.cos(latitude) * Math.sin(transit))
    orbitTangentAtZero.set(-Math.sin(transit), 0, -Math.cos(transit))
    phaseAtEpoch = -STORY_TRANSIT_SECONDS * ORBIT_MEAN_MOTION_RAD_PER_S
  }
  const crossTrack = new Vector3().crossVectors(orbitTangentAtZero, orbitRadialAtZero)
  const radial = new Vector3()
  const along = new Vector3()
  const satelliteKm = new Vector3()
  const horizonForward = new Vector3()
  const horizonRight = new Vector3()
  const horizonUp = new Vector3()
  const viewBasis = new Matrix4()
  const inverseReference = new Quaternion().setFromRotationMatrix(viewBasis.lookAt(referenceDirection, new Vector3(), worldUp)).invert()
  const modelToInertial = new Quaternion()
  const inertialToModel = new Quaternion()
  const cameraOrientation = new Quaternion()
  const celestial = createCelestialProjection(epochMs, earthAngularRadius)
  const detail = createEarthDetailTiles(invalidate)
  const terrain = createEarthTerrainTiles(invalidate)
  let terrainEnabled = false
  let detailEnabled = false
  const observations = Array<Texture | null>(8).fill(null)
  let coverage: DataTexture | null = null
  function updateCoverage(slot: number, image: ImageBitmap) {
    const mask = scanCoverage(image)
    if (!coverage) {
      coverage = new DataTexture(new Uint8Array(maskWidth * maskHeight * 4), maskWidth, maskHeight)
      coverage.wrapS = RepeatWrapping
      coverage.magFilter = coverage.minFilter = LinearFilter
      observations[4] = coverage
    }
    const packed = coverage.image.data!
    for (let i = 0; i < mask.length; i++) packed[i * 4 + slot] = mask[i]
    coverage.needsUpdate = true
  }
  function releaseAllObservations() {
    for (let i = 0; i < 4; i++) releaseObservation(i)
    coverage?.dispose()
    coverage = observations[4] = null
  }
  const haveObservation = new Vector4(0, 0, 0, 0)
  function releaseObservation(slot: number) {
    observations[slot]?.dispose()
    const texture = observations[slot]
    if (texture) (texture.image as ImageBitmap).close()
    observations[slot] = null
    haveObservation.setComponent(slot, 0)
  }
  let stars: ReturnType<typeof import('./orbitalStars.ts').createOrbitalStars> | undefined
  let requestedStars = false
  let archive: StarlinkOverlay | null = null
  let archiveFailed = false
  let mapReady = false
  const uniforms = {
    ...celestial.uniforms,
    ...detail.uniforms,
    // NOAA and the archived 8K mosaic share the same texture slots.
    earthDayTiles: { value: detail.uniforms.earthDayTiles.value },
    observations: { value: haveObservation },
    comparisonEdge: { value: -1 },
    ...terrain.uniforms,
    earthTileAnisotropy: { value: Math.min(8, Math.max(1, options.maxAnisotropy ?? 1)) },
    earthMap: { value: null as Texture | null },
    cloudShape: { value: cloudRelief() as Texture },
    cloudDetailReady: { value: false },
    darkAdaptation: { value: 0 },
    portrait: { value: false },
    frameWindow: { value: new Vector4(0, 0, 1, 1) },
    nightLights: { value: null as Texture | null },
    nightLightsReady: { value: false },
    waterMask: { value: null as Texture | null },
    waterMaskReady: { value: false },
    origin: { value: new Vector3() },
    forwardRay: { value: new Vector3() },
    rightRay: { value: new Vector3() },
    upRay: { value: new Vector3() },
    sunlight: { value: celestial.inertialSun },
    aspect: { value: 1 },
    halfFrustum: { value: 0.315 },
    pixelAngle: { value: 0 },
    greenwich: { value: startingGreenwich },
  }
  const geometry = new PlaneGeometry(2, 2)
  const material = new ShaderMaterial({
    uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = -1000
  mesh.visible = false
  scene.add(mesh)

  let playing = false
  let ready = false
  let disposed = false
  let elapsedBeforeResume = 0
  let resumedAt: number | null = null
  let displayedSeconds = 0
  let viewportHeight = 1

  function synchronizeClock() {
    const shouldAnimate = ready && playing && !document.hidden
      && displayedSeconds < (archive?.durationSeconds ?? Infinity)
    if (shouldAnimate === (resumedAt !== null)) return
    if (shouldAnimate) {
      resumedAt = performance.now()
    } else if (resumedAt !== null) {
      elapsedBeforeResume = displayedSeconds
      resumedAt = null
    }
    invalidate()
  }

  function synchronizeReadiness() {
    ready = mapReady && (options.event !== 'starlink' || archive !== null)
    mesh.visible = ready
    synchronizeClock()
    invalidate()
  }

  const textureLoader = new TextureLoader()
  const media = `${import.meta.env.BASE_URL}media/`
  let fullMapState: 'idle' | 'loading' | 'ready' | 'failed' = 'idle'
  let refinementStarted = false
  let masksPending = 0
  let maskFailed = false
  let cloudRequested = false

  function displayDayMap(map: Texture) {
    if (disposed) { map.dispose(); return }
    map.colorSpace = SRGBColorSpace
    map.wrapS = RepeatWrapping
    map.anisotropy = 8
    uniforms.earthMap.value?.dispose()
    uniforms.earthMap.value = map
    mapReady = true
    synchronizeReadiness()
  }

  function loadFullMap() {
    if (disposed || fullMapState !== 'idle') return
    fullMapState = 'loading'
    void textureLoader.loadAsync(media + 'earth-blue-marble.webp').then(map => {
      fullMapState = 'ready'
      displayDayMap(map)
    }, () => {
      if (disposed) return
      fullMapState = 'failed'
      if (!mapReady) archiveFailed = options.event === 'starlink'
      invalidate()
    })
  }

  void textureLoader.loadAsync(media + 'earth-preview.webp').then(displayDayMap, loadFullMap)

  async function loadMask(file: string, sampler: { value: Texture | null }, available: { value: boolean }) {
    masksPending++
    try {
      const mask = await textureLoader.loadAsync(media + file)
      if (disposed) { mask.dispose(); return }
      mask.colorSpace = NoColorSpace
      mask.wrapS = RepeatWrapping
      mask.anisotropy = 2
      if (sampler === uniforms.cloudShape) mask.wrapT = RepeatWrapping
      sampler.value?.dispose()
      sampler.value = mask
      available.value = true
    } catch {
      maskFailed = true
    } finally {
      masksPending--
      if (!disposed) invalidate()
    }
  }

  function loadCloudDetail() {
    // Reuse the procedural fallback's sampler to stay within WebGL 2's limit.
    if (!refinementStarted || !terrainEnabled || cloudRequested || disposed) return
    cloudRequested = true
    void loadMask('cloud-detail.webp', uniforms.cloudShape, uniforms.cloudDetailReady)
  }

  function refineAfterFirstFrame() {
    if (!ready || refinementStarted) return
    refinementStarted = true
    loadFullMap()
    void loadMask('earth-night-lights.webp', uniforms.nightLights, uniforms.nightLightsReady)
    void loadMask('earth-water-mask.webp', uniforms.waterMask, uniforms.waterMaskReady)
    loadCloudDetail()
    invalidate()
  }
  document.addEventListener('visibilitychange', synchronizeClock)

  if (options.event === 'starlink') {
    void import('./starlinkOverlay.ts').then(({ createStarlinkOverlay }) => {
      if (disposed) return
      const replay = createStarlinkOverlay(scene)
      archive = replay
      epochMs = replay.epochMs
      startingGreenwich = siderealGreenwichRadians(new Date(epochMs))
      phaseAtEpoch = 0
      celestial.setEpoch(epochMs)
      orbitRadialAtZero.copy(replay.position).normalize()
      orbitTangentAtZero.copy(replay.velocity)
      orbitTangentAtZero.addScaledVector(orbitRadialAtZero, -orbitTangentAtZero.dot(orbitRadialAtZero)).normalize()
      crossTrack.crossVectors(orbitTangentAtZero, orbitRadialAtZero)
      synchronizeReadiness()
    }).catch(() => {
      if (disposed) return
      archiveFailed = true
      invalidate()
    })
  }

  return {
    get animating() { return resumedAt !== null },
    get elapsedSeconds() { return displayedSeconds },
    get epoch() { return new Date(epochMs) },
    get ready() { return ready },
    get refinement() {
      if (fullMapState === 'failed' && !mapReady) return 'degraded'
      if (!refinementStarted || fullMapState === 'loading' || masksPending > 0 || detail.loading || terrain.loading) return 'loading'
      return fullMapState === 'failed' || maskFailed || detail.degraded || terrain.degraded ? 'degraded' : 'ready'
    },
    refineAfterFirstFrame,
    get detailTiles() { return detail.count },
    get terrainTiles() { return terrain.count },
    get detailTransitioning() { return detail.transitioning || terrain.transitioning },
    get eventInfo() { return ready ? archive?.info ?? null : null },
    get eventFailed() { return archiveFailed },
    get bodies() { return celestial.bodies },
    get sunDirection() { return celestial.sunDirection },
    get earthDirection() { return celestial.earthDirection },
    get solarVisibility() { return celestial.solarVisibility },
    get darkAdaptation() { return uniforms.darkAdaptation.value },
    frameWindow: uniforms.frameWindow.value,
    projectLocation(lat: number, lon: number, height: number) {
      if (!ready || !uniforms.portrait.value) return null
      const n = globeNormal(lat, lon, uniforms.greenwich.value)
      const scale = 1 + height / EARTH_RADIUS_KM
      return projectGlobePoint({ x: n.x * scale, y: n.y * scale, z: n.z * scale },
        uniforms.origin.value, uniforms.forwardRay.value, uniforms.rightRay.value, uniforms.upRay.value,
        uniforms.halfFrustum.value, uniforms.aspect.value)
    },
    inspectCentre() {
      if (!ready || !uniforms.portrait.value) return null
      const normal = uniforms.origin.value.clone().normalize()
      const { lat, lon } = geographicPoint(normal, uniforms.greenwich.value)
      const elevation = Math.asin(Math.max(-1, Math.min(1, normal.dot(uniforms.sunlight.value)))) * 180 / Math.PI
      const mask = coverage?.image.data
      const source = mask
        ? dominantSource(lat, lon, coverageAt(lat, lon, mask, haveObservation.toArray()))
        : { slot: 4, blended: false }
      return { lat, lon, elevation, ...source }
    },
    locationPosition(lat: number, lon: number) {
      const n = globeNormal(lat, lon, uniforms.greenwich.value)
      return new Vector3(n.x, n.y, n.z).multiplyScalar(4.25)
    },
    portraitPosition() {
      // Start slightly off the subsolar point so the limb retains its relief.
      const azimuth = solarRightAscension + Math.PI / 2 + 0.24
      return new Vector3().setFromSphericalCoords(12, Math.PI / 2 - solarDeclination - 0.08, azimuth)
    },
    get earthIllumination() { return celestial.earthIllumination },
    directionToBody(id: string) {
      if (id === 'Starlink' && archive?.direction.lengthSq()) {
        return archive.direction.clone().applyQuaternion(inertialToModel)
      }
      return celestial.directionToBody(id, inertialToModel)
    },
    resize(width: number, height: number) {
      viewportHeight = Math.max(height, 1)
      uniforms.aspect.value = width / viewportHeight
    },
    setPlaying(next: boolean) {
      if (playing === next) return
      playing = next
      synchronizeClock()
    },
    setComparison(fraction: number) {
      uniforms.comparisonEdge.value = fraction * 2 - 1
      invalidate()
    },
    setObservation(slot: number, image: ImageBitmap | null) {
      if (image) updateCoverage(slot, image)
      // Retire the partial mosaic only after the completed day replaces it.
      if (!image && slot === 3 && haveObservation.x) {
        releaseObservation(slot)
        invalidate()
        return
      }
      if (!!image !== !!haveObservation.lengthSq()) {
        if (image) material.defines.USE_OBSERVATIONS = 1
        else delete material.defines.USE_OBSERVATIONS
        material.needsUpdate = true
      }
      if (image) {
        const texture = new Texture(image)
        texture.colorSpace = SRGBColorSpace
        texture.wrapS = RepeatWrapping
        texture.anisotropy = 8
        texture.needsUpdate = true
        detail.setEnabled(false)
        releaseObservation(slot)
        observations[slot] = texture
        haveObservation.setComponent(slot, 1)
        uniforms.earthDayTiles.value = observations
      } else {
        releaseAllObservations()
        uniforms.earthDayTiles.value = detail.uniforms.earthDayTiles.value
        detail.setEnabled(detailEnabled)
      }
      invalidate()
    },
    setDetailEnabled(enabled: boolean, native: boolean) {
      detailEnabled = enabled
      terrainEnabled = native
      loadCloudDetail()
      if (!native) terrain.setEnabled(false)
      detail.setEnabled(enabled && !haveObservation.lengthSq())
    },
    setStoryTime(seconds: number) {
      if (options.storyEpoch === undefined || !Number.isFinite(seconds)) return
      displayedSeconds = elapsedBeforeResume = seconds
      invalidate()
    },
    setElapsedSeconds(seconds: number) {
      if (!archive || !Number.isFinite(seconds)) return
      displayedSeconds = Math.max(0, Math.min(archive.durationSeconds, seconds))
      elapsedBeforeResume = displayedSeconds
      resumedAt = null
      synchronizeClock()
      invalidate()
    },
    update(now: number, camera: PerspectiveCamera, portrait: boolean) {
      if (!ready) return
      const liveSeconds = resumedAt === null ? 0 : Math.max(0, now - resumedAt) / 1000
      const limit = archive?.durationSeconds ?? Infinity
      const elapsed = Math.min(limit, elapsedBeforeResume + liveSeconds)
      // Keep all time-dependent GPU values within one turn for float precision.
      const phase = (phaseAtEpoch + ORBIT_MEAN_MOTION_RAD_PER_S * elapsed) % turn
      const phaseCos = Math.cos(phase)
      const phaseSin = Math.sin(phase)
      radial.copy(orbitRadialAtZero).multiplyScalar(phaseCos).addScaledVector(orbitTangentAtZero, phaseSin)
      along.copy(orbitTangentAtZero).multiplyScalar(phaseCos).addScaledVector(orbitRadialAtZero, -phaseSin)
      satelliteKm.copy(radial).multiplyScalar(ORBIT_RADIUS_KM)
      uniforms.origin.value.copy(radial).multiplyScalar(radiusRatio)
      horizonForward.copy(along).multiplyScalar(pitchCos).addScaledVector(radial, -pitchSin)
      horizonUp.crossVectors(crossTrack, horizonForward)
      horizonRight.copy(crossTrack).multiplyScalar(rollCos).addScaledVector(horizonUp, rollSin)
      horizonUp.multiplyScalar(rollCos).addScaledVector(crossTrack, -rollSin)
      viewBasis.makeBasis(horizonRight, horizonUp, horizonForward.negate())
      modelToInertial.setFromRotationMatrix(viewBasis).multiply(inverseReference)
      inertialToModel.copy(modelToInertial).invert()
      uniforms.portrait.value = portrait
      if (portrait) {
        cameraOrientation.copy(camera.quaternion)
        uniforms.origin.value.copy(camera.position).setLength(portraitRadius)
      } else cameraOrientation.copy(modelToInertial).multiply(camera.quaternion)
      const forward = uniforms.forwardRay.value.set(0, 0, -1).applyQuaternion(cameraOrientation)
      const right = uniforms.rightRay.value.set(1, 0, 0).applyQuaternion(cameraOrientation)
      const up = uniforms.upRay.value.set(0, 1, 0).applyQuaternion(cameraOrientation)
      const vertical = portrait
        ? portraitTangent * (camera.position.length() / 12) / (0.84 * Math.min(uniforms.aspect.value, 1))
        : Math.tan(camera.getEffectiveFOV() * Math.PI / 360)
      uniforms.halfFrustum.value = vertical
      uniforms.pixelAngle.value = 2 * vertical / viewportHeight
      uniforms.greenwich.value = (startingGreenwich + earthRotationRate * elapsed) % turn
      const horizontal = vertical * uniforms.aspect.value
      if (refinementStarted) {
        const frame = { origin: uniforms.origin.value, forward, right, up, horizontal, vertical,
          greenwich: uniforms.greenwich.value, now }
        detail.update(frame)
        // The entire disk rarely needs finer samples. Prioritize visible detail
        // after the 4K base is available and stream native terrain on approach.
        terrain.setEnabled(terrainEnabled && fullMapState === 'ready'
          && (!portrait || camera.position.length() <= 7.5 || viewportHeight >= 1800))
        terrain.update(frame)
      }
      celestial.update(elapsed, satelliteKm, inertialToModel, forward, right, up, horizontal, vertical)
      const solarCosine = radial.dot(celestial.inertialSun)
      const adaptation = portrait ? 0 : eclipseAdaptation(solarCosine)
      uniforms.darkAdaptation.value = adaptation
      if (adaptation > 0 && !requestedStars) {
        requestedStars = true
        void import('./orbitalStars.ts').then(({ createOrbitalStars }) => {
          if (disposed) return
          stars = createOrbitalStars(scene, epochMs)
          invalidate()
        }).catch(() => { /* Keep Earth and the ephemeris available offline. */ })
      }
      stars?.update(uniforms.origin.value, modelToInertial, adaptation, camera, viewportHeight, celestial.bodies)
      archive?.update(elapsed, satelliteKm, forward, right, up, horizontal, vertical)
      displayedSeconds = elapsed
      if (elapsed === limit) {
        elapsedBeforeResume = elapsed
        resumedAt = null
      }
    },
    dispose() {
      disposed = true
      document.removeEventListener('visibilitychange', synchronizeClock)
      archive?.dispose()
      stars?.dispose()
      releaseAllObservations()
      detail.dispose()
      terrain.dispose()
      mesh.removeFromParent()
      uniforms.earthMap.value?.dispose()
      uniforms.cloudShape.value.dispose()
      uniforms.nightLights.value?.dispose()
      uniforms.waterMask.value?.dispose()
      material.dispose()
      geometry.dispose()
    },
  }
}
