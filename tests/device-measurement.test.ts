import assert from 'node:assert/strict'
import test from 'node:test'
import { armDeviceMeasurement, DEVICE_TEST_DURATION_MS } from '../src/ui/deviceMeasurement.ts'
import type { DeviceMeasurementOutcome } from '../src/ui/deviceMeasurement.ts'

class TestWindow extends EventTarget {
  private now = 0
  private nextFrame = 0
  private callbacks = new Map<number, FrameRequestCallback>()
  readonly performance = { now: () => this.now }

  requestAnimationFrame(callback: FrameRequestCallback) {
    const frame = ++this.nextFrame
    this.callbacks.set(frame, callback)
    return frame
  }

  cancelAnimationFrame(frame: number) {
    this.callbacks.delete(frame)
  }

  step(ms: number) {
    this.now += ms
    const callbacks = [...this.callbacks.values()]
    this.callbacks.clear()
    callbacks.forEach(callback => callback(this.now))
  }
}

function fixture() {
  const view = new TestWindow()
  const doc = Object.assign(new EventTarget(), { defaultView: view, hidden: false })
  const dataset: DOMStringMap = { drawCalls: '43', triangles: '17792', earthState: 'ready', earthRefinement: 'ready' }
  const target = Object.assign(new EventTarget(), { ownerDocument: doc, dataset, width: 800, height: 1000, clientWidth: 400 })
  const outcomes: DeviceMeasurementOutcome[] = []
  let starts = 0
  let frameCount = 0

  function arm(unchanged?: () => boolean) {
    return armDeviceMeasurement(target as unknown as HTMLCanvasElement, () => { starts++ }, outcome => outcomes.push(outcome), unchanged)
  }
  function pointer(type: string, receiver: EventTarget = target, overrides: Partial<PointerEvent> = {}) {
    receiver.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, button: 0, isPrimary: true, clientX: 200, clientY: 250, ...overrides }))
  }
  function render(moved = true, clientX = 200 + 48 * Math.sin(frameCount / 5), pointerId = 1) {
    dataset.frameCount = String(++frameCount)
    if (moved) {
      pointer('pointermove', target, { clientX, pointerId })
      dataset.dragFrame = dataset.frameCount
      dataset.dragDelay = '11.5'
    }
    view.step(100)
  }

  return { arm, pointer, render, outcomes, target, doc, view, started: () => starts }
}

test('a ten-second primary drag reports measured frames, timing, and render counts exactly once', () => {
  const run = fixture()
  run.arm()
  run.pointer('pointerdown', run.target, { button: 2 })
  run.pointer('pointerdown', run.target, { isPrimary: false })
  assert.equal(run.started(), 0)
  run.pointer('pointerdown')
  assert.equal(run.started(), 1)

  for (let ms = 0; ms < DEVICE_TEST_DURATION_MS; ms += 100) run.render(true, ms % 200 === 0 ? 150 : 250)
  run.pointer('pointerup', run.view)

  assert.deepEqual(run.outcomes, [{
    status: 'completed',
    result: { durationMs: 10_000, framesObserved: 99, medianFps: 10, frameP95Ms: 100, dragP95Ms: 11.5, drawCallsP95: 43, trianglesP95: 17792,
      dragSamples: 100, maxDragGapMs: 100, sweepFraction: 0.25 },
  }])
})

test('changing the render settings invalidates a run even when the canvas size stays the same', () => {
  const run = fixture()
  let unchanged = true
  run.arm(() => unchanged)
  run.pointer('pointerdown')
  run.render()
  unchanged = false
  run.render()
  assert.deepEqual(run.outcomes, [{ status: 'interrupted' }])
})

test('a steady stream of small, one-way, sparse or unrelated pointer movements is not a camera sweep', () => {
  for (const kind of ['jitter', 'one-way', 'sparse', 'unrelated']) {
    const run = fixture()
    run.arm()
    run.pointer('pointerdown')
    for (let i = 0; i < 100; i++) {
      const x = kind === 'jitter' ? 200 + (i % 2) : kind === 'one-way' ? 200 + i : undefined
      run.render(kind !== 'sparse' || i % 20 === 9, x, kind === 'unrelated' ? 2 : 1)
    }
    assert.deepEqual(run.outcomes, [{ status: 'insufficient-movement' }], kind)
  }
})

test('a tile can load during a drag but degraded imagery invalidates the run even if it recovers', () => {
  for (const state of ['loading', 'degraded']) {
    const run = fixture()
    run.arm()
    run.pointer('pointerdown')
    for (let i = 0; i < 100; i++) {
      run.target.dataset.earthRefinement = i === 52 ? state : 'ready'
      run.render()
    }
    assert.equal(run.outcomes.length, 1)
    assert.equal(run.outcomes[0]?.status, state === 'loading' ? 'completed' : 'earth-degraded')
  }
})

test('a prolonged break in rendered drag motion invalidates a run even when motion resumes', () => {
  const run = fixture()
  run.arm()
  run.pointer('pointerdown')
  for (let ms = 0; ms < DEVICE_TEST_DURATION_MS; ms += 100) run.render(ms < 3500 || ms > 5600)
  assert.deepEqual(run.outcomes, [{ status: 'insufficient-movement' }])
})

test('early release, cancellation, a second pointer, and scene interruptions all discard measurements', () => {
  const cases: Array<(run: ReturnType<typeof fixture>) => void> = [
    run => run.pointer('pointerup', run.view),
    run => run.pointer('pointercancel', run.view),
    run => run.pointer('pointerdown', run.view, { pointerId: 2, isPrimary: false }),
    run => run.view.dispatchEvent(new Event('resize')),
    run => { run.target.width++; run.render() },
    run => run.view.dispatchEvent(new Event('blur')),
    run => run.target.dispatchEvent(new Event('webglcontextlost')),
    run => { run.doc.hidden = true; run.doc.dispatchEvent(new Event('visibilitychange')) },
  ]

  for (const interrupt of cases) {
    const run = fixture()
    run.arm()
    run.pointer('pointerdown')
    run.render()
    interrupt(run)
    run.render()
    assert.deepEqual(run.outcomes, [{ status: 'interrupted' }])
  }
})

test('teardown discards an active run silently and allows a fresh run on the same canvas', () => {
  const run = fixture()
  const teardown = run.arm()
  run.pointer('pointerdown')
  run.render()
  teardown()
  run.pointer('pointerup', run.view)
  assert.equal(run.outcomes.length, 0)

  run.arm()
  run.pointer('pointerdown')
  assert.equal(run.started(), 2)
  for (let ms = 0; ms < DEVICE_TEST_DURATION_MS; ms += 100) run.render()
  assert.equal(run.outcomes.length, 1)
  assert.equal(run.outcomes[0]?.status, 'completed')
})
