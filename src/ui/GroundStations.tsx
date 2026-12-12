import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ChevronDown, ChevronRight, Crosshair, Focus, Minus, Pause, Play, Plus, RadioTower, RotateCcw, SatelliteDish } from 'lucide-react'
import { language, t } from '../i18n.ts'
import type { Mission } from '../domain/mission.ts'
import type { StationId, StationPart } from '../domain/navigation.ts'
import { stationIds, stationParts } from '../domain/navigation.ts'
import { stationRisks, stations } from '../data/groundStations.ts'
import { observeCircularOrbit, STORY_TRANSIT_SECONDS } from '../scene/circularOrbit.ts'
import type { createGroundView } from '../scene/groundView.ts'
import { SourceNotes } from './Inspector.tsx'
import type { AtlasActions } from './Inspector.tsx'
import './ground-stations.css'

const en = language === 'en'
const number = new Intl.NumberFormat(language, { maximumFractionDigits: 1, minimumFractionDigits: 1 })
const range = new Intl.NumberFormat(language, { maximumFractionDigits: 0 })
const motion = '(prefers-reduced-motion: reduce)'
const end = 230

interface Props {
  station: StationId
  part: StationPart
  mission: Mission
  navigate: (next: { station?: StationId; part: StationPart }) => void
  actions: AtlasActions
  storyTime?: number
}

export default function GroundStations(props: Props) {
  return <Station key={props.station} {...props} />
}

