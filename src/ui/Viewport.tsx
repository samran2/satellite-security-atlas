import { language, t } from '../i18n.ts'
import { ORBIT_ALTITUDE_KM, ORBIT_SPEED_KM_PER_S } from '../scene/circularOrbit.ts'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { Box, Camera, ChevronDown, CircleHelp, Clapperboard, Compass, Crosshair, Focus, Globe2, Layers3, Link2, Maximize, Minimize, Minus, Pause, Play, Plus, RotateCcw, ScanLine, Shield, TriangleAlert, X } from 'lucide-react'
import { saveBlob } from './download.ts'
import type { Mission } from '../domain/mission.ts'
import type { CameraPose, Layer, Quality, Route, View } from '../domain/navigation.ts'
import type { AtlasRenderer } from '../scene/renderer.ts'
import { EarthSettings } from './EarthSettings.tsx'
import OrbitalSkyMenu from './OrbitalSkyMenu.tsx'

const layerOptions = [
  { id: 'structure', label: 'Rakenne', icon: Box },
  { id: 'links', label: 'Yhteydet', icon: Link2 },
  { id: 'threats', label: 'Uhkat ja riskit', icon: TriangleAlert },
  { id: 'controls', label: 'Suojaukset', icon: Shield },
] as const

const viewOptions = [
  { id: 'overview', label: 'Missio', icon: Globe2 },
  { id: 'exterior', label: 'Ulkopinta', icon: Box },
  { id: 'cutaway', label: 'Leikkaus', icon: ScanLine },
  { id: 'close', label: 'Lähikuva', icon: Focus },
  { id: 'explode', label: 'Räjäytys', icon: Layers3 },
] as const

const motionKey = 'kiertorata-taustaliike'
type CinemaView = 'cinema' | 'earth' | null
function cinemaRequested(): CinemaView {
  const view = new URLSearchParams(location.search).get('view')
  return view === 'cinema' || view === 'earth' ? view : null
}

function qualityFromUrl(): Quality {
  const value = new URLSearchParams(location.search).get('quality')
  if (value === 'ultra') return 'high'
  return value === 'light' ? 'light' : 'auto'
}

interface Props {
  mission: Mission
  route: Route
  stageRef: RefObject<HTMLElement | null>
  deviceTest: boolean
  replay: boolean
  openSky?: (url: string) => void
  onSelect: (id: string, from?: HTMLElement) => void
  onView: (view: View) => void
  onLayer: (layer: Layer) => void
  onExplosion: (value: number) => void
  onReturn: () => void
  onOpenCard: () => void
  onStartGuide?: () => void
  engine: RefObject<AtlasRenderer | null>
  restore: { id: number; pose?: CameraPose }
  restoreSlider: boolean
  timeline?: ReactNode
  storyClock?: { epoch: number; elapsed: number }
}

