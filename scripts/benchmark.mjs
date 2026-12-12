import os from 'node:os'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const port = process.env.KIERTORATA_BENCH_PORT ?? '4175'
const url = `http://127.0.0.1:${port}`
const reportFile = process.argv[2]
const useOwnServer = process.env.KIERTORATA_BENCH_EXTERNAL !== '1'
const server = useOwnServer ? spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', port, '--strictPort'], { stdio: 'ignore' }) : undefined

function quantile(values, q) {
  if (!values.length) return null
  const sorted = values.toSorted((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * q) - 1)]
}

function round(value) { return value === null ? null : Math.round(value * 10) / 10 }

async function waitForPreview() {
  for (let attempt = 0; attempt < 30; attempt++) {
    if (server?.exitCode !== null && server?.exitCode !== undefined) throw new Error('Vite-esikatselupalvelin sulkeutui.')
    try { if ((await fetch(url)).ok) return } catch { /* Wait for preview readiness. */ }
    await delay(150)
  }
  throw new Error('Paikallinen esikatselu ei vastaa. Aja npm run build ennen mittausta.')
}

async function measure(browser, config) {
  const { label, width, height, dpr, mobile, quality } = config
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile, baseURL: url })
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(30_000)
    // Choose the preset at navigation so context attributes, including antialiasing, match a cold start.
    const startup = new URL('/', url)
    startup.searchParams.set('lang', 'fi')
    if (quality !== 'auto') startup.searchParams.set('quality', quality)
    await page.goto(startup.href, { waitUntil: 'domcontentloaded' })
    await page.locator(`.stage[data-render-state="ready"][data-quality="${quality}"]`).waitFor()
    const missionName = await page.locator('.stage h1').innerText()
    await page.getByRole('button', { name: 'Sulje opaste' }).click()
    await page.evaluate(async () => { await document.fonts.ready })
    const canvas = page.locator('.stage canvas:is([data-earth-refinement="ready"], [data-earth-refinement="degraded"])')
    const details = await canvas.evaluate(surface => {
      if (surface.dataset.earthState !== 'ready' || surface.dataset.earthRefinement !== 'ready') {
        throw new Error('Kaikkia Maan kuvia ei saatu ladattua.')
      }
      const baseReadyAt = Number(surface.dataset.earthBaseReadyAt)
      const sampledAt = performance.now()
      if (!Number.isFinite(baseReadyAt) || baseReadyAt <= 0 || baseReadyAt > sampledAt) {
        throw new Error('Maapallon ensipiirron aikaleima puuttuu.')
      }
      const resources = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
        .filter(entry => new URL(entry.name).origin === location.origin && entry.responseEnd > 0)
        .sort((a, b) => a.responseEnd - b.responseEnd)
      function totals(entries) {
        return {
          transferredBytes: entries.reduce((sum, entry) => sum + entry.transferSize, 0),
          decodedBytes: entries.reduce((sum, entry) => sum + entry.decodedBodySize, 0),
          requests: entries.length,
          entriesWithoutTransferSize: entries.filter(entry => !entry.transferSize).length,
        }
      }
      const refined = totals(resources)
      const context = surface.getContext('webgl2')
      const info = context?.getExtension('WEBGL_debug_renderer_info')
      return {
        ...refined,
        loadStages: {
          firstRenderedEarth: { atMs: baseReadyAt, ...totals(resources.filter(entry => entry.responseEnd <= baseReadyAt)) },
          settledHome: {
            sampledAtMs: sampledAt, refinement: surface.dataset.earthRefinement,
            detailTiles: Number(surface.dataset.earthDetailTiles), ...refined,
          },
        },
        resources: resources.map(entry => ({
          path: new URL(entry.name).pathname,
          responseEndMs: entry.responseEnd,
          transferredBytes: entry.transferSize,
        })),
        antialias: context?.getContextAttributes()?.antialias ?? null,
        gpu: info ? context.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'Ei tiedossa',
      }
    })
    const bounds = await canvas.boundingBox()
    const cdp = mobile ? await context.newCDPSession(page) : undefined
    const startX = bounds.x + bounds.width * 0.62
    const startY = bounds.y + bounds.height * 0.43
    const drag = await canvas.evaluateHandle(surface => {
      const state = { surface }
      surface.addEventListener('pointerdown', () => {
        state.start = performance.now()
        state.ready = surface.dataset.earthRefinement === 'ready'
      }, { once: true })
      return state
    })
    if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: startX, y: startY }] })
    else { await page.mouse.move(startX, startY); await page.mouse.down() }

    let finished = false
    const samples = drag.evaluate(({ surface, start, ready }, duration) => new Promise((resolve, reject) => {
      if (!Number.isFinite(start) || !ready) return reject(new Error('Kameraveto ei alkanut valmiissa näkymässä.'))
      const { dataset } = surface
      let lastNum = dataset.frameCount
      let lastFrameTime
      let lastDragFrame = dataset.dragFrame
      let lastDragAt = start
      const frames = []
      const input = []
      const calls = []
      const triangles = []
      function collect(time) {
        if (dataset.earthState !== 'ready' || dataset.earthRefinement === 'degraded') {
          return reject(new Error('Maan kuvien lataus epäonnistui kameravedon aikana.'))
        }
        if (time - lastDragAt > 1000) return reject(new Error('Kameravedossa oli yli sekunnin tauko.'))
        if (dataset.frameCount !== lastNum) {
          if (lastFrameTime !== undefined && time > lastFrameTime) frames.push(time - lastFrameTime)
          lastNum = dataset.frameCount
          lastFrameTime = time
          calls.push(Number(dataset.drawCalls))
          triangles.push(Number(dataset.triangles))
        }
        if (dataset.dragFrame && dataset.dragFrame !== lastDragFrame) {
          const latency = Number(dataset.dragDelay)
          if (!Number.isFinite(latency) || latency < 0) return reject(new Error('Kameravedon viive puuttuu.'))
          input.push(latency)
          lastDragFrame = dataset.dragFrame
          lastDragAt = time
          if (time - start >= duration) {
            if (!frames.length) return reject(new Error('Kameravedon kehysaikoja ei voitu mitata.'))
            return resolve({ durationMs: time - start, frames, input, calls, triangles })
          }
        }
        requestAnimationFrame(collect)
      }
      requestAnimationFrame(collect)
    }), 10_000).finally(() => { finished = true })

    async function movePointer() {
      const start = performance.now()
      while (!finished) {
        const elapsed = (performance.now() - start) / 1000
        if (elapsed > 30) throw new Error('Kameravedon mittaus aikakatkaistiin.')
        const x = startX + Math.sin(elapsed * 1.8) * Math.min(115, bounds.width * 0.24)
        const y = startY + Math.sin(elapsed * 1.25) * Math.min(70, bounds.height * 0.17)
        if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
        else await page.mouse.move(x, y)
        await delay(5)
      }
    }
    const [measurements] = await Promise.all([samples, movePointer()])
    if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    else await page.mouse.up()
    const frameMedian = quantile(measurements.frames, 0.5)
    const medianFps = frameMedian ? round(1000 / frameMedian) : null
    return {
      label, width, height, dpr, quality, durationMs: round(measurements.durationMs), measuredView: `${missionName} · Ulkopinta`, targetFps: mobile ? 30 : 45,
      medianFps, frameP95Ms: round(quantile(measurements.frames, 0.95)), dragP95Ms: round(quantile(measurements.input, 0.95)),
      renderedFramesObserved: measurements.frames.length,
      callsP95: quantile(measurements.calls, 0.95), trianglesP95: quantile(measurements.triangles, 0.95), ...details,
    }
  } finally { await context.close() }
}

let browser
try {
  await waitForPreview()
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHROME_CHANNEL, args: ['--enable-webgl', '--enable-unsafe-swiftshader'] })
  const result = {
    version: 2,
    recordedAt: new Date().toISOString(), browser: `Chromium ${browser.version()} (headless)`,
    host: { os: os.platform(), arch: os.arch(), chip: os.cpus()[0]?.model, memoryGiB: round(os.totalmem() / 2 ** 30) },
    cases: [],
  }
  result.cases.push(await measure(browser, { label: 'Paikallinen työpöytäselain', width: 1440, height: 900, dpr: 1, quality: 'auto', mobile: false }))
  result.cases.push(await measure(browser, { label: 'Mobiiliemulaatio', width: 390, height: 844, dpr: 2, quality: 'light', mobile: true }))
  const json = JSON.stringify(result, null, 2) + '\n'
  if (reportFile) await writeFile(reportFile, json)
  process.stdout.write(json)
} finally {
  await browser?.close()
  server?.kill()
}
