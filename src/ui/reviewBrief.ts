import type { MissionReview, ReviewRow } from '../domain/review.ts'
import { mitigationPlan } from '../data/mitigations.ts'
import { fieldNote, notesReviewed } from '../data/fieldNotes.ts'
import { say } from '../data/stories.ts'
import { language, t } from '../i18n.ts'
import type { Mission } from '../domain/mission.ts'
import { statuses } from '../domain/mission.ts'

export const reviewOrder = say(
  'Residual scores of 10 or more come first, highest first. Ties and all other cases are ordered by recorded gaps, then shared controls awaiting verification, then catalogue order.',
  'Ensin näytetään jäännösriskit suurimmasta alkaen, kun pisteitä on vähintään 10. Tasatilanteissa ja muissa tapauksissa järjestyksen ratkaisevat kirjattujen puutteiden määrä, keskeneräisten yhteisten suojausten määrä ja lopuksi luettelojärjestys.')

export const reviewScope = say(
  'Ratings are the latest entries saved for this mission in this browser. The 1–25 scale is likelihood × impact. An unassessed control has no finding yet. A dash means no link or rating.',
  'Arviot ovat mission viimeisimmät tallennukset tässä selaimessa. Pisteet 1–25 saadaan kertomalla todennäköisyys vaikutuksella. Arvioimattomasta suojauksesta ei vielä ole tulosta. Viiva merkitsee puuttuvaa linkkiä tai arviota.')

export function ratingText(rating: ReviewRow['residual']) {
  return rating ? `${rating.likelihood} × ${rating.impact} = ${rating.score} / 25 · ${t(rating.label)} · ${rating.assessedOn}` : t('Arvioimatta')
}

// A plain text handoff for the whole mission. Omit free-form evidence, reasons, assignees and reviewer names.
export function reviewBrief(mission: Mission, review: MissionReview, at: Date) {
  const clean = (s: string) => t(s).replace(/[\r\n\t]+/g, ' ')
  const lines = [
    `Orbit Atlas · ${say('Risk review', 'Riskikatsaus')} · ${clean(mission.name)}`,
    at.toISOString(), '',
    `${say('Scenarios', 'Riskitilanteet')}  ${review.rows.length}   ·   ${say('Controls', 'Suojaukset')}  ${review.controls.length}   ·   ${say('Shared', 'Yhteiset')}  ${review.shared}`,
    statuses.map(s => `${t(s)}  ${review.controls.filter(c => c.status === s).length}`).join('   ·   '),
    `${say('Open actions', 'Avoimet toimet')}  ${review.openActions}`, '',
    reviewScope, reviewOrder,
    say('Shared controls count once in the totals. A source describes context, never proof that a control works.',
      'Yhteinen suojaus lasketaan vain kerran kokonaismäärään. Lähde kuvaa taustaa. Suojauksen toimivuus todennetaan erikseen.'),
  ]
  review.rows.forEach(({ scenario, checks, inherent, residual, next }, i) => {
    const note = fieldNote(mission, scenario, language)
    lines.push('', '─'.repeat(48), `${i + 1}. ${clean(scenario.title)}`,
      `${t('Lähtöriski')}  ${ratingText(inherent)}`, `${t('Jäännösriski')}  ${ratingText(residual)}`)
    for (const { control, status, openActions } of checks) {
      lines.push(`  ${control.id} · ${t(control.function)} · ${clean(control.title)} · ${t(status)}` +
        (openActions ? ` · ${say('Open actions', 'Avoimet toimet')} ${openActions}` : ''))
    }
    const plan = mitigationPlan(mission, scenario, language)
    if (plan) lines.push('', say('Do this first', 'Tee ensin') + '  ' + plan[0],
      say('Before you resume', 'Ennen kuin jatkat') + '  ' + plan[1],
      say('What risk remains?', 'Mikä riski jää jäljelle?') + '  ' + plan[2])
    if (next) lines.push(`${say('Check next', 'Tarkista seuraavaksi')}  ${next.control.id} · ${clean(next.control.acceptance)}`)
    if (note) lines.push('', note.observation, `${note.source} · ${say('Checked', 'Tarkistettu')} ${notesReviewed}`, note.url,
      `${say('Exercise question', 'Harjoituskysymys')}  ${note.question}`)
  })
  return lines.join('\n') + '\n'
}