export function Viewport({ mission, route, stageRef, deviceTest, replay, openSky, onSelect, onView, onLayer, onExplosion, onReturn, onOpenCard, onStartGuide, engine, restore, restoreSlider, timeline, storyClock }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [quality, setQualityState] = useState<Quality>(qualityFromUrl)
  function setQuality(next: Quality) {
    const url = new URL(location.href)
    if (next === 'auto') url.searchParams.delete('quality')
    else url.searchParams.set('quality', next === 'high' ? 'ultra' : 'light')
    history.replaceState(history.state, '', url)
    setQualityState(next)
  }
  useEffect(() => {
    const restoreQuality = () => setQualityState(qualityFromUrl())
    window.addEventListener('popstate', restoreQuality)
    return () => window.removeEventListener('popstate', restoreQuality)
  }, [])
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [cinema, setCinema] = useState(cinemaRequested)
  const cinemaButton = useRef<HTMLButtonElement>(null)
  const immersive = Boolean(cinema && openSky && status === 'ready')
  const portrait = immersive && cinema === 'earth'
  function changeCinema(view: CinemaView) {
    const url = new URL(location.href)
    if (view) url.searchParams.set('view', view)
    else url.searchParams.delete('view')
    history.replaceState(history.state, '', url)
    setCinema(view)
  }
  useEffect(() => {
    const restore = () => setCinema(cinemaRequested())
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  useEffect(() => {
    if (!immersive) return
    const renderer = engine.current
    renderer?.setCinema(true)
    canvas.current?.focus({ preventScroll: true })
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.fullscreenElement || document.querySelector('.earth-settings dialog[open]')) return
      event.stopImmediatePropagation()
      changeCinema(null)
    }
    window.addEventListener('keydown', escape, true)
    return () => {
      window.removeEventListener('keydown', escape, true)
      if (engine.current === renderer) renderer?.setCinema(false)
      cinemaButton.current?.focus({ preventScroll: true })
    }
  }, [immersive, engine])
  useEffect(() => { engine.current?.setEarthPortrait(portrait) }, [engine, portrait])
  const [generation, setGeneration] = useState(0)
  const [backgroundMotion, setBackgroundMotion] = useState<boolean | null>(() => {
    try {
      const saved = localStorage.getItem(motionKey)
      if (saved === 'paused' || saved === 'playing') return saved === 'playing'
    } catch { /* The preference can still be set for this session. */ }
    return null
  })
  const [reduceMotion, setReduceMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const backgroundPlaying = !storyClock && (backgroundMotion ?? !reduceMotion)
  const backgroundAction = t(backgroundPlaying ? 'Pysäytä taustan liike' : 'Käynnistä taustan liike')
  const [help, setHelp] = useState(() => {
    try { return localStorage.getItem('kiertorata-opaste') !== 'nähty' } catch { return true }
  })
  const scenario = mission.scenarios.find(item => item.id === route.scenarioId)
  const related = scenario?.assetIds
  const current = useRef({ route, storyClock, onSelect, quality, restore, related, backgroundPlaying })
  current.current = { route, storyClock, onSelect, quality, restore, related, backgroundPlaying }
  const sceneSignature = JSON.stringify([storyClock?.epoch, mission.id, mission.assets, mission.interfaces])
  const sceneMission = useRef(mission)
  sceneMission.current = mission
  const selected = mission.assets.find(asset => asset.id === route.assetId)
  const last = useRef<{ view?: View; asset?: string; restore: number }>({ restore: -1 })

  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduceMotion(preference.matches)
    preference.addEventListener('change', update)
    update()
    return () => preference.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const surface = host.current
    const target = canvas.current
    if (!surface || !target) return
    let active = true
    setStatus('loading')
    void import('../scene/renderer.ts').then(({ AtlasRenderer }) => {
      if (!active) return
      const snapshot = current.current
      const instance = new AtlasRenderer(target, surface, sceneMission.current, {
        ...snapshot.route, storyClock: snapshot.storyClock, quality: snapshot.quality, related: snapshot.related,
      }, {
        select: id => current.current.onSelect(id),
        ready: () => setStatus('ready'),
        failure: () => setStatus('failed'),
      }, replay)
      engine.current = instance
      instance.setBackgroundPlaying(snapshot.backgroundPlaying)
      if (!snapshot.storyClock && snapshot.restore.pose) instance.setState({ ...snapshot.route, quality: snapshot.quality, related: snapshot.related }, { pose: snapshot.restore.pose })
    }).catch(() => { if (active) setStatus('failed') })
    return () => { active = false; engine.current?.dispose(); engine.current = null }
  }, [sceneSignature, generation, engine, replay])

  useEffect(() => { engine.current?.setBackgroundPlaying(backgroundPlaying) }, [backgroundPlaying, engine])

  useEffect(() => {
    const snapshot = current.current
    const previous = last.current
    const focus = route.assetId !== previous.asset || route.view !== previous.view || restore.id !== previous.restore
    engine.current?.setState({ ...snapshot.route, quality, related, storyClock }, { focus, pose: storyClock || restore.id === previous.restore ? undefined : restore.pose })
    last.current = { asset: route.assetId, view: route.view, restore: restore.id }
  }, [engine, route, quality, related, restore, storyClock])

  const dismissHelp = () => {
    setHelp(false)
    try { localStorage.setItem('kiertorata-opaste', 'nähty') } catch { /* The guide can still be closed in this session. */ }
  }

  const toggleBackground = () => {
    setBackgroundMotion(!backgroundPlaying)
    try { localStorage.setItem(motionKey, backgroundPlaying ? 'paused' : 'playing') } catch { /* Keep the session choice. */ }
  }

  return (
    <section ref={stageRef} className={immersive ? 'stage cinema' : 'stage'} aria-label={t("Mission 3D-näkymä")} data-render-state={status} data-quality={quality}>
      <div className="sky" aria-hidden="true" data-playing={backgroundPlaying} />
      <div className="scene-host" ref={host}>
        <canvas key={generation} ref={canvas} tabIndex={status === 'ready' ? 0 : -1} aria-label={t(portrait ? 'Koko maapallo' : 'Kierrettävä 3D-satelliitti')}
          aria-description={t(immersive ? 'Kierrä nuolilla ja zoomaa plus- tai miinusnäppäimellä. Palaa atlakseen Esc-näppäimellä.' : 'Kierrä nuolilla ja zoomaa plus- tai miinusnäppäimellä. Kohdeluettelo on mission tietokortissa.')}
          className={status === 'failed' ? 'canvas-failed' : undefined} onKeyDown={event => {
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-'].includes(event.key)) event.preventDefault()
            const step = 0.12
            if (event.key === '+') engine.current?.zoom(0.86)
            if (event.key === '-') engine.current?.zoom(1.16)
            if (event.key.startsWith('Arrow')) engine.current?.orbitHorizVert(event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0, event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0)
          }} />
        <div className="orbital-sky-aim" data-sky-aim="" hidden aria-hidden="true"><span data-sky-aim-label="" /></div>
        {mission.assets.map(asset => (
          <button key={asset.id} data-scene-pin={asset.id} aria-label={t('Valitse 3D:ssä {asset}', { asset: t(asset.name) })} hidden
            className={`scene-pin ${asset.id === route.assetId ? 'selected' : ''} ${asset.kind === 'Maa-asema' ? 'station-pin' : ''}`}
            onClick={event => onSelect(asset.id, event.currentTarget)}>
            <span className="pin-dot" aria-hidden="true" />
            <span className="pin-text">{t(asset.short)}</span>
          </button>
        ))}
        <div className="orientation" title={t("Mallin suunta")} aria-hidden="true"><Compass size={39} strokeWidth={0.9} /><span data-compass-needle="" /></div>
      </div>

      <div className="stage-title">
        {route.view === 'overview' && <div className="mode-label">{t('Koko missio')}</div>}
        <h1>{replay ? 'Starlink 15-18' : t(mission.name)}</h1>
        <p>{replay ? t('Näkymä Echo-01:stä') : t(mission.payload)} <span aria-hidden="true">·</span> {mission.id === 'kiertorata-01'
          ? `${ORBIT_ALTITUDE_KM} km · ${ORBIT_SPEED_KM_PER_S.toLocaleString(language, { maximumFractionDigits: 2 })} km/s` : 'LEO'}</p>
        <div className="stage-intro-actions">
          {onStartGuide && <button id="start-guided-demo" type="button" className="button primary guided-demo-start" onClick={onStartGuide}><Play size={14} aria-hidden="true" />{t('Aloita ohjattu demo')}</button>}
          {openSky && <a id="ground-view-link" className="button ground-view-link" href={`?view=sky&lang=${language}`} onClick={event => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
            event.preventDefault()
            openSky(event.currentTarget.href)
          }}><Globe2 size={15} aria-hidden="true" />{t('Katso maanpinnalta')}</a>}
        </div>
      </div>

      {openSky && status === 'ready' && <div className="view-tools">
        <button type="button" ref={cinemaButton} className="button cinema-trigger" title={t('Elokuvanäkymä')} aria-label={t('Elokuvanäkymä')} onClick={() => changeCinema('cinema')}>
          <Clapperboard size={17} aria-hidden="true" /><span>{t('Elokuvanäkymä')}</span>
        </button>
        {!immersive && <OrbitalSkyMenu engine={engine} />}
      </div>}
      {immersive && <CinemaControls stage={stageRef} engine={engine} playing={backgroundPlaying} toggle={toggleBackground}
        portrait={portrait} switchView={() => changeCinema(portrait ? 'cinema' : 'earth')}
        track={() => engine.current?.resumeTracking()} exit={() => changeCinema(null)} />}
      <div className="stage-left" hidden={replay || !!storyClock} aria-label={t("Tietokerrokset ja kameran työkalut")}>
        <div role="group" aria-label={t("Tietokerrokset")} className="vertical-tools">
          {layerOptions.map(({ id, label, icon: Icon }) => <button key={id} type="button" className="tool-icon" title={t(label)} aria-label={t(label)} aria-pressed={route.layer === id} onClick={() => onLayer(id)}><Icon size={18} /></button>)}
        </div>
        {status !== 'failed' && (
          <div role="group" aria-label={t("Kamera")} className="vertical-tools">
            <button type="button" className="tool-icon" title={t("Lähennä")} aria-label={t("Lähennä")} onClick={() => engine.current?.zoom(0.82)}><Plus size={18} /></button>
            <button type="button" className="tool-icon" title={t("Loitonna")} aria-label={t("Loitonna")} onClick={() => engine.current?.zoom(1.22)}><Minus size={18} /></button>
            {!deviceTest && <button type="button" className="tool-icon" title={t("Takaisin satelliittiin")} aria-label={t("Takaisin satelliittiin")} onClick={onReturn}><Crosshair size={17} /></button>}
          </div>
        )}
      </div>

      {status === 'failed' && <div className="no-webgl" role="status"><Box size={28} /><h2>{t("3D-näkymä ei ole käytettävissä")}</h2><p>{t("Kohteet ovat käytettävissä luettelossa.")}</p><div className="button-row"><button className="button" type="button" onClick={() => { setQuality('light'); setGeneration(value => value + 1) }}><RotateCcw size={15} />{t("Yritä uudelleen")}</button><button className="button primary" type="button" onClick={onOpenCard}>{t("Avaa kohteet")}</button></div></div>}
      {status === 'loading' && <p className="scene-loading" role="status">{t("Ladataan satelliittia…")}</p>}

      {help && !deviceTest && !replay && !timeline && status !== 'failed' && <aside className="quick-guide" aria-label={t("3D-pikaopaste")}><CircleHelp size={17} /><span>{t("Vedä kiertääksesi. Lähennä rullalla tai nipistämällä. Valitse osa napauttamalla.")}</span><button type="button" className="icon-button" aria-label={t("Sulje opaste")} onClick={dismissHelp}><X size={15} /></button></aside>}

      {!replay && (status !== 'failed' || timeline) && (
        <div className="stage-bottom">
          {timeline ?? <>
          {route.view === 'explode' && <label className="explosion-slider"><span>{t("Osien etäisyys")}</span><input aria-label={t("Osien etäisyys")} type="range" min="0" max="100" value={Math.round(route.explosion * 100)} onChange={event => onExplosion(Number(event.target.value) / 100)} /><output>{Math.round(route.explosion * 100)} %</output></label>}
          <div className="view-toggle" role="group" aria-label={t("Kuvaustila")}>
            {viewOptions.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={route.view === id} title={t(label)} onClick={() => onView(id)}><Icon size={15} /><span>{t(label)}</span></button>)}
          </div>
          </>}
        </div>
      )}

      <div className="stage-footnote" hidden={replay}>
        <span className="stage-key"><span className="mini-cross" aria-hidden="true">⊕</span> {t(selected?.short ?? 'Havainnollinen malli')}</span>
        <div className="footnote-actions">
          {!route.card && <button className="text-button" type="button" onClick={onOpenCard}>{t("Avaa kohteet")}</button>}
          {!storyClock && <button type="button" className="icon-button orbit-motion" title={backgroundAction} aria-label={backgroundAction} onClick={toggleBackground}>
            {backgroundPlaying ? <Pause size={16} /> : <Play size={16} />}
            <span aria-hidden="true">{t(backgroundPlaying ? 'Tauota tausta' : 'Jatka taustaa')}</span>
          </button>}
          {!deviceTest && !storyClock && <button type="button" className="icon-button" title={t("Avaa opaste")} aria-label={t("Avaa opaste")} onClick={() => setHelp(true)}><CircleHelp size={16} /></button>}
          {status === 'ready' && !deviceTest && !storyClock && !replay && <EarthSettings key={sceneSignature} engine={engine} stage={stageRef} cinema={immersive} portrait={portrait} playing={backgroundPlaying} />}
          {status !== 'failed' && <label className="quality" title={t("Renderöinnin laatu")}><select aria-label={t("Renderöinnin laatu")} value={quality} onChange={event => setQuality(event.target.value as Quality)}><option value="auto">{t("Automaattinen")}</option><option value="light">{t("Kevyt")}</option><option value="high">Ultra HQ</option></select><ChevronDown size={12} /></label>}
        </div>
      </div>
      {restoreSlider && <span className="sr-only" role="status">{t("Kameran ja suodatinten tila palautettu.")}</span>}
    </section>
  )
}

