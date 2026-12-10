import { useId, useState } from 'react'
import { language } from '../i18n.ts'
import './orbital-risk-brief.css'

type BriefKind = 'debris' | 'interference'

const copy = {
  fi: {
    heading: 'Havaintojen eteneminen',
    example: 'Kuvitteellinen esimerkki',
    stages: 'Havaintovaiheet',
    mission: 'Mission sijaintiarvio',
    debrisEstimate: 'Romun sijaintiarvio',
    plotCaption: 'Alueet havainnollistavat sijaintiarvioiden epävarmuutta.',
    log: [
      { source: 'Mission loki', observed: 'Häiriö havaittu', pending: '', start: 0 },
      { source: 'Riippumaton seuranta', observed: 'Häiriö vahvistettu', pending: 'Havaintoa odotetaan', start: 1 },
      { source: 'Palvelun tarkistus', observed: 'Palvelu palautettu', pending: 'Palautus avoin', start: 2 },
    ],
    background: 'NASA:n tausta lähiohituksen arvioinnista',
    suspectedImpact: {
      label: 'Jos osumaa epäillään',
      observation: 'Vaihtoehtoisessa jälkitarkastuksessa aurinkopaneelin teho muuttuu ja suuntaus poikkeaa odotetusta. Molemmille havainnoille haetaan vahvistusta riippumattomasta telemetriasta.',
      decision: 'Lennonjohto päättää tarkistuksen jälkeen, voidaanko kuvantamista jatkaa. Osuma voi jäädä vahvistamatta.',
    },
    debris: [
      { label: 'Varoitus', title: 'Alustava lähiohitusvaroitus', observation: 'Seurantapalvelu ilmoitti mahdollisesta lähiohituksesta. Romun ennustetun sijainnin epävarmuus on suuri.', response: 'Tapaus avataan ja pyydetään tuoreempia havaintoja.' },
      { label: 'Seurantapäivitys', title: 'Sijaintiarvio tarkentui', observation: 'Uudet havainnot siirsivät romun sijaintiarviota ja pienensivät sen epävarmuusaluetta. Arviossa on edelleen epävarmuutta.', response: 'Päivitetyt havainnot ja niiden epävarmuus välitetään turva-arvioon.' },
      { label: 'Turva-arvio', title: 'Päätös seurannan jatkamisesta', observation: 'Turva-arvioinnissa tarkastellaan päivitettyä seurantaa ja jäljellä olevaa epävarmuutta yhdessä. Arvioitu etäisyys on yksi arvioinnin lähtötiedoista.', response: 'Tässä kuvitteellisessa tapauksessa päätös on jatkaa seurantaa ja arvioida tilanne uudelleen uusien tietojen perusteella.' },
    ],
    interference: [
      { label: 'Häiriö', title: 'Poikkeama suunnitellussa yhteydessä', observation: 'Yhteys heikkeni ja aineiston toimitus keskeytyi. Yksi mahdollinen selitys on toisen satelliitin aiheuttama tahallinen häiriö.', response: 'Mission lokiin kirjataan vaikutus ja havainnon ajankohta.' },
      { label: 'Riippumaton havainto', title: 'Toinen lähde tukee havaintoa', observation: 'Riippumaton seuranta havaitsi häiriön samalla ajanjaksolla. Alkuperä ja tarkoitus ovat edelleen avoimia.', response: 'Havainnot säilytetään lähteineen ja mahdolliset selitykset pidetään tutkinnassa.' },
      { label: 'Palautus', title: 'Palvelun palautuminen varmistettu', observation: 'Yhteyden toiminta ja odotetun aineiston toimitus vahvistettiin. Häiriön alkuperä ja tarkoitus jäivät vahvistamatta.', response: 'Palvelu merkitään palautuneeksi ja avoin syyselvitys kirjataan jatkoseurantaan.' },
    ],
  },
  en: {
    heading: 'Evidence timeline',
    example: 'Fictional example',
    stages: 'Evidence stages',
    mission: 'Mission position estimate',
    debrisEstimate: 'Debris position estimate',
    plotCaption: 'The regions illustrate uncertainty in the position estimates.',
    log: [
      { source: 'Mission log', observed: 'Disruption recorded', pending: '', start: 0 },
      { source: 'Independent monitoring', observed: 'Disruption corroborated', pending: 'Evidence pending', start: 1 },
      { source: 'Service check', observed: 'Service restored', pending: 'Recovery pending', start: 2 },
    ],
    background: 'NASA background on close-approach assessments',
    suspectedImpact: {
      label: 'If an impact is suspected',
      observation: 'In this alternative follow-up, a solar panel’s power output changes and the spacecraft points away from its expected orientation. Independent telemetry is checked to corroborate both observations.',
      decision: 'Mission control reviews the evidence before deciding whether imaging can resume. An impact may remain unconfirmed.',
    },
    debris: [
      { label: 'Alert', title: 'Preliminary close-approach alert', observation: 'A tracking service flagged a possible close approach. The predicted debris position has substantial uncertainty.', response: 'The event is opened for review and more recent observations are requested.' },
      { label: 'Tracking update', title: 'Position estimate refined', observation: 'New observations shifted the estimated debris position and narrowed its uncertainty region. The estimate still has uncertainty.', response: 'The updated observations and their uncertainty go to the safety reviewer.' },
      { label: 'Safety review', title: 'Decision to continue monitoring', observation: 'The safety review considers the updated tracking and remaining uncertainty together. Estimated separation is one input to the assessment.', response: 'In this fictional case, monitoring continues and the assessment is revisited when new evidence arrives.' },
    ],
    interference: [
      { label: 'Disruption', title: 'Disruption during a planned contact', observation: 'The link degraded and data delivery paused. Intentional interference from another satellite is one possible explanation.', response: 'The mission log records the impact and when it was observed.' },
      { label: 'Independent check', title: 'A separate source corroborates the disruption', observation: 'Independent monitoring detected disruption in the same window. Its origin and intent remain open questions.', response: 'Both observations are retained with their sources and possible explanations remain under review.' },
      { label: 'Recovery', title: 'Service recovery verified', observation: 'Normal contact and delivery of the expected data were confirmed. The origin and intent of the earlier disruption remain unconfirmed.', response: 'Record service as restored and keep the investigation open for follow-up.' },
    ],
  },
}

