import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUp, Check, ChevronRight, Crosshair, Download, FileSearch, Grid3X3, Link2, Printer, Search, X } from 'lucide-react'
import { fieldNote } from '../data/fieldNotes.ts'
import { say } from '../data/stories.ts'
import { functions, normalizeSearch, statuses } from '../domain/mission.ts'
import type { Mission, ThreatScenario } from '../domain/mission.ts'
import type { Workspace } from '../domain/schema.ts'
import type { Route } from '../domain/navigation.ts'
import { matchesFilter, missionReview, verificationPreview } from '../domain/review.ts'
import type { MissionReview, ReviewControl, ReviewFilter, ReviewRow } from '../domain/review.ts'
import { language, t } from '../i18n.ts'
import type { AtlasActions } from './Inspector.tsx'
import { ReviewPrint } from './ReviewPrint.tsx'
import { FieldNote } from './FieldNote.tsx'
import { statusDetails, StatusPill } from './primitives.tsx'
import { saveBlob } from './download.ts'
import { ratingText, reviewBrief, reviewOrder, reviewScope } from './reviewBrief.ts'
import './risk-review.css'

interface Props {
  mission: Mission
  workspace: Workspace
  recordsAvailable: boolean
  route: Route
  navigate: (next: Partial<Route>) => void
  actions: AtlasActions
}

const filters: Record<ReviewFilter, string> = {
  all: say('All scenarios', 'Kaikki riskitilanteet'),
  shared: say('Shared controls', 'Yhteiset suojaukset'),
  gap: say('Recorded gaps', 'Kirjatut puutteet'),
  unassessed: say('Unassessed controls', 'Arvioimattomat suojaukset'),
  elevated: say('Residual risk ≥ 10', 'Jäännösriski ≥ 10'),
  actions: say('Open actions', 'Avoimet toimet'),
}

function CheckMark({ check, active, selected, pick }: {
  check: ReviewControl; active: boolean; selected: boolean; pick: (id: string) => void
}) {
  const { control, status, scenarios } = check
  const { tone, icon: Icon } = statusDetails[status]
  const shared = scenarios.length > 1
  const label = [control.id, t(control.function), t(control.title), t(status), shared && say('Shared', 'Yhteinen')].filter(Boolean).join(' · ')
  return <button type="button" className={`review-mark status-${tone}`} data-shared={shared} data-linked={active}
    aria-label={label} title={label} aria-pressed={active && selected} aria-controls="review-detail" onClick={() => pick(control.id)}>
    <Icon size={13} aria-hidden="true"/><span>{control.id}</span>
    {shared && <Link2 size={12} aria-hidden="true"/>}
  </button>
}

function ScenarioRow({ row, selected, activeId, pick }: {
  row: ReviewRow; selected: boolean; activeId?: string; pick: (id?: string) => void
}) {
  return <div className="review-row" role="group" aria-label={t(row.scenario.title)} data-selected={selected}>
    <button type="button" className="review-name" aria-pressed={selected} aria-controls="review-detail" onClick={() => pick()}>
      {t(row.scenario.title)}{selected && <ChevronRight size={16} aria-hidden="true"/>}
      <span className="sr-only">{t('Jäännösriski')} {ratingText(row.residual)}</span>
    </button>
    {functions.map(phase => {
      const checks = row.checks.filter(c => c.control.function === phase)
      return <div className="review-cell" key={phase}>
        {checks.length ? checks.map(check => <CheckMark key={check.control.id} check={check} active={activeId === check.control.id} selected={selected} pick={pick}/>)
          : <span aria-hidden="true">—</span>}
      </div>
    })}
    <span aria-hidden="true" className={`review-score${row.residual && row.residual.score >= 10 ? ' elevated' : ''}`}>{row.residual?.score ?? '—'}</span>
  </div>
}

function Preview({ review, id }: { review: MissionReview; id: string }) {
  const preview = verificationPreview(review, id)
  if (!preview) return null
  return <details className="review-preview">
    <summary>{say(`What if ${id} is verified?`, `Mitä jos ${id} todennetaan?`)}</summary>
    <p>{say('Checks still awaiting verification, now and after this one check.', 'Todentamista odottavat suojaukset nyt ja tämän tarkistuksen jälkeen.')}</p>
    <dl>
      {preview.affected.map(({ scenario, before, after }) => <div key={scenario.id}>
        <dt>{t(scenario.title)}</dt><dd>{before} → {after}</dd>
      </div>)}
      <div><dt>{say('Distinct controls across the mission', 'Eri suojauksia koko missiossa')}</dt><dd>{preview.before} → {preview.after}</dd></div>
    </dl>
    <p>{say('Preview only. Assessments and risk ratings stay unchanged.', 'Esikatselu ei muuta arviointeja tai riskipisteitä.')}</p>
  </details>
}

