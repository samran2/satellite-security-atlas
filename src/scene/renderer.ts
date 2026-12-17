import {
  ACESFilmicToneMapping, BufferGeometry, Color, Group,
  Line, LineBasicMaterial, LineDashedMaterial, LineSegments, Mesh, PerspectiveCamera, Raycaster,
  Scene, Spherical, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { Asset, Mission } from '../domain/mission.ts'
import { interfaceAssets } from '../domain/mission.ts'
import type { CameraPose, Layer, Quality, View } from '../domain/navigation.ts'
import { t } from '../i18n.ts'
import { lightSatellite } from './lighting.ts'
import { createOrbitalEarth } from './orbitalEarth.ts'
import { createSatellite } from './satellite.ts'

const homeDirection = new Vector3(0.52, 0.64, 1).normalize()
const detailViews: Record<string, { target: Vector3; direction: Vector3; width: number; height: number } | undefined> = {
  antenna: {
    target: new Vector3(0.09, -0.91, 0.14),
    direction: new Vector3(0.46, -0.52, -1).normalize(),
    width: 2.27,
    height: 1.64,
  },
  optics: {
    target: new Vector3(0.98, 0.02, 0.07),
    direction: new Vector3(0.66, 0.9, 1).normalize(),
    width: 2.75,
    height: 1.42,
  },
  receiver: {
    target: new Vector3(0.026, 0.004, 0.126),
    direction: new Vector3(0.23, 0.37, 1).normalize(),
    width: 1.57,
    height: 1.24,
  },
}
const lineColors = { Komento: 0x7cead9, Telemetria: 0x7ec5ff, Data: 0xb9a7ff, Luottamus: 0xf3cb87, Riippuvuus: 0xa2b4c5 }

interface SceneState { storyClock?: { epoch: number; elapsed: number }; view: View; layer: Layer; assetId?: string; related?: string[]; explosion: number; quality: Quality }
interface SceneEvents { select: (id: string) => void; failure: () => void; ready: () => void }

export class AtlasRenderer {
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(35, 1, 0.08, 110)
  private readonly renderer: WebGLRenderer
  private readonly controls: OrbitControls
  private readonly model: ReturnType<typeof createSatellite>
  private readonly lighting: ReturnType<typeof lightSatellite>
  private readonly earth: ReturnType<typeof createOrbitalEarth>
  private skyTarget: string | null = null
  private framedReplay = false
  private readonly skyAim: HTMLElement | null
  private readonly skyAimLabel: HTMLElement | null
  private backgroundTimer = 0
  private readonly guides = new Group()
  private readonly labels = new Map<string, HTMLButtonElement>()
  private readonly ray = new Raycaster()
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)')
  private readonly resizeObserver: ResizeObserver
  private readonly compass: HTMLElement | null
  private frame = 0
  private rendered = 0
  private stopped = false
  private contextLost = false
  private firstFrame = true
  private autoFit = true
  private cinema: { previous: CameraPose; fitted: boolean; start: number; tracking: boolean } | null = null
  private readonly trackingDirection = new Spherical().setFromVector3(homeDirection)
  private portrait = false
  private capturing = false
  private playing = false
  private pivot: { start: number; from: Vector3; to: Vector3; focusFrom: Vector3; focusTo: Vector3 } | null = null
  private state: SceneState
  private lastDrag: number | null = null
  private pointer: { x: number; y: number; id: number } | null = null
  private activePointers = new Set<number>()
  private width = 1
  private height = 1
  private renderedMeshes: Mesh[] = []

  constructor(private canvas: HTMLCanvasElement, private host: HTMLElement, private mission: Mission, state: SceneState, private events: SceneEvents, starlinkReplay = false) {
    this.state = state
    const context = canvas.getContext('webgl2', { alpha: true, antialias: state.quality !== 'light', powerPreference: 'high-performance' })
    if (!context) throw new Error(t('WebGL2 ei ole käytettävissä.'))
    canvas.dataset.initialQuality = state.quality
    this.renderer = new WebGLRenderer({ canvas, context, alpha: true })
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.19
    this.renderer.shadowMap.autoUpdate = false
    this.model = createSatellite(mission.assets, this.invalidate)
    this.lighting = lightSatellite(this.scene)
    this.skyAim = host.querySelector('[data-sky-aim]')
    this.skyAimLabel = host.querySelector('[data-sky-aim-label]')
    this.earth = createOrbitalEarth(this.scene, this.invalidate, homeDirection, {
      storyEpoch: state.storyClock?.epoch,
      event: starlinkReplay ? 'starlink' : undefined,
      maxAnisotropy: this.renderer.capabilities.getMaxAnisotropy(),
    })
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.minDistance = 1.65
    this.controls.maxDistance = 31
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.14
    this.controls.rotateSpeed = 0.65
    this.controls.zoomSpeed = 0.85
    this.controls.addEventListener('change', this.invalidate)
    this.controls.addEventListener('start', () => { if (!this.cinema) this.cancelPivot() })
    canvas.addEventListener('wheel', this.cancelPivot, { passive: true })
    this.compass = host.querySelector('[data-compass-needle]')
    this.scene.add(this.model.root, this.guides)
    for (const button of host.querySelectorAll<HTMLButtonElement>('[data-scene-pin]')) {
      if (button.dataset.scenePin) this.labels.set(button.dataset.scenePin, button)
    }
    this.resizeObserver = new ResizeObserver(this.resize)
    this.resizeObserver.observe(host)
    this.resize()
    this.setState(state, { immediate: true, focus: true })
    canvas.addEventListener('pointerdown', this.down)
    canvas.addEventListener('pointermove', this.move)
    canvas.addEventListener('pointerup', this.up)
    canvas.addEventListener('pointercancel', this.releasePointer)
    canvas.addEventListener('webglcontextlost', this.lost)
    document.addEventListener('visibilitychange', this.visibility)
    this.motion.addEventListener('change', this.motionChanged)
    this.motionChanged()
  }

  get observationWidth() {
    return this.width < 680 || this.state.quality === 'light' ? 2048 : 4096
  }

  private comparison = 0

  setComparison(fraction: number) {
    this.comparison = fraction
    if (!this.capturing && !this.stopped) this.earth.setComparison(fraction)
  }

  setObservation(slot: number, image: ImageBitmap | null) {
    if (this.stopped || this.contextLost || this.capturing) throw Error('Scene unavailable')
    this.earth.setObservation(slot, image)
    this.canvas.dataset.earthImagery = image || slot === 3 ? 'noaa' : 'archive'
  }

  pose(): CameraPose {
    return { position: this.camera.position.toArray(), target: this.controls.target.toArray() }
  }

  setBackgroundPlaying(playing: boolean) {
    this.playing = playing
    if (!this.capturing) this.earth.setPlaying(playing)
    this.invalidate()
  }

  async saveFrame(size: 8 | 16, signal: AbortSignal, progress: (value: number) => void) {
    if (this.capturing || !this.cinema || !this.earth.ready) throw new Error('Frame unavailable')
    this.capturing = true
    // A PNG is a clean frame of the selected source, without the UI divider.
    this.earth.setComparison(0)
    this.earth.setPlaying(false)
    this.controls.enabled = false
    try {
      const { renderFrame } = await import('./renderFrame.ts')
      signal.throwIfAborted()
      if (this.contextLost || this.stopped) throw new Error('Renderer unavailable')
      const vertical = this.width < this.height
      const width = (vertical ? 540 : 960) * size
      const height = (vertical ? 960 : 540) * size
      const lens = this.camera.clone()
      lens.aspect = width / height
      lens.updateProjectionMatrix()
      return await renderFrame(this.renderer, this.scene, this.camera, this.earth.frameWindow, width, height, signal, progress, async () => {
        this.earth.resize(width, height)
        // Freeze both the orbit and the map residency before the first band.
        // A newly visible tile must not appear halfway down the saved frame.
        const deadline = performance.now() + 30_000
        for (;;) {
          signal.throwIfAborted()
          if (this.contextLost || this.stopped || performance.now() > deadline) throw new Error('Frame unavailable')
          this.earth.update(performance.now(), lens, this.portrait)
          if (this.earth.refinement !== 'loading') return lens
          await new Promise(resolve => setTimeout(resolve, 40))
        }
      })
    } finally {
      this.capturing = false
      if (!this.stopped && !this.contextLost) {
        this.earth.setComparison(this.comparison)
        this.controls.enabled = true
        this.resize()
        this.earth.setPlaying(this.playing)
        this.invalidate()
      }
    }
  }

  setCinema(active: boolean) {
    if (active === Boolean(this.cinema)) return
    if (active) {
      if (this.skyTarget) this.restoreOrbitView()
      this.cinema = { previous: this.pose(), fitted: this.autoFit, start: this.earth.elapsedSeconds, tracking: true }
      this.autoFit = false
      this.pivot = null
    } else if (this.cinema) {
      const { previous, fitted } = this.cinema
      this.setEarthPortrait(false)
      this.cinema = null
      this.autoFit = fitted
      this.setCamera(new Vector3(...previous.position), new Vector3(...previous.target), true)
    }
    this.applyQuality()
    this.invalidate()
  }

  setEarthPortrait(enabled: boolean) {
    if (!this.cinema || enabled === this.portrait) return
    this.portrait = enabled
    this.model.root.visible = !enabled
    this.controls.enablePan = !enabled
    this.resumeTracking()
  }

  private earthOverlay?: () => void

  watchEarth(update: () => void) {
    this.earthOverlay = update
    update()
    return () => { if (this.earthOverlay === update) this.earthOverlay = undefined }
  }

  projectLocation(lat: number, lon: number, height: number) {
    return this.earth.projectLocation(lat, lon, height)
  }

  inspectCentre() {
    return this.portrait && !this.stopped && !this.contextLost ? this.earth.inspectCentre() : null
  }

  centreEarth(lat: number, lon: number) {
    if (!this.portrait || this.capturing || this.stopped) return
    // Clear residual drag velocity before jumping between distant regions.
    this.controls.enableDamping = false
    this.controls.update()
    this.controls.enableDamping = true
    this.setCamera(this.earth.locationPosition(lat, lon), new Vector3(), true)
    this.invalidate()
  }

  resumeTracking() {
    if (!this.cinema) return
    this.cinema.tracking = !this.portrait
    if (this.portrait) this.setCamera(this.earth.portraitPosition(), new Vector3(), true)
    this.cinema.start = this.earth.elapsedSeconds
    this.invalidate()
  }

  private trackSpacecraft() {
    if (!this.cinema?.tracking) return
    // A small excursion around the spacecraft, measured on the same clock as Earth.
    // The camera never spins the vehicle or alters its orbital attitude.
    const time = this.motion.matches ? 0 : this.earth.elapsedSeconds - this.cinema.start
    const azimuth = this.trackingDirection.theta + 0.21 * Math.sin(time * 0.056)
    const polar = this.trackingDirection.phi - 0.14 - 0.064 * Math.sin(time * 0.044)
    // Fit the near corner of the long radar array even at maximum elevation.
    const radius = Math.max(10.61, 14.52 / this.camera.aspect) * (1 - 0.038 * Math.sin(time * 0.073))
    this.controls.target.set(0, -0.53, 0)
    this.camera.position.setFromSphericalCoords(radius, polar, azimuth).add(this.controls.target)
  }

  skySnapshot() {
    return {
      utc: this.earth.epoch.getTime() + this.earth.elapsedSeconds * 1000,
      bodies: this.earth.bodies.map(({ id, visible, occluded }) => ({ id, visible, occluded })),
    }
  }

  replaySnapshot() {
    const info = this.earth.eventInfo
    return {
      info, failed: this.earth.eventFailed || this.contextLost, playing: this.earth.animating,
      seconds: this.earth.elapsedSeconds,
      utc: this.earth.epoch.getTime() + this.earth.elapsedSeconds * 1000,
    }
  }

  restartReplay() {
    if (!this.earth.eventInfo) return
    this.earth.setElapsedSeconds(0)
    this.framedReplay = false
    this.invalidate()
  }

  lookAtBody(id: string, label = id) {
    const body = this.earth.bodies.find(item => item.id === id)
    const direction = this.earth.directionToBody(id)
    if (!direction || (id !== 'Starlink' && (!body || body.occluded))) return
    this.skyTarget = id
    this.autoFit = false
    this.model.root.visible = false
    this.guides.visible = false
    if (this.skyAimLabel) this.skyAimLabel.textContent = label
    for (const label of this.labels.values()) label.hidden = true
    const target = this.controls.target.clone()
    this.setCamera(target.clone().addScaledVector(direction, -12), target, true)
    this.invalidate()
  }

  restoreOrbitView() {
    this.skyTarget = null
    this.camera.fov = 35
    this.camera.updateProjectionMatrix()
    if (this.skyAim) this.skyAim.hidden = true
    this.model.root.visible = true
    this.guides.visible = true
    this.autoFit = true
    this.focus(true)
    this.invalidate()
  }

  setState(state: SceneState, options: { focus?: boolean; pose?: CameraPose; immediate?: boolean } = {}) {
    if (this.skyTarget && (state.view !== this.state.view || state.assetId !== this.state.assetId || state.layer !== this.state.layer || options.focus)) this.restoreOrbitView()
    this.state = state
    if (state.storyClock) this.earth.setStoryTime(state.storyClock.elapsed)
    this.applyQuality()
    this.layoutParts()
    if (this.interiorVisible()) void this.model.loadInterior().then(() => {
      if (!this.stopped) this.layoutParts()
    }).catch(() => this.events.failure())
    if (this.cinema) return
    if (options.pose) {
      this.autoFit = false
      this.setCamera(new Vector3(...options.pose.position), new Vector3(...options.pose.target), true)
    } else if (options.focus) {
      this.autoFit = true
      this.focus(options.immediate ?? false)
    }
    this.invalidate()
  }

  zoom(factor: number) {
    this.cancelPivot()
    const delta = this.camera.position.clone().sub(this.controls.target)
    delta.setLength(Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, delta.length() * factor)))
    this.camera.position.copy(this.controls.target).add(delta)
    this.controls.update()
    this.invalidate()
  }

  orbitHorizVert(horizontal: number, vertical: number) {
    this.cancelPivot()
    const position = new Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target))
    position.theta += horizontal
    position.phi = Math.min(Math.PI - 0.1, Math.max(0.1, position.phi + vertical))
    this.camera.position.setFromSpherical(position).add(this.controls.target)
    this.controls.update()
    this.invalidate()
  }

  dispose() {
    this.stopped = true
    cancelAnimationFrame(this.frame)
    window.clearTimeout(this.backgroundTimer)
    this.resizeObserver.disconnect()
    this.canvas.removeEventListener('wheel', this.cancelPivot)
    this.canvas.removeEventListener('pointerdown', this.down)
    this.canvas.removeEventListener('pointermove', this.move)
    this.canvas.removeEventListener('pointerup', this.up)
    this.canvas.removeEventListener('pointercancel', this.releasePointer)
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    document.removeEventListener('visibilitychange', this.visibility)
    this.motion.removeEventListener('change', this.motionChanged)
    this.controls.dispose()
    this.disposeGuides()
    this.model.dispose()
    this.lighting.dispose()
    this.earth.dispose()
    this.renderer.dispose()
    if (!this.contextLost) this.renderer.forceContextLoss()
    for (const label of this.labels.values()) label.hidden = true
  }

  private resize = () => {
    if (this.capturing) return
    const oldAspect = this.camera.aspect
    this.width = Math.max(this.host.clientWidth, 1)
    this.height = Math.max(this.host.clientHeight, 1)
    this.earth.resize(this.width, this.height)
    this.camera.aspect = this.width / this.height
    this.camera.updateProjectionMatrix()
    this.applyQuality()
    const aspectChange = Math.abs(oldAspect - this.camera.aspect)
    const detail = this.state.view === 'close' && detailViews[this.state.assetId ?? '']
    if (this.autoFit && !this.firstFrame && (detail ? aspectChange > 0.04 : !this.state.assetId && aspectChange > 0.38)) this.focus(true)
    this.invalidate()
  }

  private applyQuality() {
    const quality = this.cinema && this.state.quality !== 'light' ? 'high' : this.state.quality
    const wide = this.width >= 740
    const detail = quality === 'high' || (quality === 'auto' && wide)
    const native = quality !== 'light'
    const capable = this.renderer.capabilities.maxTextureSize >= 4096
    this.earth.setDetailEnabled(capable && detail, capable && native)
    const shadows = quality === 'high' || (quality === 'auto' && this.width >= 600)
    if (this.renderer.shadowMap.enabled !== shadows) {
      this.renderer.shadowMap.enabled = shadows
      this.renderer.shadowMap.needsUpdate = shadows
    }
    const cap = quality === 'light' ? 1 : quality === 'high' ? 2 : this.width < 600 ? 1.55 : 1.65
    // Downsample thin rails and cell traces even on a 1x display, with a bounded pixel budget.
    const sampleScale = quality === 'high' ? Math.min(1.6, Math.sqrt(3200000 / (this.width * this.height))) : 1
    const ratio = Math.min(Math.max(window.devicePixelRatio || 1, sampleScale), cap,
      7680 / Math.max(this.width, this.height), Math.sqrt(7680 * 4320 / (this.width * this.height)))
    if (this.renderer.getPixelRatio() !== ratio) this.renderer.setPixelRatio(ratio)
    if (this.canvas.width !== Math.floor(this.width * ratio) || this.canvas.height !== Math.floor(this.height * ratio)) {
      this.renderer.setSize(this.width, this.height, false)
    }
  }

  private interiorVisible() {
    return this.state.view === 'cutaway' || this.state.view === 'explode' || (this.state.view === 'close' && this.model.parts.get(this.state.assetId ?? '')?.asset.anchor.interior)
  }

  private layoutParts() {
    const { view, assetId, layer, explosion } = this.state
    const cutaway = this.interiorVisible()
    this.lighting.setInspection(Boolean(cutaway))
    this.model.skin.visible = !cutaway || view === 'explode'
    this.model.skin.position.set(0, 0, view === 'explode' ? -1.05 * explosion : 0)
    const links = layer === 'links' && assetId ? interfaceAssets(this.mission, assetId) : []
    const linkIds = new Set(links.flatMap(link => [link.from, link.to]))
    for (const part of this.model.parts.values()) {
      const { id, kind } = part.asset
      part.node.position.copy(part.center).addScaledVector(part.direction, view === 'explode' ? explosion : 0)
      if (kind !== 'Satelliitin osa') {
        part.node.visible = view === 'overview' || id === assetId || linkIds.has(id)
      } else {
        part.node.visible = part.asset.anchor.interior ? Boolean(cutaway) : true
        if (cutaway && view !== 'explode' && (id === 'optics' || id === 'thermal') && id !== assetId) part.node.visible = false
      }
    }
    this.renderer.shadowMap.needsUpdate = true
    this.scene.updateMatrixWorld(true)
    this.renderedMeshes = []
    this.model.root.traverseVisible(object => {
      if (object instanceof Mesh && object.visible) this.renderedMeshes.push(object)
    })
    this.disposeGuides()
    for (const link of links) {
      const from = this.anchor(link.from)
      const to = this.anchor(link.to)
      if (from && to) this.addGuide(from, to, lineColors[link.kind], true)
    }
    const selected = this.model.parts.get(assetId ?? '')
    if (selected) {
      const world = this.anchor(selected.asset.id)
      if (world) {
        this.addReticle(world)
        if (view === 'explode' && selected.direction.lengthSq() > 0) {
          const original = this.model.root.localToWorld(selected.center.clone().add(selected.marker))
          this.addGuide(original, world, 0xf2da9c, false)
        }
      }
    }
    this.invalidate()
  }

  private anchor(id: string) {
    const part = this.model.parts.get(id)
    return part?.node.localToWorld(part.marker.clone())
  }

  private disposeGuides() {
    for (const object of this.guides.children) if (object instanceof Line) {
      object.geometry.dispose()
      object.material.dispose()
    }
    this.guides.clear()
  }

  private addGuide(from: Vector3, to: Vector3, color: number, arrow: boolean) {
    const line = new Line(new BufferGeometry().setFromPoints([from, to]), new LineDashedMaterial({ color, dashSize: 0.13, gapSize: 0.08, opacity: 0.72, transparent: true, depthWrite: false }))
    line.computeLineDistances()
    this.guides.add(line)
    if (!arrow) return
    const dir = to.clone().sub(from).normalize()
    const side = dir.clone().cross(new Vector3(0, 1, 0)).normalize().multiplyScalar(0.085)
    const end = from.clone().lerp(to, 0.8)
    const tail = end.clone().addScaledVector(dir, -0.18)
    this.guides.add(new Line(new BufferGeometry().setFromPoints([tail.clone().add(side), end, tail.sub(side)]), new LineBasicMaterial({ color })))
  }

  private addReticle(at: Vector3) {
    const corners: Vector3[] = []
    for (const x of [-1, 1]) for (const y of [-1, 1]) {
      corners.push(new Vector3(x * 0.15, y * 0.074, 0), new Vector3(x * 0.15, y * 0.15, 0))
      corners.push(new Vector3(x * 0.15, y * 0.15, 0), new Vector3(x * 0.074, y * 0.15, 0))
    }
    const reticle = new LineSegments(new BufferGeometry().setFromPoints(corners), new LineBasicMaterial({ color: new Color('#a0ffeb'), depthTest: false, transparent: true, opacity: 0.85 }))
    reticle.position.copy(at)
    reticle.name = 'reticle'
    this.guides.add(reticle)
  }

  private focus(immediate: boolean) {
    const { view, assetId } = this.state
    const part = this.model.parts.get(assetId ?? '')
    const detail = view === 'close' && detailViews[assetId ?? '']
    if (detail && part?.asset.kind === 'Satelliitin osa') {
      const target = part.node.localToWorld(detail.target.clone())
      const frameHeight = Math.max(detail.height, detail.width / this.camera.aspect)
      const distance = Math.max(this.controls.minDistance, frameHeight / (2 * Math.tan(this.camera.fov * Math.PI / 360)))
      this.setCamera(detail.direction.clone().multiplyScalar(distance).add(target), target, immediate)
      return
    }
    const targetX = view === 'exterior' && !part && this.camera.aspect < 0.92 ? -0.44 : 0.39
    const target = new Vector3(targetX, view === 'overview' ? -0.4 : 0.1, 0)
    let distance = Math.max(11.45, 14.15 / this.camera.aspect)
    if (view === 'overview') distance *= 1.22
    if (view === 'explode') distance *= 1.13
    if (view === 'cutaway') distance *= part ? 0.88 : 0.95
    if (part && part.asset.kind !== 'Satelliitin osa') {
      target.lerp(part.node.getWorldPosition(new Vector3()), 0.48)
      distance *= 1.14
    } else if (part && view !== 'overview' && view !== 'explode') {
      const center = part.node.getWorldPosition(new Vector3())
      if (view === 'close') {
        target.copy(center)
        distance = part.asset.id === 'wings' ? distance : Math.max(2.85, 3.15 / this.camera.aspect)
      } else {
        target.lerp(center, 0.58)
        if (view !== 'cutaway') distance *= 0.9
      }
    }
    let direction = homeDirection
    if (view === 'cutaway') direction = new Vector3(0.27, 0.44, 1).normalize()
    if (view === 'close' && part?.asset.anchor.interior) direction = new Vector3(0.1, 0.24, 1).normalize()
    this.setCamera(direction.clone().multiplyScalar(distance).add(target), target, immediate)
  }

  private setCamera(position: Vector3, target: Vector3, immediate: boolean) {
    if (immediate || this.firstFrame || this.motion.matches) {
      this.pivot = null
      this.camera.position.copy(position)
      this.controls.target.copy(target)
      this.controls.update()
      return
    }
    this.pivot = { start: performance.now(), from: this.camera.position.clone(), to: position, focusFrom: this.controls.target.clone(), focusTo: target }
    this.canvas.dataset.cameraMotion = 'moving'
  }

  private cancelPivot = () => {
    this.pivot = null
    this.autoFit = false
    if (this.cinema) this.cinema.tracking = false
  }

  private invalidate = () => {
    if (!this.frame && !this.stopped && !this.contextLost && !document.hidden) this.frame = requestAnimationFrame(this.draw)
  }

  private draw = (t: number) => {
    this.frame = 0
    if (this.stopped || document.hidden || this.capturing) return
    if (this.pivot) {
      const step = Math.min(1, (t - this.pivot.start) / 490)
      const weight = 1 - (1 - Math.max(0, step)) ** 3
      this.camera.position.lerpVectors(this.pivot.from, this.pivot.to, weight)
      this.controls.target.lerpVectors(this.pivot.focusFrom, this.pivot.focusTo, weight)
      if (step === 1) this.pivot = null
      else this.invalidate()
    }
    this.trackSpacecraft()
    this.controls.update()
    this.guides.getObjectByName('reticle')?.quaternion.copy(this.camera.quaternion)
    if (this.skyTarget) {
      const base = this.skyTarget === 'Starlink' ? 16 : 35
      const fov = 360 / Math.PI * Math.atan(Math.tan(base * Math.PI / 360) * this.controls.getDistance() / 12)
      if (Math.abs(fov - this.camera.fov) > 0.001) {
        this.camera.fov = fov
        this.camera.updateProjectionMatrix()
      }
    }
    this.earth.update(t, this.camera, this.portrait)
    if (this.portrait) this.earthOverlay?.()
    this.canvas.dataset.cameraSubject = this.portrait ? 'earth' : this.skyTarget ?? 'spacecraft'
    this.renderer.toneMappingExposure = this.interiorVisible() ? 1.19 : 1.19 * (1 + 6 * this.earth.darkAdaptation)
    if (this.earth.eventInfo && !this.framedReplay) {
      this.framedReplay = true
      this.lookAtBody('Starlink')
    }
    if (this.skyTarget && this.skyAim) {
      const direction = this.earth.directionToBody(this.skyTarget)
      const point = direction?.multiplyScalar(5).add(this.camera.position).project(this.camera)
      const visible = this.skyTarget === 'Starlink' || this.earth.bodies.some(body => body.id === this.skyTarget && !body.occluded)
      this.skyAim.hidden = this.skyTarget === 'Starlink' || !point || !visible || point.z > 1 || point.z < -1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1
      if (!this.skyAim.hidden && point) {
        this.skyAim.style.left = `${(point.x + 1) * 50}%`
        this.skyAim.style.top = `${(1 - point.y) * 50}%`
      }
    }
    if (this.earth.ready && this.lighting.setOrbitLight(this.earth.sunDirection, this.earth.earthDirection, this.earth.solarVisibility)) this.renderer.shadowMap.needsUpdate = true
    if (!this.skyTarget && !this.cinema) this.updateLabels()
    if (this.compass) this.compass.style.transform = `rotate(${Math.round(-this.controls.getAzimuthalAngle() * 180 / Math.PI)}deg)`
    this.renderer.render(this.scene, this.camera)
    if (this.earth.ready && !this.canvas.dataset.earthBaseReadyAt) {
      this.canvas.dataset.earthBaseReadyAt = String(performance.now())
    } else if (!this.earth.ready && this.canvas.dataset.earthBaseReadyAt) {
      delete this.canvas.dataset.earthBaseReadyAt
    }
    this.earth.refineAfterFirstFrame()
    this.canvas.dataset.cameraMotion = this.pivot ? 'moving' : this.cinema?.tracking && this.earth.animating && !this.motion.matches ? 'tracking' : 'idle'
    this.canvas.dataset.earthState = this.earth.ready ? 'ready' : 'fallback'
    this.canvas.dataset.earthRefinement = this.earth.refinement
    this.canvas.dataset.earthDetailTiles = String(this.earth.detailTiles)
    this.canvas.dataset.earthTerrainTiles = String(this.earth.terrainTiles)
    this.canvas.dataset.orbitSeconds = this.earth.elapsedSeconds.toFixed(3)
    this.canvas.dataset.frameCount = String(++this.rendered)
    this.canvas.dataset.drawCalls = String(this.renderer.info.render.calls)
    this.canvas.dataset.triangles = String(this.renderer.info.render.triangles)
    if (this.lastDrag !== null) {
      this.canvas.dataset.dragDelay = String(Math.max(0, performance.now() - this.lastDrag))
      this.canvas.dataset.dragFrame = String(this.rendered)
      this.lastDrag = null
    }
    if (this.firstFrame) {
      this.firstFrame = false
      this.events.ready()
    }
    // Orbital motion is slow. Draw it at 24 Hz while idle, with full-rate input and camera transitions.
    window.clearTimeout(this.backgroundTimer)
    if ((this.earth.animating || this.earth.detailTransitioning) && !this.frame) this.backgroundTimer = window.setTimeout(this.invalidate, 1000 / 24)
  }

  private updateLabels() {
    const { assetId, view, layer, related } = this.state
    const links = layer === 'links' && assetId ? interfaceAssets(this.mission, assetId) : []
    const defaultPins = this.mission.assets.filter(asset => asset.defaultPin).map(asset => asset.id)
    const candidates = assetId
      ? [assetId, ...links.flatMap(link => [link.from, link.to]), ...(related ?? []), ...(view === 'cutaway' ? ['receiver', 'flight', 'power', 'payload'] : [])]
      : view === 'overview' ? ['antenna', 'ground', 'backup', 'mcc', 'customer'] : view === 'cutaway' ? ['receiver', 'flight', 'power', 'payload'] : ['antenna', 'optics', ...defaultPins].filter(id => defaultPins.includes(id))
    const active = new Set<string>()
    const used: { x: number; y: number }[] = []
    for (const id of new Set(candidates)) {
      if (active.size >= 5) break
      const part = this.model.parts.get(id)
      const button = this.labels.get(id)
      const world = this.anchor(id)
      if (!button || !world || !part?.node.visible) continue
      const position = world.clone().project(this.camera)
      const x = (1 + position.x) * this.width * 0.5
      const y = (1 - position.y) * this.height * 0.5
      if (position.z < -1 || position.z > 1 || x < 42 || x > this.width - 30 || y < 72 || y > this.height - 70) continue
      if (used.some(point => Math.abs(point.x - x) < 154 && Math.abs(point.y - y) < 44)) continue
      if (id !== assetId && this.occluded(part.asset, world)) continue
      active.add(id)
      used.push({ x, y })
      button.dataset.side = x > this.width - 185 ? 'left' : 'right'
      button.style.setProperty('--pin-x', `${Math.round(x)}px`)
      button.style.setProperty('--pin-y', `${Math.round(y)}px`)
      button.hidden = false
    }
    for (const [id, label] of this.labels) if (!active.has(id)) label.hidden = true
  }

  private occluded(asset: Asset, point: Vector3) {
    const toward = point.clone().sub(this.camera.position)
    const distance = toward.length()
    this.ray.set(this.camera.position, toward.normalize())
    return this.ray.intersectObjects(this.renderedMeshes, false).some(hit => hit.distance < distance - 0.11 && this.owner(hit.object) !== asset.id)
  }

  private owner(object: { userData: Record<string, unknown>; parent: typeof object | null }): string | undefined {
    for (let node: typeof object | null = object; node; node = node.parent) if (typeof node.userData.assetId === 'string') return node.userData.assetId
    return undefined
  }

  private down = (event: PointerEvent) => {
    this.activePointers.add(event.pointerId)
    this.pointer = this.activePointers.size === 1 && event.button === 0 ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null
  }

  private move = (event: PointerEvent) => {
    if (event.buttons || this.activePointers.size) this.lastDrag = event.timeStamp
    if (this.pointer && Math.hypot(event.clientX - this.pointer.x, event.clientY - this.pointer.y) > 5) this.pointer = null
    if (this.cinema && !this.pointer && this.activePointers.size) this.cancelPivot()
  }

  private releasePointer = (event: PointerEvent) => {
    this.activePointers.delete(event.pointerId)
    this.pointer = null
  }

  private up = (event: PointerEvent) => {
    const shouldPick = this.pointer?.id === event.pointerId && this.activePointers.size === 1
    this.releasePointer(event)
    if (!shouldPick || this.skyTarget || this.cinema) return
    const bounds = this.canvas.getBoundingClientRect()
    this.ray.setFromCamera(new Vector2((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1), this.camera)
    const surfaces = this.ray.intersectObjects(this.renderedMeshes, false)
    const volumes = [...this.model.parts.values()].filter(part => part.node.visible && !['bus', 'wings', 'optics'].includes(part.asset.id)).map(part => part.hit)
    const volume = this.ray.intersectObjects(volumes, false)[0]
    const surface = surfaces[0]
    const hit = volume && (!surface || volume.distance + 0.18 < surface.distance) ? volume : surface
    const id = hit && this.owner(hit.object)
    if (id) this.events.select(id)
  }

  private visibility = () => {
    if (document.hidden) {
      window.clearTimeout(this.backgroundTimer)
      cancelAnimationFrame(this.frame)
      this.frame = 0
    } else this.invalidate()
  }

  private lost = (event: Event) => {
    event.preventDefault()
    this.contextLost = true
    cancelAnimationFrame(this.frame)
    this.frame = 0
    this.events.failure()
  }

  private motionChanged = () => {
    this.controls.enableDamping = !this.motion.matches
    if (this.motion.matches && this.pivot) this.setCamera(this.pivot.to, this.pivot.focusTo, true)
    this.invalidate()
  }
}
