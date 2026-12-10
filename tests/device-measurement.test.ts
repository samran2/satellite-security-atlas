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
  const dataset: DOMStringMap = { drawCalls: '43', triangles: '17792' }
  const target = Object.assign(new EventTarget(), { ownerDocument: doc, dataset, width: 400, height: 500 })
  const outcomes: DeviceMeasurementOutcome[] = []
  let starts = 0
  let frameCount = 0

  function arm() {
    return armDeviceMeasurement(target as unknown as HTMLCanvasElement, () => { starts++ }, outcome => outcomes.push(outcome))
  }
  function pointer(type: string, receiver: EventTarget = target, overrides: Partial<PointerEvent> = {}) {
    receiver.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, button: 0, isPrimary: true, ...overrides }))
  }
  function render(moved = true) {
    dataset.frameCount = String(++frameCount)
    if (moved) {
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

  for (let ms = 0; ms < DEVICE_TEST_DURATION_MS; ms += 100) run.render()
  run.pointer('pointerup', run.view)

  assert.deepEqual(run.outcomes, [{
    status: 'completed',
    result: { durationMs: 10_000, framesObserved: 99, medianFps: 10, frameP95Ms: 100, dragP95Ms: 11.5, drawCallsP95: 43, trianglesP95: 17792 },
  }])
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
