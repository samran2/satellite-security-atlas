import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Crosshair, Pause, Play, RotateCcw, X } from 'lucide-react'
import { say } from '../data/stories.ts'
import type { MissionStory as Story } from '../data/stories.ts'
import { t } from '../i18n.ts'
import type { View } from '../domain/navigation.ts'
import { defaultRoute } from '../domain/navigation.ts'
import type { Mission, Exercise } from '../domain/mission.ts'
import type { Workspace } from '../domain/schema.ts'
import type { UpdateWorkspace } from '../domain/useWorkspace.ts'
import type { AtlasRenderer } from '../scene/renderer.ts'
import type { AtlasActions } from './Inspector.tsx'
import { Exercises } from './Exercises.tsx'
import type { Player } from './Exercises.tsx'
import GroundStations from './GroundStations.tsx'
import { Viewport } from './Viewport.tsx'
import './mission-story.css'

interface Props {
  story: Story
  mission: Mission
  exercise: Exercise
  player: Player
  workspace: Workspace
  update: UpdateWorkspace
  actions: AtlasActions
  choose: (id?: string) => void
  close: () => void
}

export default function MissionStory({ story, mission, exercise, player, workspace, update, actions, choose, close }: Props) {
  const { timeline, state, atGate, playing, complete } = player
  const scene = useRef<HTMLElement>(null)
  const stage = useRef<HTMLElement>(null)
  const engine = useRef<AtlasRenderer | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [target, setTarget] = useState<{ id: string; time?: string }>()
  const [camera, setCamera] = useState({ id: 0 })
  const { index } = state
  useEffect(() => {
    setTarget(undefined)
    if (matchMedia('(max-width: 900px)').matches) scene.current?.scrollIntoView({ block: 'start' })
  }, [index, player.resetCount, player.seed])
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [exercise.id])
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]') && !event.defaultPrevented
        && !(event.target as HTMLElement)?.matches('input,textarea,select')) close()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [close])
  if (!timeline?.events[index]) return null
  const event = timeline.events[index]
  const station = story.shots[index] === 'ground'
  const assetId = target ? target.id : story.shots[index]
  const ground = assetId === 'ground'
  const asset = mission.assets.find(item => item.id === assetId)
  const view: View = asset?.kind !== 'Satelliitin osa' ? 'overview'
    : assetId === 'receiver' && index === timeline.gate ? 'cutaway' : 'close'
  const epoch = Date.parse(timeline.events[0].time)
  const displayedTime = target?.time ?? event.time
  const elapsed = (Date.parse(displayedTime) - epoch) / 1000
  const route = { ...defaultRoute(mission.id), assetId, view }
  const focus = (id: string, time?: string) => {
    player.seek(index)
    setTarget({ id, time })
    setCamera(last => ({ id: last.id + 1 }))
    if (matchMedia('(max-width: 900px)').matches) scene.current?.scrollIntoView({ block: 'start' })
  }
  const next = index === 4 && exercise.id === 'H2' ? say('Verify the next contact', 'Varmista seuraava yhteys')
    : index === timeline.gate - 1 ? say('Make a decision', 'Tee päätös')
    : index === timeline.gate ? say('Check the outcome', 'Tarkista tulos')
    : index === 1 && exercise.id === 'H2' ? say('Follow the command link', 'Seuraa komentolinkkiä')
    : say('Next observation', 'Seuraava havainto')
  const transport = <div className="story-transport">
    <button className="icon-button" aria-label={say('Previous scene', 'Edellinen näkymä')} disabled={index === 0} onClick={() => player.seek(index - 1)}><ArrowLeft size={17} /></button>
    <button className="icon-button" disabled={atGate} aria-label={complete ? say('Restart story', 'Aloita tarina alusta') : t(playing ? 'Tauota harjoitus' : 'Toista harjoitus')}
      onClick={complete ? player.reset : player.toggle}>{complete ? <RotateCcw size={17} /> : playing ? <Pause size={17} /> : <Play size={17} />}</button>
    <div className="story-clock"><strong>{displayedTime.slice(11, 19)} UTC</strong><small>{target?.time ? say('Observation', 'Havainto') : say('Simulation', 'Simulaatio')} · +{elapsed} s</small></div>
    <button className="icon-button" aria-label={say('Next scene', 'Seuraava näkymä')} disabled={atGate || complete} onClick={() => player.seek(index + 1)}><ArrowRight size={17} /></button>
  </div>

  return <main className="workbench story-workspace" id="workspace" tabIndex={-1}>
    <section className="story-stage" ref={scene} aria-label={say('Mission replay', 'Mission toisto')}>
      {ground ? <GroundStations station="north" part="tracking" storyTime={elapsed} mission={mission}
        navigate={() => {}} actions={actions} /> :
        <Viewport mission={mission} route={route} stageRef={stage} deviceTest={false} replay={false}
          engine={engine} storyClock={{ epoch, elapsed }} restore={camera} restoreSlider={false}
          onSelect={id => focus(id)} onView={() => {}} onReturn={() => setTarget(undefined)}
          onOpenCard={close} onLayer={() => {}} onExplosion={() => {}} timeline={transport} />}
      {ground && <div className="station-transport">{transport}</div>}
      {target && <button className="button story-return" onClick={() => setTarget(undefined)}><Crosshair size={15}/>{station ? 'Frost Valley' : say('Return to scene', 'Takaisin näkymään')}</button>}
    </section>
    <Exercises mission={mission} exercise={exercise} player={player} workspace={workspace} update={update} choose={choose}
      actions={actions} focus={focus} close={close} story={story}
      chapter={<div className="chapter">
        <div className="chapter-nav"><button type="button" className="text-button" onClick={() => choose()}><ArrowLeft size={14} />{say('Mission stories', 'Missiotarinat')}</button>
          <button type="button" className="icon-button" onClick={close} aria-label={say('Exit mission', 'Poistu missiosta')}><X size={19} /></button></div>
        <div className="chapter-track">{timeline.events.map((item, i) => <button key={item.id} type="button"
          className={i <= index ? 'passed' : ''} disabled={i > timeline.gate && !state.decision}
          aria-label={`${i + 1}. ${t(item.phase)}`} aria-current={index === i ? 'step' : undefined}
          onClick={() => player.seek(i)} />)}</div>
        <p className="card-kicker" aria-live="polite" aria-atomic="true">{exercise.id} · {index + 1} / {timeline.events.length} · {t(event.phase)}</p>
        <h2 tabIndex={-1} ref={heading}>{story.title}</h2>
        <p>{index === 0 ? story.stakes : complete ? story.debrief : story.hook}</p>
      </div>}
      advance={!atGate && !complete && <button className="button primary story-advance" type="button" onClick={() => player.seek(index + 1)}>{next}<ArrowRight size={16} /></button>}
    />
  </main>
}
