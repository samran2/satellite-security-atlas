import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Download, Gauge, X } from 'lucide-react'
import { language, t } from '../i18n.ts'
import { armDeviceMeasurement } from './deviceMeasurement.ts'
import type { DeviceMeasurementResult } from './deviceMeasurement.ts'
import { saveJson } from './download.ts'

function transferTotals(entries: PerformanceResourceTiming[]) {
  const bytes = entries.reduce((sum, entry) => sum + (entry.transferSize ?? 0), 0)
  return {
    transferredBytes: bytes || null,
    entriesWithoutTransferSize: entries.filter(entry => !entry.transferSize).length,
    resourceCount: entries.length,
  }
}

function captureLoad(canvas: HTMLCanvasElement) {
  const sampledAt = performance.now()
  const entries = [
    ...performance.getEntriesByType('navigation'),
    ...performance.getEntriesByType('resource'),
  ] as PerformanceResourceTiming[]
  const local = entries.filter(entry => new URL(entry.name, location.href).origin === location.origin
    && entry.responseEnd > 0 && entry.responseEnd <= sampledAt)
  const totals = transferTotals(local)
  const firstFrameAt = Number(canvas.dataset.earthBaseReadyAt)
  // Only completed responses have byte counts in Resource Timing.
  const firstRenderedEarth = firstFrameAt > 0 && firstFrameAt <= sampledAt
    ? { atMs: firstFrameAt, ...transferTotals(local.filter(entry => entry.responseEnd <= firstFrameAt)) }
    : null
  const refinement = canvas.dataset.earthRefinement ?? 'loading'
  const renderer = local.find(entry => /\/assets\/renderer-[^/]+\.js$/.test(entry.name))
  const readyAssets = renderer && local.some(entry => /\/assets\/thermal-blanket-/.test(entry.name))
    && local.some(entry => /\/media\/orbit-dawn\.jpg$/.test(entry.name))
    && local.some(entry => /\/media\/earth-blue-marble\.webp$/.test(entry.name))
  return {
    ...totals,
    initialAssetsLoaded: Boolean(firstRenderedEarth && readyAssets && refinement === 'ready' && document.fonts.status === 'loaded'),
    rendererAsset: renderer ? new URL(renderer.name).pathname.split('/').at(-1) : null,
    loadStages: {
      firstRenderedEarth,
      atDragStart: { sampledAtMs: sampledAt, refinement, detailTiles: Number(canvas.dataset.earthDetailTiles ?? 0), ...totals },
    },
  }
}

function captureEnvironment(stage: HTMLElement, canvas: HTMLCanvasElement) {
  return {
    userAgent: navigator.userAgent,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    canvas: { width: canvas.width, height: canvas.height },
    pixelRatio: window.devicePixelRatio,
    antialias: canvas.getContext('webgl2')?.getContextAttributes()?.antialias ?? null,
    view: 'exterior',
    quality: stage.dataset.quality ?? 'auto',
    initialQuality: canvas.dataset.initialQuality ?? null,
    backgroundPlaying: stage.querySelector<HTMLElement>('.sky')?.dataset.playing === 'true',
  }
}

interface DeviceReport {
  version: 1
  measuredAt: string
  attempt: number
  environment: ReturnType<typeof captureEnvironment>
  initialLoad: ReturnType<typeof captureLoad>
  measurement: DeviceMeasurementResult
}

const messages = {
  idle: 'Valmistele mittaus ennen kameravetoa.',
  unavailable: 'Odota, että ulkopinta näkyy ja kamera on pysähtynyt. Valmistele mittaus sitten uudelleen.',
  'earth-loading': 'Maan yksityiskohtia ladataan. Odota hetki ja valmistele mittaus uudelleen.',
  'earth-degraded': 'Osa Maan kuvista jäi latautumatta. Lataa sivu uudelleen ja valmistele mittaus.',
  armed: 'Valmis. Aloita veto satelliitin päältä.',
  running: 'Mittaus käynnissä. Jatka vetoa, kunnes mittaus valmistuu.',
  interrupted: 'Mittaus keskeytyi. Valmistele uusi mittaus ja jatka vetoa 10 sekuntia.',
  'insufficient-movement': 'Veto oli liian lyhyt tai katkesi. Vedä tasaisesti edestakaisin noin neljännes näkymän leveydestä 10 sekunnin ajan.',
  completed: 'Mittaus valmis.',
}

type TestRun = { status: Exclude<keyof typeof messages, 'completed'> } | { status: 'completed'; report: DeviceReport }
const decimal = new Intl.NumberFormat(language, { maximumFractionDigits: 1 })

function startIssue(stage: HTMLElement, canvas: HTMLCanvasElement) {
  if (stage.dataset.renderState !== 'ready' || canvas.dataset.cameraMotion !== 'idle') return 'unavailable'
  if (canvas.dataset.earthRefinement === 'degraded') return 'earth-degraded'
  if (canvas.dataset.earthState !== 'ready' || canvas.dataset.earthRefinement !== 'ready') return 'earth-loading'
  return null
}

