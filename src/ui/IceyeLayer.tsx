import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Crosshair } from 'lucide-react'
import { language } from '../i18n.ts'
import { iceyePositions, loadIceye, refreshPeriod } from '../scene/iceye.ts'
import type { AtlasRenderer } from '../scene/renderer.ts'

const say = (en: string, fi: string) => language === 'en' ? en : fi
const utc = (ms: number) => new Date(ms).toISOString().replace('T', ' ').slice(0, 19)
const degrees = (v: number, hemispheres: string) => Math.abs(v).toFixed(2) + '°' + hemispheres[v < 0 ? 1 : 0]

export default function IceyeLayer({ engine, playing }: { engine: RefObject<AtlasRenderer | null>; playing: boolean }) {
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof loadIceye>>>()
  const [time, setTime] = useState(Date.now)
  const [selected, select] = useState<number>()
  const markers = useRef(new Map<number, HTMLButtonElement>())
  useEffect(() => {
    let disposed = false
    let next = 0
    const refresh = async () => {
      if (document.hidden || Date.now() < next) return
      next = Infinity
      const result = await loadIceye()
      next = result.failed ? Date.now() + 15 * 60_000 : result.fetched + refreshPeriod
      if (!disposed) setCatalog(result)
    }
    void refresh()
    const timer = window.setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      disposed = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  useEffect(() => {
    if (!playing) return
    const tick = () => { if (!document.hidden) setTime(Date.now()) }
    tick()
    const timer = window.setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [playing])

  const points = useMemo(() => iceyePositions(catalog?.records ?? [], time), [catalog, time])
  const satellite = points.find(p => p.id === selected)
  useLayoutEffect(() => {
    const scene = engine.current
    if (!scene) return
    return scene.watchEarth(() => {
      for (const point of points) {
        const node = markers.current.get(point.id)
        if (!node) continue
        const pos = scene.projectLocation(point.lat, point.lon, point.height)
        if (node.hidden !== !pos) node.hidden = !pos
        if (!pos) continue
        const left = pos.x.toFixed(3) + '%', top = pos.y.toFixed(3) + '%'
        if (node.style.left !== left) node.style.left = left
        if (node.style.top !== top) node.style.top = top
      }
    })
  }, [engine, points])

  return <>
    {points.map(point => <button key={point.id} type="button" className="iceye-dot"
      ref={node => { if (node) markers.current.set(point.id, node); else markers.current.delete(point.id) }}
      title={point.name} aria-label={point.name} aria-pressed={point.id === selected} tabIndex={-1}
      onClick={() => select(point.id)}>
      {point.id === selected && <span>{point.name}</span>}
    </button>)}
    <section className="earth-readout iceye-card" aria-label={say('ICEYE positions', 'ICEYE-sijainnit')}>
      <div className="readout-title"><strong>ICEYE · {points.length}</strong>
        <span>{playing ? 'SGP4' : say('Paused', 'Tauolla')} · <time dateTime={new Date(time).toISOString()}>{utc(time).slice(11)} UTC</time></span>
      </div>
      {points.length > 0 ? <>
        <div className="readout-actions">
          <select aria-label={say('Select an ICEYE satellite', 'Valitse ICEYE-satelliitti')} value={satellite?.id ?? ''}
            onChange={event => {
              const point = points.find(p => p.id === Number(event.currentTarget.value))
              select(point?.id)
              if (point) engine.current?.centreEarth(point.lat, point.lon)
            }}>
            <option value="">{say('All satellites', 'Kaikki satelliitit')}</option>
            {points.map(point => <option key={point.id} value={point.id}>{point.name} · {point.id}</option>)}
          </select>
          {satellite && <button type="button" aria-label={say('Centre selected satellite', 'Keskitä valittu satelliitti')}
            onClick={() => engine.current?.centreEarth(satellite.lat, satellite.lon)}><Crosshair size={16}/></button>}
        </div>
        {satellite && <div className="iceye-fix">
          <strong>{degrees(satellite.lat, 'NS')} · {degrees(satellite.lon, 'EW')} · {satellite.height.toFixed(0)} km</strong>
          <div>{say('Epoch', 'Ratatiedon aika')} {utc(satellite.epoch).slice(0, 16)} UTC</div>
        </div>}
      </> : <p role="status">{catalog ? say('No recent orbits available.', 'Tuoreita ratatietoja ei ole saatavilla.') : say('Loading orbital data…', 'Haetaan ratatietoja…')}</p>}
      {catalog?.failed && points.length > 0 && <p role="status">{say('Using cached elements', 'Käytössä välimuistin ratatiedot')}</p>}
      <div className="iceye-sources">{say('Orbit estimates', 'Rata-arviot')} · <a href="https://celestrak.org/NORAD/elements/table.php?NAME=ICEYE" target="_blank" rel="noopener noreferrer">CelesTrak</a> · <a href="https://beta.satbeams.com/constellations/iceye" target="_blank" rel="noopener noreferrer">Satbeams ↗</a></div>
    </section>
  </>
}
