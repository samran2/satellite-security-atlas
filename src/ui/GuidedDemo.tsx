import { useEffect, useRef } from 'react'
import { ArrowRight } from 'lucide-react'
import type { GuidedStep } from '../domain/navigation.ts'
import { t } from '../i18n.ts'

const steps = {
  antenna: {
    title: 'Seuraa komentolinkkiä',
    body: 'Maston kautta saapuva viesti välitetään rungon sisällä olevalle vastaanottimelle.',
    action: 'Avaa vastaanottimen leikkaus',
  },
  receiver: {
    title: 'Tutki vastaanotinta',
    body: 'Vastaanotin välittää viestit tarkistettaviksi. H2:ssa maa-aseman ja satelliitin ilmoittama avaintila eroaa toisistaan.',
    action: 'Aloita H2-harjoitus',
  },
  exercise: {
    title: 'Vertaa molempien päiden havaintoja',
    body: 'Tutki maa-aseman vaihtoloki ja vastaanottimen tilaloki aikajanalta. Valitse päätöspisteessä, mitä näyttöä tarvitaan ennen komennuksen jatkamista.',
    action: 'Siirry päätöspisteeseen',
  },
  control: {
    title: 'Tarkista, mikä näyttö riittää',
    body: 'Tutki SAT-04:n hyväksymisehtoa. Vertaa tuoreen testikomennon ja aiemman komennon odotettuja tuloksia.',
    action: 'Lopeta ohjattu demo',
  },
} as const

export function GuidedDemo({ step, decisionReached, advance, exit }: {
  step: GuidedStep
  decisionReached: boolean
  advance: () => void
  exit: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [step])
  const item = steps[step]
  const action = step === 'exercise' && decisionReached ? 'Näytä SAT-04:n hyväksymisehto' : item.action

  return <section className="guided-demo" aria-label={t('Ohjattu demo')}>
    <h2 tabIndex={-1} ref={heading}>{t(item.title)}</h2>
    <p>{t(item.body)}</p>
    <div className="button-row">
      <button className="button primary" type="button" onClick={advance}>{t(action)}<ArrowRight size={15} aria-hidden="true" /></button>
      {step !== 'control' && <button className="button" type="button" onClick={exit}>{t('Poistu ohjatusta demosta')}</button>}
    </div>
  </section>
}