function RiskBrief({ kind }: { kind: BriefKind }) {
  const [activeIndex, select] = useState(0)
  const id = useId()
  const titleId = id + '-title'
  const stageId = id + '-stage'
  const text = copy[language]
  const stages = text[kind]
  const stage = stages[activeIndex]

  return <section className="orbital-brief" aria-labelledby={titleId}>
    <header>
      <h3 id={titleId}>{text.heading}</h3>
      <span>{text.example}</span>
    </header>
    <div className="orbital-brief-stages" role="group" aria-label={text.stages}>
      {stages.map(({ label }, index) => <button key={label} type="button" aria-controls={stageId}
        aria-pressed={index === activeIndex} onClick={() => select(index)}>{label}</button>)}
    </div>
    <div className="orbital-brief-stage" id={stageId} aria-live="polite">
      <h4>{stage.title}</h4>
      <p>{stage.observation}</p>
      {kind === 'debris' ? <figure className="orbital-brief-plot" data-refined={activeIndex > 0}>
        <div className="orbital-brief-grid" aria-hidden="true">
          <span className="orbital-brief-region mission" />
          <span className="orbital-brief-region debris" />
        </div>
        <figcaption className="orbital-brief-legend">
          <span className="mission">{text.mission}</span>
          <span className="debris">{text.debrisEstimate}</span>
          <small>{text.plotCaption}</small>
        </figcaption>
      </figure> : <dl className="orbital-brief-log">
        {text.log.map(({ source, observed, pending, start }) => {
          const reached = activeIndex >= start
          return <div key={source}>
            <dt>{source}</dt>
            <dd data-reached={reached}>{reached ? observed : pending}</dd>
          </div>
        })}
      </dl>}
      <p className="orbital-brief-response">{stage.response}</p>
      {kind === 'debris' && activeIndex === stages.length - 1 && <details className="orbital-brief-impact">
        <summary>{text.suspectedImpact.label}</summary>
        <div>
          <p>{text.suspectedImpact.observation}</p>
          <p>{text.suspectedImpact.decision}</p>
        </div>
      </details>}
    </div>
    {kind === 'debris' && <a className="orbital-brief-source" href="https://www.nasa.gov/cara/step-2-close-approach-risk-assessment/"
      target="_blank" rel="noopener noreferrer">{text.background}</a>}
  </section>
}

export default function OrbitalRiskBrief({ scenarioId }: { scenarioId: string }) {
  if (scenarioId === 'debris-conjunction') return <RiskBrief key={scenarioId} kind="debris" />
  if (scenarioId === 'space-interference') return <RiskBrief key={scenarioId} kind="interference" />
  return null
}
