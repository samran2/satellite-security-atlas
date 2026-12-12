import { t } from '../i18n.ts'
import { reportEventIssue } from '../domain/exercise.ts'
import type { Mission } from '../domain/mission.ts'
import type { ExerciseEvent, ExerciseRun } from '../domain/schema.ts'

function markdownLine(line: string) {
  return line.trim().replace(/[\r\n]+/g, ' ')
    .replace(/[&<>]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[character]!)
    .replace(/[\\`*_[\]#|~=]/g, '\\$&')
    .replace(/^[-+]/, '\\$&')
    .replace(/^(\d{1,9})([.)])(?=\s|$)/, '$1\\$2')
}

function paragraphs(text: string) {
  return text.replace(/\r\n?/g, '\n').split('\n').map(markdownLine).join('\n')
}

function utc(iso: string) {
  return iso.replace('T', ' ').replace(/(?:\.0+)?Z$/, ' UTC')
}

function observationText(event: ExerciseEvent) {
  return [
    `### ${markdownLine(t(event.source))}`,
    '',
    `${t(event.phase)} · ${t(event.quality)}`,
    '',
    `- **${t('Tapahtumatunnus')}** ${markdownLine(event.id)}`,
    `- **${t('Tapahtuma-aika')}** ${utc(event.time)}`,
    `- **${t('Vastaanottoaika')}** ${utc(event.received)}`,
    '',
    paragraphs(t(event.text)),
    '',
    ...(event.uncertainty ? [`**${t('Epävarmuus')}** ${paragraphs(t(event.uncertainty))}`, ''] : []),
  ]
}

export function reportObservations(run: ExerciseRun) {
  const issue = reportEventIssue(run)
  if (issue) throw new Error(issue)
  if (run.observationIds === undefined) return run.events.filter(event => event.phase === 'Tuloksen tarkistus')
  const selectedIds = new Set(run.observationIds)
  return run.events.filter(event => selectedIds.has(event.id))
}

export function exerciseReportMarkdown(run: ExerciseRun, mission: Mission) {
  const context = run.context
  const exercise = mission.exercises.find(item => item.id === run.exerciseId)
  const title = context?.exerciseTitle ?? exercise?.title
  const controlIds = run.controlIds ?? exercise?.controls ?? []
  const observations = reportObservations(run)
  const evidence = observations.filter(event => event.phase !== 'Tuloksen tarkistus')
  const outcomes = observations.filter(event => event.phase === 'Tuloksen tarkistus')
  const legacy = run.observationIds === undefined
  const observationNote = legacy
    ? 'Tallennetussa muistiossa ei ole havaintovalintaa.'
    : outcomes.length ? 'Päätöstä edeltäviä havaintoja ei valittu.' : 'Havaintoja ei valittu.'

  return [
    `# ${t('Harjoitusmuistio')} · ${markdownLine(run.exerciseId)}${title ? ` · ${markdownLine(t(title))}` : ''}`,
    '',
    t('Harjoitusaineisto on synteettistä.'),
    '',
    `- **${t('Missio')}** ${markdownLine(t(context?.missionName ?? mission.name))}`,
    ...(context ? [`- **${t('Aineistoversio')}** ${markdownLine(context.datasetVersion)}`] : []),
    `- **${t('Harjoitusajon tunnus')}** ${markdownLine(run.id)}`,
    `- **${t('Valmistunut')}** ${utc(run.completedAt)}`,
    `- **${t('Harjoituksen siemen')}** ${run.seed}`,
    '',
    ...(context
      ? [`## ${t('Päätöskysymys')}`, '', paragraphs(t(context.question)), '']
      : [t('Tämän vanhan raportin mission ja harjoituksen nimet tulevat nykyisestä aineistosta.'), '']),
    `## ${t('Päätös')}`,
    '',
    paragraphs(t(run.decision)),
    '',
    `## ${t('Päätöksen perustelu')}`,
    '',
    paragraphs(run.reason),
    '',
    `## ${t('Raporttiin valitut havainnot')}`,
    '',
    ...(!evidence.length ? [t(observationNote), ''] : evidence.flatMap(observationText)),
    ...(outcomes.length ? [
      `## ${t('Tarkistukset päätöksen jälkeen')}`, '',
      t('Nämä tulokset näkyivät vasta päätöksen tekemisen jälkeen.'), '',
      ...outcomes.flatMap(observationText),
    ] : []),
    `## ${t('Avoimet kysymykset ja jatkotoimet')}`,
    '',
    run.followUp?.trim() ? paragraphs(run.followUp) : t('Avoimia kysymyksiä tai jatkotoimia ei kirjattu.'),
    '',
    `## ${t('Suojausviitteet')}`,
    '',
    ...(!run.controlIds ? [t('Tämän vanhan raportin suojausviitteet tulevat nykyisestä harjoituksesta.'), ''] : []),
    ...(context && controlIds.length
      ? controlIds.map(id => `- **${markdownLine(id)}** ${markdownLine(t(context.controlTitles[id]))}`)
      : [controlIds.length ? controlIds.map(markdownLine).join(', ') : t('Suojausviitteitä ei kirjattu.')]),
    '',
  ].join('\n')
}

export function downloadExerciseReport(run: ExerciseRun, mission: Mission) {
  const uri = URL.createObjectURL(new Blob([exerciseReportMarkdown(run, mission)], { type: 'text/markdown;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = uri
  anchor.download = `orbit-atlas-${run.exerciseId}-${run.completedAt.slice(0, 10)}-${run.id.slice(0, 8)}.md`
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(uri), 1000)
}
