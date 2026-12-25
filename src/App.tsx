import { t } from './i18n.ts'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { CircleAlert, X } from 'lucide-react'
import { storyFor } from './data/stories.ts'
import { demoMission } from './data/mission.ts'
import { controlAssets } from './domain/mission.ts'
import type { Mission, Status } from './domain/mission.ts'
import { defaultRoute, guidedStep, parseRoute, routeUrl, supportsGuidedDemo, validPose } from './domain/navigation.ts'
import type { CameraPose, Route, Section } from './domain/navigation.ts'
import { useWorkspace } from './domain/useWorkspace.ts'
import { latestAssessment, missionList, statusOf } from './domain/workspace.ts'
import type { AtlasRenderer } from './scene/renderer.ts'
import { DataPanel } from './ui/DataPanel.tsx'
import { Exercises, ExerciseTimeline, useExercise } from './ui/Exercises.tsx'
import { GuidedDemo } from './ui/GuidedDemo.tsx'
import { Header } from './ui/Header.tsx'
import { Inspector } from './ui/Inspector.tsx'
import type { AtlasActions } from './ui/Inspector.tsx'
import { Matrix } from './ui/Matrix.tsx'
import { Viewport } from './ui/Viewport.tsx'
import { AssessmentDetails, Coverage, RiskSummary, Worklog } from './ui/Worklog.tsx'
import type { LogTab } from './ui/Worklog.tsx'

const RiskReview = lazy(() => import('./ui/RiskReview.tsx'))
const MissionStory = lazy(() => import('./ui/MissionStory.tsx'))
const Library = lazy(() => import('./ui/Library.tsx'))
const DeviceTestPanel = lazy(() => import('./ui/DeviceTestPanel.tsx'))
const GroundStations = lazy(() => import('./ui/GroundStations.tsx'))
const SkyPass = lazy(() => import('./ui/SkyPass.tsx'))
const StarlinkReplayPanel = lazy(() => import('./ui/StarlinkReplayPanel.tsx'))

function isDeviceTestRoute(route: Route) {
  return route.missionId === demoMission.id && route.section === 'atlas' && route.view === 'exterior'
    && route.layer === 'structure' && route.card && !route.assetId && !route.controlId && !route.scenarioId
}

function preferredView(mission: Mission, assetId: string | undefined) {
  const asset = mission.assets.find(item => item.id === assetId)
  if (asset && asset.kind !== 'Satelliitin osa') return 'overview'
  return asset?.anchor.interior ? 'cutaway' : 'exterior'
}

export default function App() {
  const isSkyView = () => new URLSearchParams(location.search).get('view') === 'sky'
  const [sky, setSky] = useState(isSkyView)
  const returnToLink = useRef(false)
  useEffect(() => {
    const sync = () => setSky(isSkyView())
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])
  useEffect(() => {
    if (sky) returnToLink.current = true
    else if (returnToLink.current) {
      document.getElementById('ground-view-link')?.focus({ preventScroll: true })
      returnToLink.current = false
    }
  }, [sky])
  if (sky) return <Suspense fallback={<main aria-busy="true" />}><SkyPass satelliteName={t(demoMission.name)} onClose={() => {
    if (history.state?.fromOrbitAtlas) history.back()
    else {
      const url = new URL(location.href)
      url.searchParams.delete('view')
      history.replaceState(null, '', url)
      setSky(false)
    }
  }} /></Suspense>
  return <Atlas openSky={url => {
    history.pushState({ fromOrbitAtlas: true }, '', url)
    setSky(true)
  }} />
}

