import { ArrowRight, ArrowUpRight, ChevronDown, ClipboardCheck, Crosshair, Flag } from 'lucide-react'
import { language, t } from '../i18n.ts'
import { say } from '../data/stories.ts'
import { FieldNote } from './FieldNote.tsx'
import { fieldNote } from '../data/fieldNotes.ts'
import { mitigationPlan } from '../data/mitigations.ts'
import { functions } from '../domain/mission.ts'
import type { Mission, Status } from '../domain/mission.ts'
import type { Route } from '../domain/navigation.ts'
import { SourceNotes } from './Inspector.tsx'
import type { AtlasActions } from './Inspector.tsx'
import { StatusPill } from './primitives.tsx'
import './mitigations.css'

interface Props {
  mission: Mission
  route: Route
  navigate: (next: Partial<Route>) => void
  actions: AtlasActions
  statusFor: (id: string) => Status
}

export function Mitigations({ mission, route, navigate, actions, statusFor }: Props) {
  const scenario = mission.scenarios.find(s => s.id === route.scenarioId)
    ?? mission.scenarios.find(s => route.controlId && s.controlIds.includes(route.controlId))
    ?? mission.scenarios[0]
  if (!scenario) return <p>{say('No risk scenarios in this mission.', 'Missiossa ei ole riskitilanteita.')}</p>
  const note = fieldNote(mission, scenario, language)
  const plan = mitigationPlan(mission, scenario, language)
  const controls = mission.controls.filter(c => scenario.controlIds.includes(c.id))
  const inScope = controls.filter(c => statusFor(c.id) !== 'Ei sovellu')
  const verified = inScope.filter(c => statusFor(c.id) === 'Todennettu')
  const [first, resume, residual] = plan ?? []
  const hasSources = mission.mappings.some(m => m.scenarioId === scenario.id)
  return <section className="mitigations" aria-label={say('Mitigation plan', 'Mitigointisuunnitelma')}>
    <div className="mitigation-picker">
      <label htmlFor="mitigation-scenario">{say('Risk scenario', 'Riskitilanne')}</label>
      <button type="button" className="text-button" onClick={() => actions.selectScenario(scenario.id)}>
        <Crosshair size={15} aria-hidden="true"/>{t('Näytä 3D:ssä')}
      </button>
    </div>
    <div className="mitigation-choice">
      <span aria-hidden="true">{t(scenario.title)}</span><ChevronDown size={18} aria-hidden="true"/>
      <select id="mitigation-scenario" value={scenario.id} onChange={event => {
        const target = mission.scenarios.find(s => s.id === event.target.value)
        if (target) navigate({ scenarioId: target.id, assetId: target.assetIds[0], controlId: undefined, layer: 'threats' })
      }}>
        {mission.scenarios.map(s => <option value={s.id} key={s.id}>{t(s.title)}</option>)}
      </select>
    </div>
    <div key={scenario.id}>
      <div className="mitigation-decision">
        <section>
          <h3><ArrowRight size={17} aria-hidden="true"/>{first ? say('Do this first', 'Tee ensin') : say('What to check', 'Tarkista tämä')}</h3>
          <p>{first ?? t(scenario.observation)}</p>
        </section>
        <section>
          <h3><ClipboardCheck size={16} aria-hidden="true"/>{resume ? say('Before you resume', 'Ennen kuin jatkat') : say('Alternative explanation', 'Vaihtoehtoinen selitys')}</h3>
          <p>{resume ?? t(scenario.alternative)}</p>
        </section>
      </div>
      {note && <details className="source-fold mitigation-fact">
        <summary>{say('What to check', 'Mitä tarkistaa')} · {note.source}</summary>
        <FieldNote note={note}/>
      </details>}
      <div className="mitigation-progress">
        <h3>{say('Checks and owners', 'Tarkistukset ja vastuut')}</h3>
        <span>{inScope.length ? `${verified.length} / ${inScope.length} ${say('verified', 'todennettu')}` : say('No applicable controls', 'Ei soveltuvia suojauksia')}</span>
      </div>
      {inScope.length < controls.length && <p className="mitigation-note">
        {say('The count excludes controls marked “Not applicable”.', 'Laskurista on jätetty pois suojaukset, joiden tila on ”Ei sovellu”.')}
      </p>}
      <div className="mitigation-list">
        {functions.flatMap(phase => controls.filter(c => c.function === phase).map(c =>
          <details className="mitigation-action" key={c.id} open={c.id === route.controlId || controls.length === 1}>
            <summary>
              <ChevronDown className="mitigation-chevron" size={16} aria-hidden="true"/>
              <span className="mitigation-responsibility">
                <strong>{t(c.title)}</strong>
                <span><span className="mono">{c.id}</span> · {t(c.role)}</span>
              </span>
              <StatusPill status={statusFor(c.id)}/>
            </summary>
            <div className="mitigation-body">
              <h4>{t(c.function)}</h4>
              <p>{t(c.design)}</p>
              <h4>{say('How to verify', 'Näin todennat')}</h4>
              <p>{t(c.acceptance)}</p>
              <div className="button-row">
                {actions.assess && <button type="button" className="button" onClick={() => actions.assess?.(c.id)}>{t('Arvioi')} {c.id}</button>}
                <button type="button" className="text-button" onClick={() => navigate({ matrixMode: 'controls', filter: 'all', scenarioId: scenario.id, controlId: c.id, layer: 'controls' })}>
                  {say('Open control', 'Avaa suojaus')}<ArrowUpRight size={14} aria-hidden="true"/>
                </button>
              </div>
            </div>
          </details>))}
      </div>
      <section className="mitigation-review">
        <h3>{say('What risk remains?', 'Mikä riski jää jäljelle?')}</h3>
        <p>{residual ?? say('What is still uncertain after these checks?', 'Mikä jää epävarmaksi tarkistusten jälkeen?')}</p>
        {actions.risk && <button className="button" type="button" onClick={() => actions.risk?.(scenario.id)}><Flag size={14} aria-hidden="true"/>{t('Arvioi riski')}</button>}
      </section>
      <details className="source-fold mitigation-context">
        <summary>{say('Mission impact and risk ratings', 'Vaikutus missioon ja riskiarviot')}</summary>
        <p>{t(scenario.impact)}</p>
        {actions.riskSummary?.(scenario.id)}
      </details>
      {hasSources && <details className="source-fold">
        <summary>{say('Sources for this scenario', 'Tilanteen lähteet')}</summary>
        <SourceNotes mission={mission} scenarioId={scenario.id}/>
      </details>}
    </div>
  </section>
}
