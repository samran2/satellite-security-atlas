import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Check, CloudSun, Earth, Settings2, X } from 'lucide-react'
import { language } from '../i18n.ts'
import { nextObservation, refreshMs, sources } from '../scene/noaaImagery.ts'
import type { AtlasRenderer } from '../scene/renderer.ts'
import './earth-settings.css'

const label = (en: string, fi: string) => language === 'en' ? en : fi

export function EarthSettings({ engine }: { engine: RefObject<AtlasRenderer | null> }) {
  const panel = useRef<HTMLDialogElement>(null)
  const [enabled, setEnabled] = useState(false)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [stamps, setStamps] = useState<string[]>([])
  const refresh = useRef<() => void>(() => {})
  const title = label('Earth settings', 'Maan asetukset')
  const active = stamps.some(Boolean)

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
    setEnabled(false)
    setLoading(false)
    setStamps([])
    setFailed(false)
  }

  return <div className="earth-settings">
    <button type="button" className="icon-button earth-trigger" title={title} aria-label={title} aria-haspopup="dialog"
      data-active={active} onClick={() => panel.current?.showModal()}>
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
        <small>{label('Check for new scans every 10 min', 'Tarkista uudet havainnot 10 minuutin välein')}</small></span>
        {enabled && <Check size={18}/>}
      </button>
      {enabled && <dl className="observation-times">
        {sources.map((source, i) => <div key={source}>
          <dt>{i === 3 ? label('VIIRS · incoming', 'VIIRS · uudet') : i === 0 ? label('VIIRS · base', 'VIIRS · pohja') : source}</dt>
          <dd>{stamps[i] ? <time dateTime={stamps[i]}>{stamps[i].replace('T', ' ').slice(0, 16)} UTC</time>
            : loading ? '…' : i === 3 ? label('Pending', 'Odotetaan') : label('Unavailable', 'Ei saatavilla')}</dd>
        </div>)}
      </dl>}
      <p role="status">{loading ? label('Checking NASA GIBS… Select Blue Marble to cancel.', 'Tarkistetaan NASA GIBS… Peruuta valitsemalla Blue Marble.')
        : failed ? active ? label('Partial update. Last available images remain visible.', 'Osittainen päivitys. Viimeiset saatavilla olevat kuvat näkyvät edelleen.')
          : label('NOAA unavailable. Showing Blue Marble. Select NOAA to retry.', 'NOAA ei vastaa. Käytössä on Blue Marble. Yritä uudelleen valitsemalla NOAA.')
        : active ? label('Observation times in UTC. Processing delays vary.', 'Havaintoajat ovat UTC-ajassa. Käsittelyviive vaihtelee.')
        : label('Using the historical mosaic.', 'Käytössä on historiallinen mosaiikki.')}</p>
      <p>{label('NOAA connects to NASA GIBS while this view is open. GOES covers the Western Hemisphere. We check for new NOAA-20 VIIRS swaths hourly and layer them over the previous UTC day. Blue Marble fills gaps. Lighting and cloud relief are simulated.',
        'NOAA-valinta ottaa yhteyden NASAn GIBS-palveluun tässä näkymässä. GOES kattaa läntistä pallonpuoliskoa. Tarkistamme tunnin välein, onko edellisen UTC-vuorokauden kuvan päälle saatavilla uusia NOAA-20-satelliitin VIIRS-kuvia. Blue Marble täyttää aukot. Valaistus ja pilvien korkeuserot on mallinnettu.')}</p>
      <p className="earth-source">NOAA · NASA GIBS / ESDIS</p>
    </dialog>
  </div>
}