export default function DeviceTestPanel({ stage, resetCamera }: { stage: RefObject<HTMLElement | null>; resetCamera: () => void }) {
  const [run, setRun] = useState<TestRun>({ status: 'idle' })
  const stop = useRef<(() => void) | null>(null)
  const attempts = useRef(0)

  useEffect(() => () => stop.current?.(), [])

  function prepare() {
    const surface = stage.current
    const canvas = surface?.querySelector('canvas')
    if (!surface || !canvas) {
      setRun({ status: 'unavailable' })
      return
    }

    stop.current?.()
    const issue = startIssue(surface, canvas)
    if (issue) {
      setRun({ status: issue })
      return
    }
    setRun({ status: 'armed' })
    let evidence: Omit<DeviceReport, 'measurement'> | undefined
    const sky = surface.querySelector<HTMLElement>('.sky')
    stop.current = armDeviceMeasurement(canvas, () => {
      const issue = startIssue(surface, canvas)
      if (issue) {
        stop.current?.()
        stop.current = null
        setRun({ status: issue })
        return
      }
      evidence = {
        version: 1,
        attempt: ++attempts.current,
        measuredAt: new Date().toISOString(),
        initialLoad: captureLoad(canvas),
        environment: captureEnvironment(surface, canvas),
      }
      setRun({ status: 'running' })
    }, outcome => {
      stop.current = null
      if (outcome.status !== 'completed') {
        setRun({ status: outcome.status })
      } else if (evidence) {
        setRun({ status: 'completed', report: { ...evidence, measurement: outcome.result } })
      }
    }, () => evidence?.environment.quality === surface.dataset.quality
      && evidence?.environment.backgroundPlaying === (sky?.dataset.playing === 'true'))
  }

  function cancel() {
    stop.current?.()
    stop.current = null
    setRun({ status: 'idle' })
  }

  const active = run.status === 'armed' || run.status === 'running'
  return <aside className="side-panel device-test" aria-labelledby="device-test-heading">
    <div className="panel-top">
      <h2 className="panel-heading" id="device-test-heading"><Gauge size={17} aria-hidden="true" />{t('Laitemittaus')}</h2>
      <a className="icon-button" href={`?lang=${language}`} aria-label={t('Poistu laitemittauksesta')}><X size={18} aria-hidden="true" /></a>
    </div>
    <div className="panel-scroll card-content">
      <p>{t('Valitse puhelimella kevyt ja tietokoneella automaattinen renderöintilaatu. Palauta kamera ennen jokaista mittausta.')}</p>
      <p>{t('Vedä satelliittia tasaisesti edestakaisin noin neljännes näkymän leveydestä. Pidä sormi tai hiiren painike alhaalla 10 sekuntia.')}</p>
      <div className="button-row">
        <button type="button" className="button primary" onClick={prepare} disabled={active}>{t('Valmistele mittaus')}</button>
        {active
          ? <button type="button" className="button" onClick={cancel}>{t('Peruuta mittaus')}</button>
          : <button type="button" className="button" onClick={resetCamera}>{t('Takaisin satelliittiin')}</button>}
      </div>
      <p className="device-test-status" role="status">{t(messages[run.status])}</p>
      {run.status === 'completed' && <DeviceTestResult report={run.report} />}
    </div>
  </aside>
}

function DeviceTestResult({ report }: { report: DeviceReport }) {
  const { measurement, initialLoad, environment } = report
  const bytes = (value: number | null | undefined) => value == null ? '—' : `${decimal.format(value)} B`
  const metrics = [
    ['Kuvanopeuden mediaani', `${decimal.format(measurement.medianFps)} fps`],
    ['p95-kehysaika', `${decimal.format(measurement.frameP95Ms)} ms`],
    ['Vedon p95-viive', `${decimal.format(measurement.dragP95Ms)} ms`],
    ['p95-piirtokutsut', decimal.format(measurement.drawCallsP95)],
    ['p95-kolmiot', decimal.format(measurement.trianglesP95)],
    ['Siirretty Maan ensipiirtoon mennessä', bytes(initialLoad.loadStages.firstRenderedEarth?.transferredBytes)],
    ['Siirretty vedon alkuun mennessä', bytes(initialLoad.loadStages.atDragStart.transferredBytes)],
  ]
  return <div className="device-test-result">
    <dl>{metrics.map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}</dl>
    {environment.initialQuality !== environment.quality && <p className="warning-text">
      {t('Laatu vaihtui latauksen jälkeen. Lataa sivu uudelleen valitulla laadulla ennen laitevertailua.')}
    </p>}
    {report.attempt > 1 && <p className="muted">{t('Siirtokoko on laskettu sivun avaamisesta lähtien ja sisältää aiempien vetojen lataukset.')}</p>}
    {(!initialLoad.initialAssetsLoaded || initialLoad.entriesWithoutTransferSize > 0) && <p className="warning-text">
      {t('Siirtokoko voi olla osittainen. Käytä kylmään mittaukseen puhdasta selainistuntoa.')}
    </p>}
    <button className="button" type="button" onClick={() => saveJson(
      `orbit-atlas-device-test-${report.measuredAt.replaceAll(':', '-')}.json`, JSON.stringify(report, null, 2) + '\n',
    )}><Download size={15} aria-hidden="true" />{t('Lataa mittausraportti')}</button>
  </div>
}
