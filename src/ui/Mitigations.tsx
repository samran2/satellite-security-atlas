import { ArrowUpRight, CheckCircle2, Crosshair, Flag, ShieldCheck } from 'lucide-react'
import { language, t } from '../i18n.ts'
import { say } from '../data/stories.ts'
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
  const plan = mitigationPlan(mission, scenario, language)
  const controls = mission.controls.filter(c => scenario.controlIds.includes(c.id))
  const applicable = controls.filter(c => statusFor(c.id) !== 'Ei sovellu')
  const verified = applicable.filter(c => statusFor(c.id) === 'Todennettu')
  const open = controls.find(c => c.id === route.controlId) ?? controls.find(c => statusFor(c.id) === 'Puute')
    ?? applicable.find(c => statusFor(c.id) !== 'Todennettu') ?? controls[0]
  return <section className="mitigations" aria-label={say('Mitigation plan', 'Mitigointisuunnitelma')}>
    <label className="mitigation-choice">
      {say('Risk scenario', 'Riskitilanne')}
      <select value={scenario.id} onChange={event => {
        const target = mission.scenarios.find(s => s.id === event.target.value)
        if (target) navigate({ scenarioId: target.id, assetId: target.assetIds[0], controlId: undefined, layer: 'threats' })
      }}>
        {mission.scenarios.map(s => <option value={s.id} key={s.id}>{t(s.title)}</option>)}
      </select>
    </label>
    <div key={scenario.id}>
      <div className="mitigation-decision">
        <h3><ShieldCheck size={17}/>{plan ? say('First decision', 'Ensipäätös') : say('What to check', 'Tarkistettava havainto')}</h3>
        <p>{plan?.[0] ?? t(scenario.observation)}</p>
        <div className="mitigation-impact">{say('Mission impact', 'Vaikutus missioon')}</div>
        <p>{t(scenario.impact)}</p>
      </div>
      <div className="mitigation-progress">
        <h3>{say('Actions and evidence', 'Toimet ja näyttö')}</h3>
        <span>{applicable.length ? `${verified.length} / ${applicable.length} ${say('verified', 'todennettu')}` : say('No applicable controls', 'Ei soveltuvia suojauksia')}</span>
      </div>
      {functions.flatMap(phase => controls.filter(c => c.function === phase).map(c =>
        <details className="mitigation-action" key={c.id} open={c.id === open?.id}>
          <summary><span><small>{c.id} · {t(c.function)}</small><strong>{t(c.title)}</strong></span><StatusPill status={statusFor(c.id)}/></summary>
          <div className="mitigation-body">
            <p>{t(c.design)}</p>
            <p className="mitigation-owner">{say('Owner', 'Vastuurooli')} · {t(c.role)}</p>
            <h4><CheckCircle2 size={14}/>{say('Acceptance criterion', 'Hyväksymisehto')}</h4>
            <p>{t(c.acceptance)}</p>
            <div className="button-row">
              {actions.assess && <button type="button" className="button" onClick={() => actions.assess?.(c.id)}>{t('Arvioi')} {c.id}</button>}
              <button type="button" className="text-button" onClick={() => navigate({ matrixMode: 'controls', filter: 'all', scenarioId: scenario.id, controlId: c.id, layer: 'controls' })}>
                {say('Open control', 'Avaa suojaus')}<ArrowUpRight size={14}/>
              </button>
            </div>
          </div>
        </details>))}
      <div className="mitigation-review">
        <h3>{plan ? say('When to resume', 'Palautumiskriteeri') : say('Alternative explanation', 'Vaihtoehtoinen selitys')}</h3>
        <p>{plan?.[1] ?? t(scenario.alternative)}</p>
        <h3>{say('Residual risk', 'Jäännösriski')}</h3>
        <p>{plan?.[2] ?? say('What uncertainty remains after checking the controls?', 'Mikä jää epävarmaksi suojausten tarkistamisen jälkeen?')}</p>
        {actions.riskSummary?.(scenario.id)}
        <div className="button-row">
          {actions.risk && <button type="button" className="button" onClick={() => actions.risk?.(scenario.id)}><Flag size={14}/>{t('Arvioi riski')}</button>}
          <button type="button" className="text-button" onClick={() => actions.selectScenario(scenario.id)}><Crosshair size={14}/>{t('Näytä 3D:ssä')}</button>
        </div>
      </div>
      {mission.mappings.some(m => m.scenarioId === scenario.id) && <details className="source-fold">
        <summary>{say('Scenario sources and mapping status', 'Riskitilanteen lähteet ja sovitusten tila')}</summary>
        <SourceNotes mission={mission} scenarioId={scenario.id}/>
      </details>}
    </div>
  </section>
}