function CinemaControls({ stage, engine, playing, toggle, track, exit, portrait, switchView }: {
  engine: RefObject<AtlasRenderer | null>
  stage: RefObject<HTMLElement | null>; playing: boolean; toggle: () => void; track: () => void; exit: () => void
  portrait: boolean; switchView: () => void
}) {
  const [full, setFull] = useState(false)
  const [idle, setIdle] = useState(false)
  const [choices, setChoices] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const capture = useRef<AbortController | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const busy = progress !== null
  useEffect(() => () => capture.current?.abort(), [])
  async function save(size: 8 | 16) {
    if (!engine.current || capture.current) return
    const request = new AbortController()
    capture.current = request
    setFailed(false)
    setProgress(0)
    try {
      const blob = await engine.current.saveFrame(size, request.signal, setProgress)
      if (!request.signal.aborted) saveBlob((portrait ? 'earth-' : 'echo-01-') + size + 'k.png', blob)
      setChoices(false)
    } catch {
      setFailed(!request.signal.aborted)
      setChoices(!request.signal.aborted)
    } finally {
      capture.current = null
      setProgress(null)
      trigger.current?.focus({ preventScroll: true })
    }
  }
  useEffect(() => {
    const surface = stage.current
    if (!surface) return
    let timer: number
    const wake = () => {
      window.clearTimeout(timer)
      setIdle(false)
      timer = window.setTimeout(() => setIdle(true), 3000)
    }
    const sync = () => setFull(document.fullscreenElement === surface)
    const events = ['pointermove', 'pointerdown', 'keydown', 'focusin'] as const
    events.forEach(event => surface.addEventListener(event, wake))
    document.addEventListener('fullscreenchange', sync)
    wake()
    return () => {
      events.forEach(event => surface.removeEventListener(event, wake))
      document.removeEventListener('fullscreenchange', sync)
      window.clearTimeout(timer)
      if (document.fullscreenElement === surface) void document.exitFullscreen().catch(() => {})
    }
  }, [stage])
  const motion = t(playing ? 'Pysäytä liike' : 'Jatka liikettä')
  const subject = t(portrait ? 'Palaa satelliittiin' : 'Koko maapallo')
  const reset = t(portrait ? 'Palauta maapallon näkymä' : 'Seuraa satelliittia')
  const expand = t(full ? 'Poistu koko näytöstä' : 'Koko näyttö')
  const screen = async () => {
    try {
      if (full) await document.exitFullscreen()
      else await stage.current?.requestFullscreen()
    } catch { /* Cinema still fills the viewport when the browser denies full screen. */ }
  }
  return <div className="cinema-controls" data-idle={idle && !choices} role="group" aria-label={t('Elokuvanäkymä')}>
    <button type="button" disabled={busy} title={motion} aria-label={motion} onClick={toggle}>{playing ? <Pause /> : <Play />}</button>
    <button type="button" disabled={busy} title={reset} aria-label={reset} onClick={track}><Crosshair /></button>
    <button type="button" disabled={busy} className="cinema-subject" title={subject} aria-label={subject} onClick={switchView}>
      {portrait ? <Box /> : <Globe2 />}<span>{portrait ? 'Echo-01' : t('Maa')}</span>
    </button>
    <button type="button" ref={trigger} title={t('Tallenna kuva')} aria-label={t('Tallenna kuva')} aria-expanded={choices} disabled={busy}
      onClick={() => { setFailed(false); setChoices(!choices) }}><Camera /></button>
    {choices && <div className="frame-options">
      {busy ? <>
        <span role="status">PNG · {progress}%</span>
        <button type="button" onClick={() => capture.current?.abort()}>{t('Peruuta')}</button>
      </> : <>
        <span role="status">{failed ? t('Tallennus epäonnistui.') : 'PNG'}</span>
        <button type="button" onClick={() => save(8)}>8K</button>
        <button type="button" onClick={() => save(16)}>16K</button>
      </>}
    </div>}
    {document.fullscreenEnabled && <button type="button" disabled={busy} title={expand} aria-label={expand} onClick={screen}>{full ? <Minimize /> : <Maximize />}</button>}
    <button type="button" title={t('Sulje elokuvanäkymä')} aria-label={t('Sulje elokuvanäkymä')} onClick={exit}><X /></button>
  </div>
}
