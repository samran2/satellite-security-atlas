export const DEVICE_TEST_DURATION_MS = 10_000
const MAX_MOVEMENT_GAP_MS = 1_000
// The task asks for a quarter-width sweep. Allow half of that span in
// each direction for a hand-drawn gesture, measured in CSS pixels.
const MIN_SWEEP = 1 / 8

export interface DeviceMeasurementResult {
  durationMs: number
  framesObserved: number
  medianFps: number
  frameP95Ms: number
  dragP95Ms: number
  drawCallsP95: number
  trianglesP95: number
  dragSamples: number
  maxDragGapMs: number
  sweepFraction: number
}

export type DeviceMeasurementOutcome =
  | { status: 'completed'; result: DeviceMeasurementResult }
  | { status: 'interrupted' | 'insufficient-movement' | 'earth-degraded' }

function axisSweep(start: number) {
  let low = start
  let high = start
  let forward = 0
  let backward = 0
  return (position: number) => {
    low = Math.min(low, position)
    high = Math.max(high, position)
    forward = Math.max(forward, position - low)
    backward = Math.max(backward, high - position)
    return Math.min(forward, backward)
  }
}

function nearestRank(values: number[], fraction: number) {
  const sorted = values.slice().sort((a, b) => a - b)
  return sorted[Math.ceil(sorted.length * fraction) - 1]
}

function addSample(samples: number[], value: string | undefined) {
  if (!value) return false
  const number = Number(value)
  if (!Number.isFinite(number) || number < 0) return false
  samples.push(number)
  return true
}

export function armDeviceMeasurement(
  canvas: HTMLCanvasElement,
  onStart: () => void,
  onFinish: (outcome: DeviceMeasurementOutcome) => void,
  unchanged: () => boolean = () => true,
): () => void {
  const doc = canvas.ownerDocument
  const view = doc.defaultView
  if (!view) throw new Error('A browser window is required for device measurements.')

  const listeners = new AbortController()
  const { signal } = listeners
  const pointerOptions = { signal, capture: true, passive: true }
  let frameRequest: number | undefined

  const dispose = () => {
    listeners.abort()
    if (frameRequest !== undefined) view.cancelAnimationFrame(frameRequest)
  }

  function finish(outcome: DeviceMeasurementOutcome) {
    if (signal.aborted) return
    dispose()
    onFinish(outcome)
  }

  const interrupt = () => finish({ status: 'interrupted' })

  canvas.addEventListener('webglcontextlost', interrupt, { signal })
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) interrupt() }, { signal })
  view.addEventListener('blur', interrupt, { signal })
  view.addEventListener('pagehide', interrupt, { signal })
  const start = (event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0 || doc.hidden) return
    canvas.removeEventListener('pointerdown', start, true)

    const pointerId = event.pointerId
    const startedAt = view.performance.now()
    const { width, height, dataset } = canvas
    const frameTimes: number[] = []
    const dragDelays: number[] = []
    const drawCalls: number[] = []
    const triangles: number[] = []
    let lastFrame = dataset.frameCount
    let lastDragFrame = dataset.dragFrame
    let lastFrameAt: number | undefined
    let lastMovementAt = startedAt
    let longestGap = 0
    const horizontal = axisSweep(event.clientX)
    const vertical = axisSweep(event.clientY)
    const cssWidth = canvas.clientWidth
    let sweep = 0
    let x = event.clientX
    let y = event.clientY
    let lastX = x
    let lastY = y
    canvas.addEventListener('pointermove', move => {
      if (move.pointerId !== pointerId) return
      x = move.clientX
      y = move.clientY
    }, pointerOptions)

    function validScene() {
      if (dataset.earthRefinement === 'degraded' || dataset.earthState === 'fallback') {
        finish({ status: 'earth-degraded' })
        return false
      }
      if (doc.hidden || width !== canvas.width || height !== canvas.height || !unchanged()) {
        interrupt()
        return false
      }
      return true
    }

    function complete(now: number) {
      if (!validScene()) return
      longestGap = Math.max(longestGap, now - lastMovementAt)
      if (longestGap > MAX_MOVEMENT_GAP_MS || !(cssWidth > 0 && sweep >= cssWidth * MIN_SWEEP)
        || !frameTimes.length || !dragDelays.length || !drawCalls.length || !triangles.length) {
        finish({ status: 'insufficient-movement' })
        return
      }

      finish({
        status: 'completed',
        result: {
          durationMs: Math.round(now - startedAt),
          framesObserved: frameTimes.length,
          medianFps: 1000 / nearestRank(frameTimes, 0.5),
          frameP95Ms: nearestRank(frameTimes, 0.95),
          dragP95Ms: nearestRank(dragDelays, 0.95),
          drawCallsP95: nearestRank(drawCalls, 0.95),
          trianglesP95: nearestRank(triangles, 0.95),
          dragSamples: dragDelays.length,
          maxDragGapMs: Math.round(longestGap),
          sweepFraction: sweep / cssWidth,
        },
      })
    }

    const collect = (now: number) => {
      frameRequest = undefined
      if (!validScene()) return
      if (dataset.frameCount && dataset.frameCount !== lastFrame) {
        if (lastFrameAt !== undefined && now > lastFrameAt) frameTimes.push(now - lastFrameAt)
        lastFrame = dataset.frameCount
        lastFrameAt = now
        addSample(drawCalls, dataset.drawCalls)
        addSample(triangles, dataset.triangles)
      }
      if (dataset.dragFrame && dataset.dragFrame !== lastDragFrame) {
        lastDragFrame = dataset.dragFrame
        if ((x !== lastX || y !== lastY) && addSample(dragDelays, dataset.dragDelay)) {
          sweep = Math.max(horizontal(x), vertical(y))
          lastX = x
          lastY = y
          longestGap = Math.max(longestGap, now - lastMovementAt)
          lastMovementAt = now
        }
      }
      if (now - startedAt >= DEVICE_TEST_DURATION_MS) complete(now)
      else frameRequest = view.requestAnimationFrame(collect)
    }

    view.addEventListener('pointerup', released => {
      if (released.pointerId !== pointerId) return
      const now = view.performance.now()
      if (now - startedAt >= DEVICE_TEST_DURATION_MS) complete(now)
      else interrupt()
    }, pointerOptions)
    view.addEventListener('pointercancel', cancelled => {
      if (cancelled.pointerId === pointerId) interrupt()
    }, pointerOptions)
    view.addEventListener('pointerdown', additional => {
      if (additional.pointerId !== pointerId) interrupt()
    }, pointerOptions)
    view.addEventListener('resize', interrupt, { signal })
    onStart()
    if (!signal.aborted) frameRequest = view.requestAnimationFrame(collect)
  }
  canvas.addEventListener('pointerdown', start, pointerOptions)

  return dispose
}
