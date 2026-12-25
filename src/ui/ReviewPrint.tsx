import type { Mission } from '../domain/mission.ts'
import type { ReviewRow } from '../domain/review.ts'
import { fieldNote, notesReviewed } from '../data/fieldNotes.ts'
import { mitigationPlan } from '../data/mitigations.ts'
import { say } from '../data/stories.ts'
import { language, t } from '../i18n.ts'
import { ratingText } from './reviewBrief.ts'

export function ReviewPrint({ mission, row }: { mission: Mission; row: ReviewRow }) {
  const { scenario, checks } = row
  const note = fieldNote(mission, scenario, language)
  const plan = mitigationPlan(mission, scenario, language)
  return <article className="review-print">
    <header><strong>Orbit Atlas</strong><span>{t(mission.name)} · {say('Scenario brief', 'Tilannekatsaus')}</span></header>
    <h1>{t(scenario.title)}</h1>
    <p>{t(scenario.impact)}</p>
    <div className="print-pair">
      <section><h2>{plan ? say('Do this first', 'Tee ensin') : say('Observation', 'Havainto')}</h2>
        <p>{plan?.[0] ?? t(scenario.observation)}</p></section>
      <section><h2>{plan ? say('Before you resume', 'Ennen kuin jatkat') : say('Alternative explanation', 'Vaihtoehtoinen selitys')}</h2>
        <p>{plan?.[1] ?? t(scenario.alternative)}</p></section>
    </div>
    <h2>{say('Checks and owners', 'Tarkistukset ja vastuut')}</h2>
    {checks.map(({ control, status }) => <section key={control.id} className="print-check">
      <div><strong>{control.id}</strong><span>{t(status)}</span></div>
      <div><strong>{t(control.title)}</strong> · {t(control.role)}
        <p>{t(control.acceptance)}</p></div>
    </section>)}
    <section>
      <h2>{say('What risk remains?', 'Mikä riski jää jäljelle?')}</h2>
      {plan && <p>{plan[2]}</p>}
      <div className="print-pair">
        <p>{t('Lähtöriski')} · {ratingText(row.inherent)}</p>
        <p>{t('Jäännösriski')} · {ratingText(row.residual)}</p>
      </div>
    </section>
    {note && <section>
      <h2>{note.source}</h2><p>{note.observation}</p>
      <p><strong>{say('Exercise question', 'Harjoituskysymys')} · </strong>{note.question}</p>
      <a href={note.url}>{note.url}</a>
    </section>}
    <footer>{say('Exercise only · Ratings reflect local entries', 'Harjoitus · Arviot perustuvat paikallisiin kirjauksiin')}
      {note && <span>{say('Source checked', 'Lähde tarkistettu')} {notesReviewed}</span>}
    </footer>
  </article>
}
