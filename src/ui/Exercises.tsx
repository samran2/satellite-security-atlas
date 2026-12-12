import { t } from '../i18n.ts'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowDownToLine, ArrowLeft, ArrowRight, Check, Clock3, Crosshair, Download, Pause, Play, RotateCcw, SkipBack, SkipForward, X } from 'lucide-react'
import { decide, initialExerciseState, makeTimeline, reportContext, reportEventIssue, seek } from '../domain/exercise.ts'
import type { Exercise, Mission } from '../domain/mission.ts'
import type { ExerciseRun, Workspace } from '../domain/schema.ts'
import type { UpdateWorkspace } from '../domain/useWorkspace.ts'
import { downloadExerciseReport, reportObservations } from './exerciseReport.ts'

import type { AtlasActions } from './Inspector.tsx'
import { edition, say, selectedEvidence, storyFor } from '../data/stories.ts'
import type { MissionStory } from '../data/stories.ts'

const MissionBrief = lazy(() => import('./MissionBrief.tsx'))

export function useExercise(mission: Mission, exercise: Exercise | undefined, reviewingCriteria: boolean, story = false) {
  const [seed, setSeed] = useState(1842)
  const [state, setState] = useState(initialExerciseState)
  const [playing, setPlaying] = useState(false)
  const [resetCount, setResetCount] = useState(0)
  const timeline = useMemo(() => exercise && makeTimeline(exercise, seed, new Set(mission.assets.map(asset => asset.id)), mission.id === 'kiertorata-01'), [mission, exercise, seed])
  const atGate = Boolean(timeline && state.index === timeline.gate && !state.decision)
  const complete = Boolean(timeline && state.decision && state.index === timeline.events.length - 1)

  useEffect(() => { setState(initialExerciseState); setPlaying(false) }, [exercise?.id, mission.id, seed, story])
  useEffect(() => {
    if (!playing || !timeline || atGate || complete || reviewingCriteria) return
    const id = window.setInterval(() => {
      if (!document.hidden) setState(previous => seek(timeline, previous, previous.index + 1))
    }, story ? 8000 : 1750)
    return () => window.clearInterval(id)
  }, [playing, timeline, atGate, complete, reviewingCriteria, story])
  useEffect(() => { if (atGate || complete || reviewingCriteria) setPlaying(false) }, [atGate, complete, reviewingCriteria])

  return {
    seed, setSeed, timeline, state, playing, atGate, complete, resetCount, reviewingCriteria,
    toggle: () => setPlaying(value => !value),
    seek: (index: number) => { if (timeline) { setPlaying(false); setState(previous => seek(timeline, previous, index)) } },
    choose: (id: string) => { if (timeline) setState(previous => decide(timeline, previous, id)) },
    reset: () => { setState(initialExerciseState); setPlaying(false); setResetCount(value => value + 1) },
  }
}

export type Player = ReturnType<typeof useExercise>

function clock(iso: string) { return `${iso.slice(11, 19)} UTC` }

export function ExerciseTimeline({ player }: { player: Player }) {
  const { timeline, state, atGate, complete } = player
  if (!timeline) return null
  return <div className="timeline" aria-label={t("Harjoituksen aikajana")}>
    <button className="icon-button" type="button" title={t("Aloita harjoitus alusta")} aria-label={t("Aloita harjoitus alusta")} onClick={player.reset}><RotateCcw size={15} /></button>
    <button className="icon-button" type="button" aria-label={t("Edellinen tapahtuma")} disabled={state.index === 0} onClick={() => player.seek(state.index - 1)}><SkipBack size={15} /></button>
    <button className="icon-button play-button" type="button" aria-label={t(player.playing ? 'Tauota harjoitus' : 'Toista harjoitus')} disabled={atGate || complete} onClick={player.toggle}>{player.playing ? <Pause size={16} /> : <Play size={16} />}</button>
    <button className="icon-button" type="button" aria-label={t("Seuraava tapahtuma")} disabled={atGate || complete} onClick={() => player.seek(state.index + 1)}><SkipForward size={15} /></button>
    <input type="range" aria-label={t("Harjoituksen tapahtuma")} min={0} max={timeline.events.length - 1} value={state.index} onChange={event => player.seek(Number(event.target.value))} />
    <output className="mono">{state.index + 1}/{timeline.events.length}</output>
  </div>
}

