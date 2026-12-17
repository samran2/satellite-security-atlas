import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { RefObject } from 'react'
import { Check, ChevronsLeftRight, CloudSun, Columns2, Earth, Scan, Satellite, Settings2, X } from 'lucide-react'
import { language } from '../i18n.ts'
import { nextObservation, refreshMs, sources } from '../scene/noaaImagery.ts'
import type { AtlasRenderer } from '../scene/renderer.ts'
import { EarthInspector } from './EarthInspector.tsx'
import './earth-settings.css'

const IceyeLayer = lazy(() => import('./IceyeLayer.tsx'))

const label = (en: string, fi: string) => language === 'en' ? en : fi

type Props = { engine: RefObject<AtlasRenderer | null>; stage: RefObject<HTMLElement | null>; cinema: boolean; portrait: boolean; playing: boolean }

export function EarthSettings({ engine, stage, cinema, portrait, playing }: Props) {
  const [tool, setTool] = useState<'inspect' | 'iceye' | null>(null)
  useEffect(() => { if (!portrait) setTool(null) }, [portrait])
  const panel = useRef<HTMLDialogElement>(null)
  const [enabled, setEnabled] = useState(false)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [stamps, setStamps] = useState<string[]>([])
  const refresh = useRef<() => void>(() => {})
  const [split, setSplit] = useState<number | null>(null)
  const [checked, setChecked] = useState(0)
  const title = label('Earth settings', 'Maan asetukset')
  const active = stamps.some(Boolean)

  const comparing = cinema && active && split !== null
  useEffect(() => {
    engine.current?.setComparison(comparing ? split / 100 : 0)
  }, [comparing, split, engine])
  useEffect(() => {
    if (!cinema || !active) setSplit(null)
  }, [cinema, active])

  useEffect(() => {
    const scene = engine.current
    if (!scene || !enabled) return
    const dates: string[] = []
    let pending: AbortController | undefined
    let disposed = false
    let lastCheck = 0
    let swathHour = -1

    async function check() {
      if (!scene || pending || disposed || document.hidden) return
      lastCheck = Date.now()
      const request = new AbortController()
      pending = request
      const { signal } = request
      const timeout = window.setTimeout(() => request.abort(), 45_000)
      setLoading(true)
      const results = await Promise.allSettled(sources.map(async (source, slot) => {
        // Current-day VIIRS is a growing mosaic. Revalidate it once per UTC hour.
        if (slot === 3) {
          const hour = Math.floor(lastCheck / 3_600_000)
          if (hour === swathHour) return
        }
        const result = await nextObservation(source, lastCheck, dates[slot], scene.observationWidth, signal)
        if (slot === 3) swathHour = Math.floor(lastCheck / 3_600_000)
        if (!result) return
        const { stamp, bitmap } = result
        try {
          signal.throwIfAborted()
          if (disposed || scene !== engine.current) throw Error('View changed')
          scene.setObservation(slot, bitmap)
        } catch (error) {
          bitmap.close()
          throw error
        }
        if (slot === 0 && dates[3] && dates[3] <= stamp) {
          scene.setObservation(3, null)
          dates[3] = ''
        }
        dates[slot] = stamp
        setStamps([...dates])
      }))
      clearTimeout(timeout)
      pending = undefined
      if (!disposed) {
        setChecked(Date.now())
        setLoading(false)
        setFailed(results.some(result => result.status === 'rejected'))
      }
    }

    refresh.current = check
    void check()
    const timer = window.setInterval(check, refreshMs)
    const resume = () => { if (!document.hidden && Date.now() - lastCheck >= refreshMs) void check() }
    document.addEventListener('visibilitychange', resume)
    return () => {
      disposed = true
      pending?.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', resume)
      refresh.current = () => {}
    }
  }, [enabled, engine])

  function archive() {
    if (active) engine.current?.setObservation(0, null)
    setSplit(null)
    setChecked(0)
    setEnabled(false)
    setLoading(false)
    setStamps([])
    setFailed(false)
  }

  const delayed = [1, 2].some(i => stamps[i] && checked - Date.parse(stamps[i]) > 3_600_000)
  return <div className="earth-settings">
    {cinema && (active || portrait) && stage.current && createPortal(
      <div className="earth-comparison">
        <div className="earth-tools">
          {portrait && <>
            <button type="button" className="compare-mode" aria-pressed={tool === 'iceye'}
              title={label('ICEYE orbit estimates via CelesTrak', 'ICEYE-ratojen arviot CelesTrakista')}
              onClick={() => { setSplit(null); setTool(tool === 'iceye' ? null : 'iceye') }}>
              <Satellite size={16}/>ICEYE
            </button>
            <button type="button" className="compare-mode" aria-label={label('Inspect', 'Tutki')} aria-pressed={tool === 'inspect'}
              onClick={() => { setSplit(null); setTool(tool === 'inspect' ? null : 'inspect') }}>
              <Scan size={16}/><span>{label('Inspect', 'Tutki')}</span>
            </button>
          </>}
          {active && <button type="button" className="compare-mode" aria-pressed={comparing}
          aria-label={comparing ? label('Done', 'Valmis') : label('Compare', 'Vertaa')}
          onClick={() => { setTool(null); setSplit(comparing ? null : 50) }}>
          {comparing ? <Check size={16}/> : <Columns2 size={16}/>}
          <span>{comparing ? label('Done', 'Valmis') : label('Compare', 'Vertaa')}</span>
          </button>}
        </div>
        {portrait && tool === 'inspect' && <EarthInspector engine={engine} stamps={stamps}/>}
        {portrait && tool === 'iceye' && <Suspense fallback={<div className="earth-readout">ICEYE…</div>}>
          <IceyeLayer engine={engine} playing={playing}/>
        </Suspense>}
        {comparing && <>
          <div className="comparison-line" style={{ left: split + '%' }} aria-hidden="true">
            <span><ChevronsLeftRight size={21}/></span>
          </div>
          <div className="comparison-labels" aria-hidden="true"><span style={{ visibility: split > 12 ? 'visible' : 'hidden' }}>Blue Marble</span><span style={{ visibility: split < 88 ? 'visible' : 'hidden' }}>NOAA</span></div>
          <input type="range" min="0" max="100" step="1" value={split} className="comparison-handle"
            aria-label={label('Compare Blue Marble and NOAA', 'Vertaa Blue Marblea ja NOAA-kuvaa')}
            aria-valuetext={`Blue Marble ${split}%, NOAA ${100 - split}%`}
            onChange={event => setSplit(event.target.valueAsNumber)} />
        </>}
      </div>, stage.current)}

    <button type="button" className="icon-button earth-trigger" title={title} aria-label={title} aria-haspopup="dialog"
      data-active={active} data-delayed={enabled && (failed || delayed)} onClick={() => panel.current?.showModal()}>
      <Settings2 size={16} aria-hidden="true" />
      {enabled ? <span>{active ? 'NOAA' : loading ? 'NOAA…' : 'NOAA !'}</span> : <span className="earth-label">{label('Earth', 'Maa')}</span>}
    </button>
    <dialog ref={panel} aria-labelledby="earth-settings-title" onKeyDown={event => event.stopPropagation()}>
      <header><h2 id="earth-settings-title">{title}</h2>
        <button type="button" className="icon-button" aria-label={label('Close Earth settings', 'Sulje Maan asetukset')} onClick={() => panel.current?.close()}><X size={18}/></button>
      </header>
      <h3>{label('Imagery source', 'Kuvalähde')}</h3>
      <button className="earth-choice" type="button" aria-pressed={!enabled} onClick={archive}>
        <Earth size={21}/><span><strong>Blue Marble</strong>
        <small>{label('NASA archive · Stored with the demo', 'NASAn arkisto · Demon mukana')}</small></span>
        {!enabled && <Check size={18}/>}
      </button>
      <button className="earth-choice" type="button" aria-pressed={enabled} aria-disabled={loading} onClick={() => enabled ? refresh.current() : setEnabled(true)}>
        <CloudSun size={21}/><span><strong>NOAA · GOES + VIIRS</strong>
        <small>{label('GOES every 10 min · VIIRS hourly', 'GOES 10 minuutin välein · VIIRS tunneittain')}</small></span>
        {enabled && <Check size={18}/>}
      </button>
      {enabled && <dl className="observation-times">
        {sources.map((source, i) => <div key={source}>
          <dt>{i === 3 ? label('VIIRS · incoming', 'VIIRS · uudet') : i === 0 ? label('VIIRS · base', 'VIIRS · pohja') : source}</dt>
          <dd data-stale={(i === 1 || i === 2) && !!stamps[i] && checked - Date.parse(stamps[i]) > 3_600_000}>{stamps[i] ? <time dateTime={stamps[i]}>{stamps[i].replace('T', ' ').slice(0, 16)} UTC</time>
            : loading ? '…' : i === 3 ? label('Pending', 'Odotetaan') : label('Unavailable', 'Ei saatavilla')}</dd>
        </div>)}
      </dl>}
      <p role="status">{loading ? label('Checking NASA GIBS… Select Blue Marble to cancel.', 'Tarkistetaan NASA GIBS… Peruuta valitsemalla Blue Marble.')
        : failed ? active ? label('Partial update. Last available images remain visible.', 'Osittainen päivitys. Viimeiset saatavilla olevat kuvat näkyvät edelleen.')
          : label('NOAA unavailable. Showing Blue Marble. Select NOAA to retry.', 'NOAA ei vastaa. Käytössä on Blue Marble. Yritä uudelleen valitsemalla NOAA.')
        : delayed ? label('A GOES image is over an hour old. The latest usable scan is shown.', 'GOES-kuva on yli tunnin vanha. Näkyvissä on uusin käyttökelpoinen havainto.')
        : active ? label('Last checked ', 'Tarkistettu ') + new Date(checked).toISOString().slice(11, 16) + ' UTC' + label(' · Processing delays vary.', ' · Käsittelyviive vaihtelee.')
        : label('Using the historical mosaic.', 'Käytössä on historiallinen mosaiikki.')}</p>
      <p>{label('NOAA connects to NASA GIBS while this view is open. GOES covers the Western Hemisphere. We check for new NOAA-20 VIIRS swaths hourly and layer them over the previous UTC day. Blue Marble fills gaps. Lighting and cloud relief are simulated.',
        'NOAA-valinta ottaa yhteyden NASAn GIBS-palveluun tässä näkymässä. GOES kattaa läntistä pallonpuoliskoa. Tarkistamme tunnin välein, onko edellisen UTC-vuorokauden kuvan päälle saatavilla uusia NOAA-20-satelliitin VIIRS-kuvia. Blue Marble täyttää aukot. Valaistus ja pilvien korkeuserot on mallinnettu.')}</p>
      <p className="earth-source">NOAA · NASA GIBS / ESDIS</p>
    </dialog>
  </div>
}
