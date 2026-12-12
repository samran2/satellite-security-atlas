import type { PerspectiveCamera, Scene, Vector4, WebGLRenderer } from 'three'
import { framePng } from './framePng.ts'

// Each band spans the full output width. The GPU only needs one small tile,
// including a border for derivatives, antialiasing and star sprites.
export async function renderFrame(renderer: WebGLRenderer, scene: Scene, liveCamera: PerspectiveCamera,
  windowRect: Vector4, width: number, height: number, signal: AbortSignal, progress: (value: number) => void,
  prepareCamera: () => Promise<PerspectiveCamera>) {
  const gl = renderer.getContext()
  const canvas = renderer.domElement
  const ratio = renderer.getPixelRatio()
  const original = [canvas.width, canvas.height]
  const guard = 8
  const tileWidth = width > height ? 1280 : 1080
  const bandHeight = 240
  if (width % tileWidth || height % bandHeight) throw new Error('Unsupported frame dimensions')
  const w = tileWidth + 2 * guard
  const h = bandHeight + 2 * guard
  const tile = new Uint8Array(tileWidth * bandHeight * 4)
  const band = new Uint8Array(width * bandHeight * 4)
  const png = framePng(width, height)
  // Keep the last complete frame on screen while rendering on the same
  // WebGL context, with the live ACES transfer and the same shadow maps.
  const still = document.createElement('canvas')
  still.className = 'frame-preview'
  still.width = canvas.clientWidth
  still.height = canvas.clientHeight
  const context = still.getContext('2d')
  if (!context) throw new Error('Canvas unavailable')
  renderer.render(scene, liveCamera)
  context.drawImage(canvas, 0, 0, still.width, still.height)
  canvas.after(still)
  try {
    const camera = await prepareCamera()
    renderer.setDrawingBufferSize(w, h, 1)
    if (gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h) throw new Error('Tile buffer unavailable')
    for (let y = 0; y < height; y += bandHeight) {
      for (let x = 0; x < width; x += tileWidth) {
        signal.throwIfAborted()
        if (x && x % (tileWidth * 3) === 0) await new Promise(resolve => setTimeout(resolve, 0))
        if (gl.isContextLost()) throw new Error('Lost WebGL context')
        camera.setViewOffset(width, height, x - guard, y - guard, w, h)
        // The procedural sky is a fullscreen quad. Match its rays to the
        // asymmetric perspective used for the physical model in each tile.
        windowRect.set((2 * x + tileWidth) / width - 1, 1 - (2 * y + bandHeight) / height, w / width, h / height)
        renderer.render(scene, camera)
        gl.readPixels(guard, guard, tileWidth, bandHeight, gl.RGBA, gl.UNSIGNED_BYTE, tile)
        for (let row = 0; row < bandHeight; row++) {
          const offset = (bandHeight - row - 1) * tileWidth * 4
          band.set(tile.subarray(offset, offset + tileWidth * 4), (row * width + x) * 4)
        }
      }
      png.write(band)
      progress(Math.round(100 * (y + bandHeight) / height))
      await new Promise(resolve => setTimeout(resolve, 0))
    }
    signal.throwIfAborted()
    return png.finish()
  } finally {
    windowRect.set(0, 0, 1, 1)
    still.remove()
    if (!gl.isContextLost()) renderer.setDrawingBufferSize(original[0] / ratio, original[1] / ratio, ratio)
  }
}