function ReviewDetail({ row, review, chosen, mission, actions, navigate, selectRelated }: Pick<Props, 'mission' | 'actions' | 'navigate'> & {
  row: ReviewRow; review: MissionReview; chosen?: ReviewControl; selectRelated: (s: ThreatScenario) => void
}) {
  const { scenario, checks } = row
  const next = chosen ?? row.next
  const note = fieldNote(mission, scenario, language)
  const shared = (chosen ? [chosen] : checks).filter(c => c.scenarios.length > 1)
  const openActions = checks.reduce((total, c) => total + c.openActions, 0)
  return <>
    <div className="review-detail-bar">
      <span>{say('Selected scenario', 'Valittu riskitilanne')}</span>
      <button className="text-button" type="button" onClick={() => actions.selectScenario(scenario.id)}>
        <Crosshair size={15} aria-hidden="true"/>{t('Näytä 3D:ssä')}
      </button>
    </div>
    <h2 id="review-title">{t(scenario.title)}</h2>
    <p className="review-impact">{t(scenario.impact)}</p>
    {note ? <FieldNote note={note}/> : <div className="review-observation">
      <h3>{say('Observation', 'Havainto')}</h3><p>{t(scenario.observation)}</p>
      <h3>{say('Alternative explanation', 'Vaihtoehtoinen selitys')}</h3><p>{t(scenario.alternative)}</p>
    </div>}
    <section className="review-next">
      {next ? <>
        <div className="review-next-head"><h3><FileSearch size={16} aria-hidden="true"/>{chosen ? say('Selected control', 'Valittu suojaus') : say('Check next', 'Tarkista seuraavaksi')}</h3>
          <StatusPill status={next.status}/></div>
        <h4><span className="mono">{next.control.id}</span> {t(next.control.title)}</h4>
        <p>{t(next.control.acceptance)}</p>
        <small>{say('Owner', 'Vastuu')} · {t(next.control.role)}</small>
        <Preview key={next.control.id} review={review} id={next.control.id}/>
      </> : <h3><Check size={16} aria-hidden="true"/>{checks.every(c => c.status === 'Ei sovellu')
        ? say('All linked controls are excluded', 'Kaikki suojaukset on rajattu pois')
        : say('All controls in scope are verified', 'Kaikki mukana olevat suojaukset on todennettu')}</h3>}
      <div className="review-buttons">
        {next && actions.assess && <button type="button" className="button primary" onClick={() => actions.assess?.(next.control.id)}>{t('Arvioi')} {next.control.id}</button>}
        <button type="button" className="button" onClick={() => navigate({
          matrixMode: 'mitigations', scenarioId: scenario.id, assetId: scenario.assetIds[0], controlId: next?.control.id, layer: 'threats', filter: 'all',
        })}>{say('View mitigations', 'Näytä mitigointi')}<ArrowRight size={14} aria-hidden="true"/></button>
      </div>
      {openActions > 0 && <small>{say('Open actions for these controls', 'Suojausten avoimet toimet')} · {openActions}</small>}
    </section>
    {shared.length > 0 && <section className="review-related">
      <h3><Link2 size={15} aria-hidden="true"/>{say('Where else does this matter?', 'Mihin muuhun tämä vaikuttaa?')}</h3>
      {mission.scenarios.filter(s => s.id !== scenario.id && shared.some(c => c.scenarios.includes(s))).map(s =>
        <button type="button" key={s.id} onClick={() => selectRelated(s)}>
          <span><span className="mono">{shared.filter(c => c.scenarios.includes(s)).map(c => c.control.id).join(' · ')}</span>
            {t(s.title)}</span><ChevronRight size={16} aria-hidden="true"/>
        </button>)}
    </section>}
    <section className="review-ratings">
      <h3>{say('Saved ratings', 'Tallennetut arviot')}</h3>
      <dl>
        <div><dt>{t('Lähtöriski')}</dt><dd>{ratingText(row.inherent)}</dd></div>
        <div><dt>{t('Jäännösriski')}</dt><dd>{ratingText(row.residual)}</dd></div>
      </dl>
      {actions.risk && <button type="button" className="text-button" onClick={() => actions.risk?.(scenario.id)}>{t('Arvioi riski')}<ArrowRight size={14} aria-hidden="true"/></button>}
    </section>
  </>
}