function Station({ station, part, mission, navigate, actions, storyTime }: Props) {
  const story = storyTime !== undefined
  const site = stations[station]
  const risks = stationRisks(station)
  const risk = risks[part]
  const control = mission.controls.find(item => item.id === risk.control)
  const scenario = mission.scenarios.find(item => item.id === risk.scenario)
  const demo = mission.id === 'kiertorata-01'
  const canvas = useRef<HTMLCanvasElement>(null)
  const labels = useRef(new Map<StationPart, HTMLButtonElement>())
  const engine = useRef<ReturnType<typeof createGroundView> | null>(null)
  const [markers, setMarkers] = useState(true)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [generation, setGeneration] = useState(0)
  const [playing, setPlaying] = useState(() => !story && !matchMedia(motion).matches)
  const [elapsed, setElapsed] = useState(story ? storyTime - STORY_TRANSIT_SECONDS : site.start)
  const clock = useRef({ seconds: elapsed, last: 0, running: playing })
  const selectRef = useRef(select)
  selectRef.current = select
  const pointing = (seconds: number) => observeCircularOrbit(seconds, site.latitude, site.offset)
  const pass = pointing(elapsed)
  const done = elapsed >= end
  const panel = useRef<HTMLElement>(null)
  const partsList = useRef<HTMLDivElement>(null)

  function select(id: StationPart) {
    if (story) { engine.current?.focus(id); return }
    if (part === id) engine.current?.focus(id)
    else navigate({ part: id })
  }

  useEffect(() => {
    if (storyTime === undefined) return
    clock.current.seconds = storyTime - STORY_TRANSIT_SECONDS
    setElapsed(clock.current.seconds)
    engine.current?.wake()
  }, [storyTime])

  useEffect(() => {
    const screen = canvas.current
    if (!screen) return
    const pref = matchMedia(motion)
    let active = true
    let refreshed = 0
    const resetTime = () => { clock.current.last = 0 }
    const reduce = () => { if (pref.matches) setPlaying(false) }
    const fail = () => {
      if (!active) return
      setStatus('failed')
      setPlaying(false)
      engine.current?.dispose()
      engine.current = null
    }
    pref.addEventListener('change', reduce)
    document.addEventListener('visibilitychange', resetTime)
    import('../scene/groundView.ts').then(({ createGroundView }) => {
      if (!active) return
      resetTime()
      engine.current = createGroundView({
        canvas: screen, site: station, labels: labels.current, pick: id => selectRef.current(id), fail,
        playing: () => clock.current.running,
        sample(now) {
          const time = clock.current
          if (time.running && time.last) time.seconds = Math.min(end, time.seconds + Math.max(0, now - time.last) / 1000)
          time.last = now
          if (time.seconds >= end) {
            time.running = false
            setPlaying(false)
          }
          if (now - refreshed > 180 || !time.running) {
            refreshed = now
            setElapsed(time.seconds)
          }
          return pointing(time.seconds)
        },
      })
      setStatus('ready')
    }).catch(fail)
    return () => {
      active = false
      pref.removeEventListener('change', reduce)
      document.removeEventListener('visibilitychange', resetTime)
      engine.current?.dispose()
      engine.current = null
    }
  }, [station, generation])

  useEffect(() => {
    clock.current.running = playing
    clock.current.last = 0
    engine.current?.wake()
  }, [playing])

  useEffect(() => {
    if (status !== 'ready') return
    if (part !== 'tracking') engine.current?.focus(part)
    else engine.current?.focus(null)
    if (panel.current) panel.current.scrollTop = 0
  }, [part, status])

  useEffect(() => {
    const list = partsList.current
    const active = list?.querySelector<HTMLButtonElement>('[aria-pressed=true]')
    if (list && active && list.scrollWidth > list.clientWidth) {
      list.scrollLeft += active.getBoundingClientRect().left - list.getBoundingClientRect().left
    }
  }, [part])

  function toggle() {
    if (done) {
      clock.current.seconds = -end
      setElapsed(-end)
    }
    setPlaying(!playing)
  }
  const playLabel = done ? (en ? 'Replay pass' : 'Toista ylilento') : playing
    ? (en ? 'Pause tracking' : 'Pysäytä seuranta') : (en ? 'Resume tracking' : 'Jatka seurantaa')
  const ready = status === 'ready'
  return <>
    <section className="station-view" aria-label={t('Maa-asemat')} data-site={station} data-status={status}>
      <canvas key={generation} ref={canvas} tabIndex={0} aria-label={en ? '3D ground station. Rotate with arrow keys, zoom with plus or minus, reset with Home.' : '3D-maa-asema. Kierrä nuolilla, lähennä tai loitonna plus- ja miinusnäppäimillä. Home palauttaa näkymän.'} />
      <div className="station-head">
        <div><p>{site.code} <span>/</span> {site.terrain[language]}</p>
          <h1>{site.name}</h1>
          <small>{en ? 'Fictional ground station' : 'Kuvitteellinen maa-asema'}</small>
        </div>
        {!story && <label className="site-switch">
          <RadioTower size={16} aria-hidden="true" />
          <select aria-label={en ? 'Select ground station' : 'Valitse maa-asema'} value={station}
            onChange={event => navigate({ station: event.currentTarget.value as StationId, part: 'tracking' })}>
            {stationIds.map(id => <option value={id} key={id}>{stations[id].code} · {stations[id].name}</option>)}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </label>}
      </div>
      {!ready && <div className="ground-message" role="status">{status === 'loading'
        ? <><SatelliteDish size={28} />{en ? 'Loading station…' : 'Ladataan asemaa…'}</>
        : <>{en ? '3D view unavailable. You can still review the station risks.' : '3D-näkymä ei ole käytettävissä. Voit silti tutkia aseman riskejä.'}
          <button type="button" className="button" onClick={() => { setStatus('loading'); setGeneration(value => value + 1) }}>{en ? 'Retry 3D' : 'Yritä uudelleen'}</button></>}</div>}
      <div className="ground-markers" hidden={story || !ready || !markers}>
        {stationParts.map((id, index) => <button key={id} type="button" data-part={id} aria-pressed={id === part}
          ref={node => { if (node) labels.current.set(id, node); else labels.current.delete(id) }}
          title={risks[id].part[language]} aria-label={risks[id].part[language]} onClick={() => select(id)}>{index + 1}</button>)}
      </div>
      {ready && !story && <>
        <div className="ground-tools">
          <button type="button" title={en ? 'Show markers' : 'Näytä merkinnät'} aria-pressed={markers} onClick={() => setMarkers(!markers)}><Focus size={17} /></button>
          <button type="button" title={en ? 'Station overview' : 'Aseman yleiskuva'} onClick={() => engine.current?.focus(null)}><Crosshair size={17} /></button>
          <button type="button" title={en ? 'Zoom in' : 'Lähennä'} onClick={() => engine.current?.zoom(0.82)}><Plus size={18} /></button>
          <button type="button" title={en ? 'Zoom out' : 'Loitonna'} onClick={() => engine.current?.zoom(1.22)}><Minus size={18} /></button>
        </div>
        <div className="ground-pass" data-playing={playing} data-time={elapsed.toFixed(2)}>
          <button type="button" title={playLabel} aria-label={playLabel} onClick={toggle}>
            {done ? <RotateCcw size={18} /> : playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <div className="pass-target"><strong>Echo-01</strong>
            <small>{en ? 'Simulated pass' : 'Simuloitu ylilento'}</small></div>
          <dl>
            <div><dt>{en ? 'Azimuth' : 'Suunta'}</dt><dd>{number.format((pass.azimuthDeg + 360) % 360)}°</dd></div>
            <div><dt>{en ? 'Elevation' : 'Korkeuskulma'}</dt><dd>{number.format(pass.elevationDeg)}°</dd></div>
            <div><dt>{en ? 'Range' : 'Etäisyys'}</dt><dd>{range.format(pass.rangeKm)} km</dd></div>
          </dl>
          <input type="range" min={-end} max={end} step={0.1} value={elapsed}
            aria-label={en ? 'Pass time' : 'Ylilennon aika'} aria-valuetext={number.format(elapsed)} onChange={event => {
              const seconds = Number(event.currentTarget.value)
              clock.current = { running: false, last: 0, seconds }
              setPlaying(false)
              setElapsed(seconds)
              engine.current?.wake()
            }} />
        </div>
      </>}
      {story && ready && <div className="story-geometry" data-time={elapsed}>
        {en ? 'Elevation' : 'Korkeuskulma'} {number.format(pass.elevationDeg)}° · {range.format(pass.rangeKm)} km
      </div>}
    </section>
    {!story && <aside className="station-brief" ref={panel} aria-labelledby="ground-risks">
      <div className="station-brief-heading">
        <h2 id="ground-risks">{en ? 'Station risks' : 'Aseman riskit'}</h2><span>{site.code}</span>
      </div>
      <div className="station-parts" ref={partsList}>
        {stationParts.map((id, i) => <button key={id} type="button" onClick={() => select(id)} aria-pressed={part === id}>
          <span>{i + 1}</span><div><strong>{risks[id].part[language]}</strong><small>{risks[id].title[language]}</small></div><ChevronRight size={16} />
        </button>)}
      </div>
      <article className="station-finding" aria-live="polite">
        <h3>{risk.title[language]}</h3>
        <p>{risk.finding[language]}</p>
        <h4>{en ? 'Potential impact' : 'Mahdollinen vaikutus'}</h4>
        <p>{risk.impact[language]}</p>
        <h4>{en ? 'What to verify' : 'Tarkistettava näyttö'}</h4>
        <p>{risk.check[language]}</p>
        {demo && control && <button className="station-control" type="button" onClick={() => actions.showAtlas(undefined, risk.control)}>
          <span>{control.id}</span>{t(control.title)}<ArrowUpRight size={16} /></button>}
        {demo && control && scenario && <details className="source-fold" key={risk.scenario + part}>
          <summary>{en ? 'Evidence and sources' : 'Näyttö ja lähteet'}</summary>
          <h4>{t('Hyväksymisehto')} · {control.id}</h4>
          <p>{t(control.acceptance)}</p>
          <p>{t('Vaihtoehtoinen selitys')} · {t(scenario.alternative)}</p>
          <SourceNotes mission={mission} scenarioId={scenario.id} />
        </details>}
        {demo && scenario && actions.risk && <button className="button primary" type="button" onClick={() => actions.risk?.(risk.scenario)}>
          {en ? 'Assess related risk' : 'Arvioi liittyvä riski'}<ArrowUpRight size={16} /></button>}
      </article>
    </aside>}
  </>
}