function Atlas({ openSky }: { openSky: (url: string) => void }) {
  const { workspace, ready, failure, update } = useWorkspace()
  const missions = useMemo(() => missionList(workspace), [workspace])
  const latestMissions = useRef(missions)
  latestMissions.current = missions
  const [navigation, setNavigation] = useState(() => parseRoute(new URL(window.location.href), [demoMission]))
  const [controlLogTab, setControlLogTab] = useState<Exclude<LogTab, 'risk'>>('assessment')
  const [restore, setRestore] = useState<{ id: number; pose?: CameraPose }>({ id: 0 })
  const engine = useRef<AtlasRenderer | null>(null)
  const stage = useRef<HTMLElement>(null)
  const cardTrigger = useRef<HTMLElement | null>(null)
  const returnFocus = useRef(false)
  const returnToGuideStart = useRef(false)
  const focusDecision = useRef(false)
  const depth = useRef(0)
  const { route } = navigation
  const deviceTest = isDeviceTestRoute(route) && new URLSearchParams(location.search).get('device-test') === '1'
  const replay = !deviceTest && isDeviceTestRoute(route) && new URLSearchParams(location.search).get('event') === 'starlink'
  const mission = missions.find(item => item.id === route.missionId) ?? demoMission
  const step = guidedStep(route)
  // The guided SAT-04 visit temporarily replaces the H2 panel, including on browser Back/Forward.
  const reviewingCriteria = step === 'control'
  const exerciseId = reviewingCriteria ? 'H2' : route.exerciseId
  const inExercise = route.section === 'exercises' || reviewingCriteria
  const exercise = inExercise ? mission.exercises.find(item => item.id === exerciseId) : undefined
  const story = route.story && inExercise ? storyFor(mission, exercise) : undefined
  const player = useExercise(mission, exercise, reviewingCriteria, !!story)
  const decisionReached = !!player.timeline && player.state.index >= player.timeline.gate

  useEffect(() => {
    depth.current = Number.isInteger(history.state?.kiertorataDepth) ? history.state.kiertorataDepth : 0
    history.replaceState({ ...history.state, kiertorataDepth: depth.current }, '', location.href)
    const pop = (event: PopStateEvent) => {
      depth.current = Number.isInteger(event.state?.kiertorataDepth) ? event.state.kiertorataDepth : 0
      const local = event.state?.kiertorataLocal
      setNavigation(parseRoute(navigationUrl(local), latestMissions.current))
      setRestore(value => ({ id: value.id + 1, pose: validPose(event.state?.pose) ? event.state.pose : undefined }))
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])

  useEffect(() => {
    if (!ready) return
    setNavigation(parseRoute(navigationUrl(history.state?.kiertorataLocal), latestMissions.current))
  }, [ready])

  useEffect(() => {
    if (!step && returnToGuideStart.current) {
      returnToGuideStart.current = false
      document.getElementById('start-guided-demo')?.focus()
    }
    if (step === 'exercise' && decisionReached && focusDecision.current) {
      focusDecision.current = false
      document.getElementById('exercise-decision')?.focus()
    }
  }, [step, decisionReached])

  function navigate(next: Partial<Route>, replace = false) {
    const state = { ...route, ...next }
    if (!next.story) state.story = undefined
    if (!guidedStep(state)) state.guided = undefined
    const url = new URL(routeUrl(state, location.pathname), location.origin)
    const currentQuery = new URLSearchParams(location.search)
    const requestedLanguage = currentQuery.get('lang')
    if (requestedLanguage === 'en' || requestedLanguage === 'fi') url.searchParams.set('lang', requestedLanguage)
    const quality = currentQuery.get('quality')
    if (quality === 'ultra' || quality === 'light') url.searchParams.set('quality', quality)
    if (deviceTest && isDeviceTestRoute(state)) url.searchParams.set('device-test', '1')
    const destination = `${url.pathname}${url.search}`
    const currentUrl = `${location.pathname}${location.search}`
    const localRoute = state.missionId === demoMission.id ? undefined : routeUrl(state, location.pathname, true)
    const currentLocal = route.missionId === demoMission.id ? undefined : routeUrl(route, location.pathname, true)
    if (destination !== currentUrl || localRoute !== currentLocal) {
      const pose = engine.current?.pose()
      if (replace) {
        const sameCameraTarget = state.missionId === route.missionId && state.view === route.view && state.assetId === route.assetId
        history.replaceState({ kiertorataDepth: depth.current, kiertorataLocal: localRoute, pose: sameCameraTarget ? pose : undefined }, '', destination)
      } else {
        history.replaceState({ kiertorataDepth: depth.current, kiertorataLocal: currentLocal, pose }, '', currentUrl)
        depth.current++
        history.pushState({ kiertorataDepth: depth.current, kiertorataLocal: localRoute }, '', destination)
      }
    }
    setNavigation({ route: state, missing: [] })
  }

  function chooseLogTab(tab: LogTab) {
    if (tab === 'risk') {
      navigate({ worklogRisk: true })
      return
    }
    setControlLogTab(tab)
    if (route.worklogRisk) navigate({ worklogRisk: false })
  }

  function chooseExercise(id?: string) {
    const requested: Record<string, string> = { H1: 'ground', H2: 'receiver', H3: 'clock', H4: 'payload' }
    const exerciseAsset = id && mission.assets.find(item => item.id === requested[id])?.id
    navigate({ section: 'exercises', exerciseId: id, assetId: exerciseAsset || route.assetId,
      view: exerciseAsset ? preferredView(mission, exerciseAsset) : route.view, scenarioId: undefined, controlId: undefined, layer: 'structure' })
  }

  function exitGuide() {
    returnToGuideStart.current = true
    focusDecision.current = false
    navigate({ ...defaultRoute(demoMission.id), guided: undefined, assetId: undefined, scenarioId: undefined, controlId: undefined, exerciseId: undefined }, true)
  }

  function advanceGuide() {
    switch (step) {
      case 'antenna':
        navigate({ assetId: 'receiver', view: 'cutaway' })
        break
      case 'receiver':
        chooseExercise('H2')
        break
      case 'exercise':
        if (decisionReached) {
          navigate({ section: 'atlas', assetId: 'receiver', view: 'cutaway', layer: 'controls', controlId: 'SAT-04', exerciseId: undefined })
        } else if (player.timeline) {
          focusDecision.current = true
          player.seek(player.timeline.gate)
        }
        break
      case 'control':
        exitGuide()
    }
  }

  function closeCard() {
    returnFocus.current = true
    navigate({ card: false })
  }

  useEffect(() => {
    if (route.card || !returnFocus.current) return
    returnFocus.current = false
    const trigger = cardTrigger.current
    const available = trigger?.isConnected && !trigger.hidden && trigger.offsetParent && trigger.matches('button, a[href], input, select, [tabindex]:not([tabindex="-1"])')
    if (available) trigger.focus({ preventScroll: true })
    if (!available || document.activeElement !== trigger) document.querySelector<HTMLElement>('.footnote-actions .text-button')?.focus({ preventScroll: true })
  }, [route.card])

  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && route.card && route.section === 'atlas' && !(event.target as HTMLElement)?.matches('input,textarea,select,[contenteditable]')) closeCard()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  })

  const actions: AtlasActions = {
    selectAsset: (id, from) => {
      cardTrigger.current = from ?? document.activeElement as HTMLElement | null
      navigate({ section: route.section === 'exercises' ? 'exercises' : 'atlas', assetId: id, scenarioId: undefined, controlId: undefined, view: preferredView(mission, id), card: true })
    },
    selectScenario: id => {
      const scenario = mission.scenarios.find(item => item.id === id)
      if (!scenario) return
      const assetId = route.assetId && scenario.assetIds.includes(route.assetId) ? route.assetId : scenario.assetIds[0]
      navigate({ section: 'atlas', assetId, scenarioId: id, controlId: undefined, view: preferredView(mission, assetId), layer: 'threats', card: true })
    },
    inspectScenarioAsset: id => {
      const scenario = mission.scenarios.find(item => item.id === route.scenarioId)
      if (!scenario?.assetIds.includes(id)) return
      navigate({ section: 'atlas', assetId: id, view: 'close', layer: 'threats', controlId: undefined, card: true })
    },
    selectControl: id => {
      const linked = controlAssets(mission, id)
      const assetId = linked.find(item => item.id === route.assetId)?.id ?? mission.scenarios.find(item => item.controlIds.includes(id))?.assetIds[0]
      const scenarioId = mission.scenarios.find(item => item.id === route.scenarioId && item.controlIds.includes(id))?.id
      navigate({ assetId, controlId: id, scenarioId, view: route.assetId === assetId ? route.view : preferredView(mission, assetId), layer: 'controls', card: true })
    },
    back: () => { if (depth.current) history.back(); else navigate({ card: true, assetId: undefined, scenarioId: undefined, controlId: undefined, view: 'exterior', layer: 'structure' }) },
    mitigate: scenarioId => navigate({ section: 'matrix', matrixMode: 'mitigations', scenarioId, controlId: undefined, filter: 'all' }),
    showMatrix: id => navigate({ section: 'matrix', controlId: id ?? route.controlId, matrixMode: 'controls', filter: 'all' }),
    showAtlas: (id, controlId) => {
      const linked = controlId ? controlAssets(mission, controlId) : []
      const assetId = id ?? linked.find(item => item.id === route.assetId)?.id ?? mission.scenarios.find(item => controlId && item.controlIds.includes(controlId))?.assetIds[0] ?? route.assetId
      navigate({ section: 'atlas', assetId, controlId, scenarioId: undefined, view: preferredView(mission, assetId), layer: controlId ? 'controls' : 'structure', card: true })
    },
    assess: id => { setControlLogTab('assessment'); navigate({ section: 'worklog', controlId: id, worklogRisk: false }) },
    risk: id => navigate({ section: 'worklog', scenarioId: id, controlId: undefined, worklogRisk: true }),
    riskSummary: id => <RiskSummary workspace={workspace} missionId={mission.id} scenarioId={id} />,
    exercise: chooseExercise,
    beginStory: id => navigate({ ...defaultRoute(mission.id), section: 'exercises', story: true, guided: undefined, exerciseId: id, assetId: undefined, scenarioId: undefined, controlId: undefined }),
    trace: assetId => navigate({ section: 'atlas', view: 'overview', layer: 'links', assetId, controlId: undefined, scenarioId: undefined, card: true }),
    openLibrary: shelf => navigate({ ...defaultRoute(mission.id), section: 'library', shelf, guided: undefined, exerciseId: undefined, assetId: undefined, scenarioId: undefined, controlId: undefined }),
  }

  const statusFor = (id: string): Status => statusOf(latestAssessment(workspace, mission.id, id))
  const changeSection = (section: Section) => {
    if (section === 'library') return actions.openLibrary?.('controls')
    if (section === 'exercises' && story) return chooseExercise()
    if (section === 'stations') {
      if (route.section !== 'stations') navigate({
        section, station: 'north', part: 'tracking', card: true, guided: undefined,
        assetId: undefined, scenarioId: undefined, controlId: undefined, exerciseId: undefined,
        view: 'exterior', layer: 'structure',
      })
    } else navigate({ section, card: true, guided: undefined })
  }
  const closePanel = () => navigate({ section: 'atlas', guided: undefined, exerciseId: undefined })
  const detail = (id: string) => <AssessmentDetails workspace={workspace} missionId={mission.id} controlId={id} />
  const coverage = <Coverage workspace={workspace} mission={mission} />
  const guide = step && <GuidedDemo step={step} decisionReached={decisionReached} advance={advanceGuide} exit={exitGuide}
    criteria={reviewingCriteria ? mission.controls.find(item => item.id === route.controlId) : undefined}
    resume={reviewingCriteria && decisionReached ? () => chooseExercise('H2') : undefined} />
  const startGuide = supportsGuidedDemo(mission) && route.section === 'atlas' && route.view === 'exterior' && !route.assetId
    ? () => navigate({ ...defaultRoute(demoMission.id), guided: true, assetId: 'antenna', scenarioId: undefined, controlId: undefined, exerciseId: undefined })
    : undefined

  return <div className="app-shell">
    <a className="skip-link" href="#workspace">{t("Siirry työtilaan")}</a>
    <Header mission={mission} missions={missions} section={route.section} changeSection={changeSection} changeMission={id => navigate({ ...defaultRoute(id), assetId: undefined, scenarioId: undefined, controlId: undefined, exerciseId: undefined })} actions={actions} />
    {navigation.missing.length > 0 && <div className="banner" role="status"><CircleAlert size={18} /><span>{t("Kohdetta ei löytynyt. Avattiin lähin käytettävissä oleva näkymä.")}</span><button type="button" className="icon-button" aria-label={t("Sulje ilmoitus")} onClick={() => navigate({}, true)}><X size={16} /></button></div>}
    {failure && <div className="banner" role="alert"><CircleAlert size={18} /><span>{t("Paikallinen tallennus ·")} {t(failure)}</span></div>}
    {story && exercise && player.timeline ? <Suspense fallback={<main id="workspace" aria-busy="true">{story.title}</main>}>
      <MissionStory key={exercise.id} story={story} mission={mission} exercise={exercise} player={player}
        workspace={workspace} update={update} actions={actions} choose={chooseExercise} close={closePanel} />
    </Suspense> : route.section === 'library' ? <main id="workspace" className="library-workspace" tabIndex={-1}>
      <Suspense fallback={<div aria-busy="true">{t('Kirjasto')}</div>}>
        <Library mission={mission} actions={actions} statusFor={statusFor} shelf={route.shelf ?? 'controls'} />
      </Suspense>
    </main> : route.section === 'matrix' && route.matrixMode === 'review' ? <main id="workspace" className="review-workspace" tabIndex={-1}>
      <Suspense fallback={<div aria-busy="true">{t('Mission matriisi')}</div>}>
        {(ready || failure) && <RiskReview key={mission.id} recordsAvailable={ready} mission={mission} workspace={workspace} route={route} navigate={navigate} actions={actions} />}
      </Suspense>
    </main> : route.section === 'stations' ? <main id="workspace" className="station-workspace" tabIndex={-1}>
      <Suspense fallback={<div aria-busy="true">{t('Maa-asemat')}</div>}>
        <GroundStations station={route.station ?? 'north'} part={route.part ?? 'tracking'} mission={mission}
          navigate={next => navigate(next)} actions={actions} />
      </Suspense>
    </main> : <main id="workspace" className={`workbench workspace-${route.section} ${route.card ? 'has-card' : ''}`} tabIndex={-1}>
      <Viewport key={`${mission.id}-${replay}`} mission={mission} route={route} stageRef={stage} deviceTest={deviceTest} replay={replay} openSky={startGuide && !deviceTest && !replay ? openSky : undefined} onSelect={(id, from) => {
        if (!deviceTest || from) actions.selectAsset(id, from)
      }} onView={view => {
        const assetId = view === 'close' && !route.assetId ? mission.assets.find(asset => asset.kind === 'Satelliitin osa')?.id : route.assetId
        navigate({ view, assetId })
      }}
        onLayer={layer => navigate({ layer, section: route.section === 'exercises' ? 'exercises' : 'atlas', card: true, scenarioId: undefined, controlId: undefined })} onExplosion={explosion => navigate({ explosion }, true)}
        onReturn={() => { navigate({ view: 'exterior', assetId: undefined, scenarioId: undefined, controlId: undefined }); setRestore(last => ({ id: last.id + 1 })) }}
        onOpenCard={() => navigate({ card: true, section: 'atlas' })} onStartGuide={deviceTest || replay ? undefined : startGuide} engine={engine} restore={restore} restoreSlider={Boolean(restore.pose)}
        timeline={exercise && !reviewingCriteria ? <ExerciseTimeline player={player} /> : undefined} />
      {route.section === 'matrix' && <Matrix mission={mission} route={route} navigate={navigate} actions={actions} statusFor={statusFor} detail={detail} coverage={coverage} />}
      {inExercise && <Exercises actions={actions} mission={mission} exercise={exercise} player={player} workspace={workspace} update={update} choose={chooseExercise} focus={id => actions.selectAsset(id)} close={closePanel} guide={guide} />}
      {route.section === 'worklog' && <Worklog mission={mission} workspace={workspace} update={update} tab={route.worklogRisk ? 'risk' : controlLogTab} chooseTab={chooseLogTab}
        controlId={route.controlId} scenarioId={route.scenarioId} chooseControl={actions.selectControl} chooseScenario={id => {
          const assetId = mission.scenarios.find(item => item.id === id)?.assetIds[0]
          navigate({ assetId, scenarioId: id, view: preferredView(mission, assetId) })
        }} close={closePanel} />}
      {route.section === 'data' && <DataPanel key={mission.id} mission={mission} workspace={workspace} ready={ready} update={update} close={closePanel} />}
      {deviceTest
        ? <Suspense fallback={<aside className="side-panel" aria-busy="true" />}><DeviceTestPanel stage={stage} resetCamera={() => setRestore(last => ({ id: last.id + 1 }))} /></Suspense>
        : replay ? <Suspense fallback={<aside className="side-panel" aria-busy="true" />}><StarlinkReplayPanel engine={engine} /></Suspense>
        : route.section === 'atlas' && route.card && <Inspector mission={mission} route={route} actions={actions} close={closeCard} statusFor={statusFor} detail={detail} coverage={coverage} guide={guide} />}
    </main>}
  </div>
}

function navigationUrl(local: unknown) {
  return new URL(typeof local === 'string' && local.startsWith(`${location.pathname}?`) ? local : location.href, location.origin)
}