export default function RiskReview({ mission, workspace, route, navigate, actions, recordsAvailable }: Props) {
  // Keep selection in navigation. Derive rows from the current records, never copy ratings into component state.
  // https://react.dev/learn/you-might-not-need-an-effect#updating-state-based-on-props-or-state
  const review = useMemo(() => missionReview(mission, workspace), [mission, workspace])
  const [filter, setFilter] = useState<ReviewFilter>('all')
  const [query, setQuery] = useState('')
  const detail = useRef<HTMLElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const needle = normalizeSearch(query.trim())
  const rows = review.rows.filter(row => matchesFilter(row, filter) && (!needle || normalizeSearch([
    t(row.scenario.title), ...row.checks.flatMap(c => [c.control.id, t(c.control.title), t(c.control.role)]),
    fieldNote(mission, row.scenario, language)?.source,
  ].join(' ')).includes(needle)))
  const current = rows.find(row => row.scenario.id === route.scenarioId)
    ?? rows.find(row => row.checks.some(c => c.control.id === route.controlId)) ?? rows[0]

  const chosen = current?.checks.find(c => needle && normalizeSearch(c.control.id) === needle)
    ?? current?.checks.find(c => c.control.id === route.controlId)
  const active = chosen ?? current?.next

  // Align a restored selection before painting. https://react.dev/reference/react/useLayoutEffect
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [])
  useLayoutEffect(() => {
    const grid = list.current
    const row = grid?.querySelector<HTMLElement>('[data-selected=true]')
    if (grid && row) {
      const y = row.getBoundingClientRect().top - grid.getBoundingClientRect().top
      if (y < 0 || y + row.offsetHeight > grid.clientHeight) grid.scrollTop += y - 10
    }
    detail.current?.scrollTo(0, 0)
  }, [current?.scenario.id, chosen?.control.id, filter, needle])

  function reset() { setFilter('all'); setQuery('') }
  function select(s: ThreatScenario, controlId?: string, related = false) {
    if (related) reset()
    if (controlId && needle && normalizeSearch(controlId) !== needle) setQuery('')
    navigate({ scenarioId: s.id, assetId: s.assetIds[0], controlId, layer: 'threats' })
    if (related || matchMedia('(max-width: 930px)').matches) {
      detail.current?.focus({ preventScroll: true })
      detail.current?.scrollIntoView({ block: 'start' })
    }
  }
  function download() {
    const text = reviewBrief(mission, review, new Date())
    saveBlob('orbit-atlas-risk-review.txt', new Blob([text], { type: 'text/plain;charset=utf-8' }))
  }
  return <div className="review">
    <header className="review-header">
      <div>
        <button type="button" className="text-button" onClick={() => navigate({ matrixMode: 'controls', filter: 'all' })}>
          <ArrowLeft size={14} aria-hidden="true"/>{t('Suojausmatriisi')}
        </button>
        <h1>{say('Risk review', 'Riskikatsaus')}<span>{t(mission.name)}</span></h1>
      </div>
      <div className="review-tools">
        {current && recordsAvailable && <button type="button" className="button review-print-button"
          aria-label={say('Print scenario or save PDF', 'Tulosta tilanne tai tallenna PDF')}
          title={say('Print scenario or save PDF', 'Tulosta tilanne tai tallenna PDF')} onClick={() => window.print()}>
          <Printer size={15} aria-hidden="true"/><span>{say('Print scenario', 'Tulosta tilanne')}</span>
        </button>}
        {recordsAvailable && <button type="button" className="button" onClick={download}><Download size={15} aria-hidden="true"/>
          {say('Full report', 'Koko raportti')} <span>TXT</span></button>}
        <button type="button" className="icon-button" aria-label={t('Sulje matriisi')} onClick={() => navigate({ section: 'atlas', matrixMode: 'controls' })}><X size={19}/></button>
      </div>
    </header>
    {!recordsAvailable && <p role="status">{say('Local records are unavailable. Showing the catalogue without assessments.', 'Tallennuksia ei voi lukea. Luettelo näytetään ilman arviointeja.')}</p>}
    <div className="review-layout">
      <section className="review-browser" aria-label={say('Scenario comparison', 'Tilanteiden vertailu')}>
        <div className="review-counts">
          <div><Grid3X3 size={15} aria-hidden="true"/><b>{review.rows.length}</b> {say('scenarios', 'tilannetta')}</div>
          <div><b>{review.controls.length}</b> {say('controls', 'suojausta')}</div>
          <div><Link2 size={15} aria-hidden="true"/><b>{review.shared}</b> {say('shared', 'yhteistä')}</div>
        </div>
        <div className="review-filters">
          <label><Search size={16} aria-hidden="true"/><span className="sr-only">{say('Search scenarios', 'Hae riskitilanteita')}</span>
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={say('Risk, control, owner or source', 'Riski, suojaus tai lähde')}/>
          </label>
          <select aria-label={say('Filter scenarios', 'Suodata tilanteita')} value={filter} onChange={event => setFilter(event.target.value as ReviewFilter)}>
            {Object.entries(filters).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
          </select>
        </div>
        <div className="review-legend">
          {statuses.map(status => {
            const count = review.controls.filter(c => c.status === status).length
            const { icon: Icon, tone } = statusDetails[status]
            return count || ['Puute','Todennettu'].includes(status)
              ? <span key={status} className={`legend-${tone}`}><Icon size={13} aria-hidden="true"/>{t(status)} <b>{count}</b></span> : null
          })}
        </div>
        <div className="review-columns" aria-hidden="true">
          <span>{say('Risk scenario', 'Riskitilanne')} · {rows.length}</span>
          <span>{t('Ehkäise')}</span><span>{t('Havaitse')}</span><span>{say('Recover', 'Palauta')}</span><span>{say('Residual', 'Jäännösriski')}</span>
        </div>
        <div ref={list} className="review-list" role="group" aria-label={say('Risk scenarios', 'Riskitilanteet')}>
          {rows.map(row => <ScenarioRow key={row.scenario.id} row={row} selected={row === current} activeId={active?.control.id} pick={id => select(row.scenario, id)}/>)}
          {!rows.length && <div className="review-empty" role="status">
            <p>{say('No scenarios match this selection.', 'Valintaan sopivia riskitilanteita ei löytynyt.')}</p>
            <button type="button" className="button" onClick={reset}>{say('Show all scenarios', 'Näytä kaikki tilanteet')}</button>
          </div>}
        </div>
        <details className="review-method">
          <summary>{say('How to read this matrix', 'Näin luet matriisia')}</summary>
          <p>{reviewScope}</p><p>{reviewOrder}</p>
          <p>{say('The totals and report cover the full mission. A link icon marks controls used by several scenarios. Each counts once. The next check prioritises gaps, then the control linked to the most scenarios.',
            'Luvut ja raportti kattavat koko mission. Linkkikuvake merkitsee useaan tilanteeseen liittyvää suojausta. Kukin lasketaan kerran. Tarkistuksessa ensin tulevat puutteet, sitten useimpaan tilanteeseen liittyvä suojaus.')}</p>
          <p>{say('Source notes give context. Exercise questions and the review order are local to Orbit Atlas. Verification requires separate evidence.',
            'Lähteet antavat taustatietoa. Harjoituskysymykset ja käsittelyjärjestys ovat demon omia. Todentaminen vaatii erillistä näyttöä.')}</p>
        </details>
      </section>
      {current && <section className="review-detail" id="review-detail" ref={detail} tabIndex={-1} aria-labelledby="review-title">
        <ReviewDetail key={current.scenario.id} row={current} review={review} chosen={chosen} mission={mission} navigate={navigate} actions={actions} selectRelated={s => select(s, chosen?.control.id, true)}/>
        <button type="button" className="text-button review-up" onClick={() => {
          list.current?.querySelector<HTMLButtonElement>('.review-name[aria-pressed=true]')?.focus({ preventScroll: true })
          list.current?.closest('section')?.scrollIntoView()
        }}><ArrowUp size={15} aria-hidden="true"/>{say('Back to scenarios', 'Takaisin tilanteisiin')}</button>
      </section>}
    </div>
    {current && recordsAvailable && <ReviewPrint mission={mission} row={current}/>}
  </div>
}
