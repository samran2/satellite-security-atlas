import {
  ACESFilmicToneMapping, BufferGeometry, Group, InstancedMesh, Material, Mesh, PCFShadowMap,
  PerspectiveCamera, Raycaster, Scene, Texture, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { stationParts } from '../domain/navigation.ts'
import type { StationId, StationPart } from '../domain/navigation.ts'
import { createGroundDish } from './groundDish.ts'
import { createGroundFacility } from './groundFacility.ts'
import { createGroundLandscape } from './groundLandscape.ts'
import { perimeter, stationLight } from './stationWeather.ts'
import type { observeCircularOrbit } from './circularOrbit.ts'

type Vec = [number, number, number]
const locations: Record<StationPart, { base: Vec; pin: Vec; offset: Vec }> = {
  tracking: { base: [-5, 0, 2], pin: [-5, 8.35, 2], offset: [9, 3.7, 24] },
  standby: { base: [-18, 0, -13], pin: [-18, 5.1, -13], offset: [-10, 4, 14] },
  operations: { base: [10, 0, -7], pin: [10, 2.8, -4], offset: [-8.8, 3.9, 16] },
  power: { base: [12, 0, 2], pin: [12, 1.6, 2], offset: [6.8, 3.1, 8.4] },
  radome: { base: [0, 0, -17], pin: [0, 4.1, -17], offset: [9.5, 2.4, 11] },
}

interface Options {
  canvas: HTMLCanvasElement
  site: StationId
  labels: Map<StationPart, HTMLButtonElement>
  sample: (now: number) => ReturnType<typeof observeCircularOrbit>
  playing: () => boolean
  pick: (id: StationPart) => void
  fail: () => void
}

export function createGroundView({ canvas, site, labels, sample, playing, pick, fail }: Options) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const small = canvas.clientWidth < 650
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.91
  const scene = new Scene()
  const camera = new PerspectiveCamera(38, 1, 0.25, 6800)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.minPolarAngle = 0.16
  controls.maxPolarAngle = Math.PI / 2 - 0.025
  controls.minDistance = 7
  controls.maxDistance = 110
  controls.zoomSpeed = 0.76
  controls.rotateSpeed = 0.58
  const sun = stationLight(scene, site, small)
  const tracking = createGroundDish()
  const standby = createGroundDish()
  standby.root.scale.setScalar(8 / 13)
  standby.point(0.57, 0.52)
  const groups: Record<StationPart, Group> = {
    ...createGroundFacility(site), tracking: tracking.root, standby: standby.root,
  }
  scene.add(createGroundLandscape(site), perimeter())
  for (const id of stationParts) {
    groups[id].position.set(...locations[id].base)
    groups[id].userData.stationPart = id
    scene.add(groups[id])
  }
  let alive = true
  let frame = 0
  let lastShadow = -Infinity
  let lastPaint = -Infinity
  let subject: StationPart | null = null
  let flying: { start: number; eye: Vector3; target: Vector3; endEye: Vector3; endTarget: Vector3 } | null = null
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const projected = new Vector3()
  const ray = new Raycaster()
  const mouse = new Vector2()
  const objects = Object.values(groups)
  let down: { x: number; y: number; id: number } | null = null

  function pointerStart(event: PointerEvent) {
    down = event.isPrimary && event.button === 0 ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null
  }
  function pointerEnd(event: PointerEvent) {
    const begin = down
    down = null
    if (!begin || event.pointerId !== begin.id || Math.hypot(event.clientX - begin.x, event.clientY - begin.y) > 5) return
    const rect = canvas.getBoundingClientRect()
    mouse.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2)
    ray.setFromCamera(mouse, camera)
    const hit = ray.intersectObjects(objects, true)[0]?.object
    for (let node = hit; node; node = node.parent!) {
      if (node.userData.stationPart) {
        pick(node.userData.stationPart)
        break
      }
    }
  }
  function positionLabels() {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    const shown: [number, number][] = []
    for (const id of stationParts) {
      const pin = labels.get(id)
      if (!pin) continue
      projected.set(...locations[id].pin).project(camera)
      const x = (projected.x + 1) * width / 2
      const y = (1 - projected.y) * height / 2
      pin.hidden = projected.z > 1 || projected.z < -1 || x < 20 || y < 64 || x > width - 20 || y > height - 90
        || shown.some(([a, b]) => Math.hypot(a - x, b - y) < 38)
      if (pin.hidden) continue
      shown.push([x, y])
      pin.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0) translate(-50%,-50%)`
    }
  }
  function wake() {
    if (alive && !frame && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function draw(now: number) {
    frame = 0
    if (!alive || document.hidden) return
    if (flying) {
      const mix = motion.matches ? 1 : Math.min(1, Math.max(0, (now - flying.start) / 760))
      const weight = mix * mix * (3 - 2 * mix)
      camera.position.lerpVectors(flying.eye, flying.endEye, weight)
      controls.target.lerpVectors(flying.target, flying.endTarget, weight)
      controls.update()
      if (mix === 1) flying = null
    }
    const pass = sample(now)
    tracking.point(pass.azimuthDeg * Math.PI / 180, pass.elevationDeg * Math.PI / 180)
    if (now - lastShadow > 120 || !playing()) {
      renderer.shadowMap.needsUpdate = true
      lastShadow = now
    }
    renderer.render(scene, camera)
    positionLabels()
    canvas.dataset.groundDraws = String(renderer.info.render.calls)
    canvas.dataset.groundTriangles = String(renderer.info.render.triangles)
    canvas.dataset.groundCamera = flying ? 'moving' : 'idle'
    lastPaint = now
    if (flying) wake()
  }
  // Tracking is slow. Drawing only when needed keeps the paused scene idle.
  const ticker = window.setInterval(() => {
    if (playing() && performance.now() - lastPaint > 28) wake()
  }, 33)

  function focus(id: StationPart | null, immediate = false) {
    subject = id
    const target = new Vector3(...(id ? locations[id].pin : [-1.2, 6.9, -2] as Vec))
    const offset = new Vector3(...(id ? locations[id].offset : [-1.4, 6.6, 44] as Vec))
    const fit = id ? 1.14 : 1.24
    if (camera.aspect < fit) offset.multiplyScalar(Math.min(2.35, fit / camera.aspect))
    const eye = target.clone().add(offset)
    if (immediate || motion.matches) {
      flying = null
      camera.position.copy(eye)
      controls.target.copy(target)
      controls.update()
    } else {
      flying = { start: performance.now(), eye: camera.position.clone(), target: controls.target.clone(), endEye: eye, endTarget: target }
    }
    wake()
  }
  function manual() {
    flying = null
    subject = null
  }
  function zoom(scale: number) {
    manual()
    const delta = camera.position.clone().sub(controls.target)
    camera.position.copy(controls.target).add(delta.multiplyScalar(scale))
    controls.update()
    wake()
  }
  function keyboard(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const angle = 0.105
    if (event.key === 'Home') focus(null)
    else if (event.key === '+' || event.key === '=') zoom(0.82)
    else if (event.key === '-') zoom(1.22)
    else if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) {
      manual()
      const a = controls.getAzimuthalAngle() + (event.key === 'ArrowLeft' ? -angle : event.key === 'ArrowRight' ? angle : 0)
      const p = controls.getPolarAngle() + (event.key === 'ArrowUp' ? -angle : event.key === 'ArrowDown' ? angle : 0)
      camera.position.setFromSphericalCoords(controls.getDistance(), p, a).add(controls.target)
      controls.update()
      wake()
    } else return
    event.preventDefault()
  }
  function resize() {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight)
    const previous = camera.aspect
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(2, Math.max(window.devicePixelRatio || 1, 1.25), Math.sqrt(5000000 / (w * h))))
    renderer.setSize(w, h, false)
    if (Math.abs(previous - camera.aspect) > 0.25) focus(subject, true)
    wake()
  }
  function lost(event: Event) { event.preventDefault(); fail() }
  controls.addEventListener('change', wake)
  controls.addEventListener('start', manual)
  canvas.addEventListener('pointerdown', pointerStart)
  canvas.addEventListener('pointerup', pointerEnd)
  canvas.addEventListener('keydown', keyboard)
  canvas.addEventListener('webglcontextlost', lost)
  document.addEventListener('visibilitychange', wake)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  focus(null, true)
  return {
    wake, focus, zoom,
    dispose() {
      alive = false
      cancelAnimationFrame(frame)
      window.clearInterval(ticker)
      observer.disconnect()
      canvas.removeEventListener('pointerdown', pointerStart)
      canvas.removeEventListener('pointerup', pointerEnd)
      canvas.removeEventListener('keydown', keyboard)
      canvas.removeEventListener('webglcontextlost', lost)
      document.removeEventListener('visibilitychange', wake)
      controls.dispose()
      sun.shadow.dispose()
      const materials = new Set<Material>()
      const geometries = new Set<BufferGeometry>()
      scene.traverse(node => {
        if (!(node instanceof Mesh)) return
        geometries.add(node.geometry)
        if (node instanceof InstancedMesh) node.dispose()
        for (const m of Array.isArray(node.material) ? node.material : [node.material]) materials.add(m)
      })
      for (const g of geometries) g.dispose()
      const textures = new Set<Texture>()
      for (const m of materials) {
        for (const prop of Object.values(m)) if (prop instanceof Texture) textures.add(prop)
        m.dispose()
      }
      for (const map of textures) map.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
