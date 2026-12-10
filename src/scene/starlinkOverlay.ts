import { Vector3 } from 'three'
import type { Scene } from 'three'
import { eqdDirection } from './celestialProjection.ts'
import { createStarlinkPoints } from './starlinkPoints.ts'
import { starlinkSample, starlinkTrain } from './starlinkTrain.ts'

export function createStarlinkOverlay(scene: Scene) {
  const startsAt = starlinkSample.demonstrationUtc
  const epochMs = Date.parse(startsAt)
  const durationSeconds = (Date.parse(starlinkSample.endsAtUtc) - epochMs) / 1_000
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) throw new RangeError('Invalid Starlink replay window.')
  const renderer = createStarlinkPoints(scene)
  const position = eqdDirection(starlinkSample.positionEqdKm, new Vector3())
  const velocity = eqdDirection(starlinkSample.velocityEqdKmPerSecond, new Vector3())
  const hint = starlinkSample.cameraDirectionEqd
  const direction = hint ? eqdDirection(hint, new Vector3()).normalize() : new Vector3()
  const trainCenter = new Vector3()
  const counts = { startsAt, label: starlinkSample.launchLabel, count: starlinkSample.count, visibleCount: 0, durationSeconds }
  const screenPoints: { x: number; y: number; strength: number }[] = []
  let train: { direction: Vector3; distanceKm: number }[] = []
  let lastSample = -Infinity

  return {
    epochMs, position, velocity, direction, durationSeconds,
    get info() { return { ...counts } },
    update(elapsed: number, satelliteKm: Vector3, forward: Vector3, right: Vector3, up: Vector3, horizontal: number, vertical: number) {
      if (elapsed < lastSample || elapsed - lastSample >= 0.1) {
        const date = new Date(epochMs + elapsed * 1_000)
        const visibleTrain = starlinkTrain(date, [satelliteKm.x, -satelliteKm.z, satelliteKm.y])
          .filter(point => point.illuminated && point.horizonClearanceRad > 0)
        train = visibleTrain.map(point => ({
          direction: eqdDirection(point.direction, new Vector3()),
          distanceKm: point.distanceKm,
        }))
        if (!hint && !direction.lengthSq()) {
          trainCenter.set(0, 0, 0)
          for (const point of train) trainCenter.add(point.direction)
          if (trainCenter.lengthSq()) direction.copy(trainCenter.normalize())
        }
        lastSample = elapsed
      }

      screenPoints.length = 0
      for (const point of train) {
        const depth = point.direction.dot(forward)
        if (depth <= 0) continue
        const x = point.direction.dot(right) / (depth * horizontal)
        const y = point.direction.dot(up) / (depth * vertical)
        if (Math.abs(x) > 1 || Math.abs(y) > 1) continue
        // Reflective attitude was not recorded. Keep the point variation illustrative.
        const strength = 0.035 + 0.69 * (500 / Math.max(500, point.distanceKm)) ** 1.2
        screenPoints.push({ x, y, strength })
      }
      counts.visibleCount = screenPoints.length
      renderer.update(screenPoints)
    },
    dispose() { renderer.dispose() },
  }
}