export function Exercises({ mission, exercise, player, workspace, update, choose, focus, close, guide, actions, story, chapter, advance }: {
  actions: AtlasActions; story?: MissionStory; chapter?: ReactNode; advance?: ReactNode
  mission: Mission; exercise?: Exercise; player: Player; workspace: Workspace; update: UpdateWorkspace;
  choose: (id?: string) => void; focus: (id: string, time?: string) => void; close: () => void;
  guide?: ReactNode;
}) {
  const [brief, setBrief] = useState<ExerciseRun>()
  const panel = useRef<HTMLDivElement>(null)
  const [reason, setReason] = useState('')
  const [observationIds, setObservationIds] = useState<string[]>([])
  const [followUp, setFollowUp] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [savedId, setSavedId] = useState<string>()
  const savingId = useRef<string | undefined>(undefined)
  const nextScene = useRef<HTMLDivElement>(null)
  const reportHeading = useRef<HTMLHeadingElement>(null)
  const savedDownload = useRef<HTMLButtonElement>(null)
  const { timeline, state, complete, reviewingCriteria } = player
  const decision = timeline?.decisions.find(item => item.id === state.attempted)
  const events = timeline?.events ?? []
  const event = events[state.index]
  const reports = workspace.runs.filter(run => run.missionId === mission.id && (!exercise || run.exerciseId === exercise.id)).toReversed()
  const saved = Boolean(savedId)
  const guided = Boolean(guide)

  const narrative = storyFor(mission, exercise)
  function selectObservation(id: string, checked: boolean) {
    setObservationIds(previous => checked ? [...previous, id] : previous.filter(key => key !== id))
  }
  const picked = (id: string) => <label className="check-field pick-event">
    <input type="checkbox" checked={observationIds.includes(id)} disabled={saving || saved} onChange={event => selectObservation(id, event.target.checked)} />
    {say('Include in brief', 'Lisää koosteeseen')} · {id}
  </label>
  useEffect(() => {
    if (story) panel.current?.scrollTo(0, 0)
  }, [story, state.index])
  useEffect(() => {
    setBrief(undefined)
    setReason('')
    setObservationIds([])
    setFollowUp('')
    setMessage('')
    setSavedId(undefined)
    savingId.current = undefined
    setSaving(false)
  }, [exercise?.id, mission.id, player.seed, player.resetCount, story])

  useEffect(() => {
    if (story && state.attempted && state.index === timeline?.gate) {
      nextScene.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [story, state.attempted, state.index, timeline?.gate])
  useEffect(() => {
    if (!guided || reviewingCriteria || !complete) return
    const target = saved ? savedDownload.current : reportHeading.current
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'center' })
  }, [guided, reviewingCriteria, complete, saved])

  if (reviewingCriteria) return null

  async function save() {
    if (!exercise || !timeline || !complete || !reason.trim() || !decision?.accepted || savingId.current || saved) return
    setSaving(true)
    setMessage('')
    const report: ExerciseRun = {
      id: crypto.randomUUID(), missionId: mission.id, exerciseId: exercise.id, seed: timeline.seed, completedAt: new Date().toISOString(),
      decision: decision.label, reason: reason.trim(), events: timeline.events,
      observationIds, followUp: followUp.trim(), controlIds: [...new Set(exercise.controls)],
      context: { ...reportContext(mission, exercise, timeline.question), ...(narrative && { edition, evidenceByControl: selectedEvidence(narrative, observationIds) }) },
    }
    savingId.current = report.id
    try {
      await update(previous => ({ ...previous, runs: [...previous.runs, report] }))
      if (savingId.current !== report.id) return
      setSavedId(report.id)
      setMessage('Harjoitusmuistio tallennettu paikallisesti.')
    } catch (error) {
      if (savingId.current === report.id) setMessage(error instanceof Error ? error.message : 'Muistion tallennus epäonnistui.')
    } finally {
      if (savingId.current === report.id) {
        savingId.current = undefined
        setSaving(false)
      }
    }
  }

  return <aside className="side-panel operational-panel" aria-label={t("Harjoitukset")}>
    {!story && <div className="panel-top"><div className="panel-heading"><Clock3 size={17} />{t("Harjoitukset")}</div><button type="button" className="icon-button" aria-label={t("Sulje harjoitukset")} onClick={close}><X size={18} /></button></div>}
    <div className="panel-scroll workspace-content" ref={panel}>
      {guide}
      {!exercise || !timeline ? <>
        {mission.exercises.some(item => storyFor(mission, item)) && <section className="story-list">
          <h2>{say('Mission stories', 'Missiotarinat')}</h2>
          {mission.exercises.map(item => {
            const entry = storyFor(mission, item)
            return entry && <button type="button" className="story-choice" key={item.id} onClick={() => actions.beginStory?.(item.id)}>
              <span className="card-kicker">{item.id} · {say('Interactive', 'Vuorovaikutteinen')}</span><strong>{entry.title}</strong>
              <span>{entry.hook}</span><ArrowRight size={17} />
            </button>
          })}
        </section>}
        <div className="workspace-heading"><h2>{t("Mission harjoitukset")}</h2><p>{t("Harjoittele päätöksiä synteettisillä tapahtumilla.")}</p></div><div className="exercise-grid">
        {mission.exercises.map(item => <button key={item.id} className="exercise-start" type="button" onClick={() => choose(item.id)}><span className="mono">{item.id}</span><strong>{t(item.title)}</strong><small>{item.controls.join(' · ')}</small><ArrowRight size={17} /></button>)}
      </div></> : <>
        {chapter ?? <><button type="button" className="text-button" onClick={() => choose()}><ArrowLeft size={15} />{t("Kaikki harjoitukset")}</button>
        <div className="workspace-heading exercise-heading"><span className="tag">{exercise.id}{t("· Simulaatio")}</span><h2>{t(exercise.title)}</h2><p>{t(exercise.setup)}</p></div>
        <div className="exercise-meta"><label>{t("Siemen")}<input aria-label={t("Harjoituksen siemen")} type="number" min="1" max="2147483647" value={player.seed} onChange={e => { if (e.target.validity.valid && e.target.value) player.setSeed(Number(e.target.value)) }} /></label><span className="mono">{exercise.controls.join(' / ')}</span></div></>}
        {event && !(story && state.index === timeline.gate) && <section className="event-card" aria-label={t("Valittu harjoitustapahtuma")}><div className="card-title-row"><span className="tag">{t(event.phase)}</span><span className={`tag quality-${event.quality}`}>{t(event.quality)}</span></div><h3>{t(event.source)}</h3><p>{t(event.text)}</p>
          <dl className="detail-grid"><div><dt>{t("Tapahtuma-aika")}</dt><dd className="mono">{clock(event.time)}</dd></div><div><dt>{t("Vastaanottoaika")}</dt><dd className="mono">{clock(event.received)}</dd></div></dl>
          {event.uncertainty && <p className="muted">{t(event.uncertainty)}</p>}
          {story && !complete && event.phase !== 'Päätöspiste' && picked(event.id)}
          <div className="tag-list">{event.assetIds.map(id => <button type="button" className="tag clickable" key={id} onClick={() => focus(id)}><Crosshair size={13} /> {t(mission.assets.find(asset => asset.id === id)?.short ?? id)}</button>)}</div>
        </section>}
        {narrative && state.index === timeline.gate && <section className="paired">
          <h3>{say('Evidence explorer', 'Havaintoselain')}</h3>
          <small>{say('Compare observations', 'Vertaa havaintoja')} · {event.time.slice(0, 10)} UTC</small>
          {events.slice(1, 3).map((item, i) => <details key={item.id}>
            <summary><span>{t(item.source)}</span><strong>{narrative.readings[i]}</strong> <time>{clock(item.time)}</time></summary>
            <p>{t(item.text)}</p>
            {story && picked(item.id)}
            <small>{item.id} · {t(item.quality)} · {t('Vastaanottoaika')} {clock(item.received)}</small>
            {item.uncertainty && <p>{t(item.uncertainty)}</p>}
            {item.assetIds[0] && <button type="button" className="text-button" onClick={() => focus(item.assetIds[0], item.time)}>
              <Crosshair size={14} />{say('Locate source', 'Paikanna lähde')}
            </button>}
          </details>)}
          <p>{narrative.contrast}</p>
        </section>}
        {state.index === timeline.gate && <section className="decision-card"><h3 id="exercise-decision" tabIndex={-1}>{t(timeline.question)}</h3><div className="list-rows">{timeline.decisions.map(option => <button className="list-row" type="button" key={option.id} aria-pressed={option.id === state.attempted} onClick={() => player.choose(option.id)}>{option.id === state.decision && <Check size={17} />}{t(option.label)}</button>)}</div>{decision && <p role="status" className={decision.accepted ? 'success-text' : 'warning-text'}>{t(decision.feedback)}</p>}</section>}
        {player.atGate && <p className="muted pause-note">{t("Toisto odottaa päätöstä.")}</p>}
        {guided && state.decision && state.index >= timeline.gate && !complete &&
          <button type="button" className="button primary" onClick={() => player.seek(events.length - 1)}>
            {saved ? t('Avaa tallennettu raportti') : t('Tarkista tulokset ja kirjoita raportti')}<ArrowRight size={15} />
          </button>}
        {story && <div ref={nextScene}>{advance}</div>}
        {narrative && complete && <section className="test-criteria">
          <h3>{say('What does the evidence establish?', 'Mitä näyttö osoittaa?')}</h3>
          {!story && <p>{narrative.debrief}</p>}
          {Object.entries(narrative.criteria).map(([id, summary]) => {
            const control = mission.controls.find(item => item.id === id)
            return control && <details key={id}><summary><strong>{id}</strong> · {summary}</summary>
              <p>{t(control.title)}</p><p>{t(control.acceptance)}</p>
              {story && <div className="tag-list evidence-locations">{events.filter(item => narrative.evidence[id]?.includes(item.id)).map(item =>
                <button className="tag clickable" type="button" key={item.id} onClick={() => focus(item.assetIds[0], item.time)}>
                  <Crosshair size={13} />{item.id} · {clock(item.time)}
                </button>)}</div>}
            </details>
          })}
        </section>}
        {!story && <ol className="event-list" aria-label={t("Harjoituksen tapahtumat")}>{events.map((item, index) => <li key={item.id}><button className="list-row" type="button" aria-current={index === state.index ? 'step' : undefined} disabled={!state.decision && index > timeline.gate} onClick={() => player.seek(index)}><span className="mono">{clock(item.time)}</span><strong>{t(item.phase)}</strong></button></li>)}</ol>}
        {complete && <section className="decision-card">
          <h3 ref={reportHeading} tabIndex={-1}>{t("Harjoitusmuistio")}</h3>
          <p>{t(exercise.requiredEvidence)}</p>
          <label className="form-field">{t("Päätöksen perustelu")}<textarea maxLength={4300} value={reason} onChange={event => setReason(event.target.value)} rows={3} disabled={saving || saved} /></label>
          <fieldset className="work-card" style={{ minInlineSize: 0 }} disabled={saving || saved}>
            <legend>{t("Raporttiin valitut havainnot")}</legend>
            {events.filter(item => item.phase !== 'Päätöspiste').map(item => (
              <label className="check-field" key={item.id}>
                <input type="checkbox" checked={observationIds.includes(item.id)} onChange={event => selectObservation(item.id, event.target.checked)} />
                <span style={{ overflowWrap: 'anywhere' }}>{story && <span className="mono">{item.id} · </span>}<strong>{t(item.source)}</strong> · <span className="mono">{clock(item.time)}</span>
                  <span className="observation-text">
                    {item.phase === 'Tuloksen tarkistus' && <strong>{t('Päätöksen jälkeen')} · </strong>}
                    {t(item.text)}
                  </span>
                  {item.uncertainty && <span className="observation-text">{t(item.uncertainty)}</span>}
                </span>
              </label>
            ))}
          </fieldset>
          {story && !events.some(item => item.phase !== 'Tuloksen tarkistus' && observationIds.includes(item.id)) &&
            <p className="warning-text">{say('Your brief has no observations from before the decision. Select any that informed your choice.',
              'Koosteessa ei ole päätöstä edeltäviä havaintoja. Valitse havainnot, joihin päätöksesi perustui.')}</p>}
          <label className="form-field">{t("Avoimet kysymykset ja jatkotoimet")}<textarea maxLength={4300} value={followUp} onChange={event => setFollowUp(event.target.value)} rows={3} disabled={saving || saved} /></label>
          <button className="button primary" type="button" disabled={!reason.trim() || saving || saved} onClick={() => void save()}><ArrowDownToLine size={16} />{t("Tallenna harjoitusmuistio")}</button>
          {message && <p role="status">{t(message)}</p>}
        </section>}
      </>}
      {reports.length > 0 && <section className="content-block exercise-reports">
        <h3>{t("Tallennetut harjoitusmuistiot")}</h3>
        {reports.map(report => {
          const current = (guided || !!story) && report.id === savedId && complete
          const issue = reportEventIssue(report)
          if (issue) return <p key={report.id} className="warning-text">{issue}</p>
          const observations = reportObservations(report)
          return <details className="saved-item" key={report.id} open={current || undefined}>
            <summary>{report.exerciseId} · {report.completedAt.slice(0, 10)} {clock(report.completedAt)} · {report.id.slice(0, 8)} · {t(report.decision)}</summary>
            {report.context && <p>{t(report.context.missionName)} · {t(report.context.exerciseTitle)} · {t('Aineistoversio')} {report.context.datasetVersion}</p>}
            <p>{report.reason}</p>
            {observations.length > 0 && <ul>{observations.map(item => <li key={item.id}>
              <strong>{t(item.source)}</strong> · <span className="mono">{clock(item.time)}</span>{' '}
              {item.phase === 'Tuloksen tarkistus' && <strong>{t('Päätöksen jälkeen')} · </strong>}
              {t(item.text)}
            </li>)}</ul>}
            {report.followUp && <p><strong>{t("Avoimet kysymykset ja jatkotoimet")}</strong> {report.followUp}</p>}
            <button type="button" className="button brief-open" onClick={() => setBrief(report)}>{say('Open mission brief', 'Avaa missiokooste')}</button>
            <button type="button" className="button" ref={current ? savedDownload : undefined} onClick={() => downloadExerciseReport(report, mission)}>
              <Download size={15} />{t("Lataa harjoitusraportti")}
            </button>
          </details>
        })}
      </section>}
      {brief && <Suspense fallback={null}><MissionBrief run={brief} onClose={() => setBrief(undefined)} /></Suspense>}
    </div>
  </aside>
}
