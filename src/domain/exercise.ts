import { scripts } from '../data/exerciseScripts.ts'
import type { Decision, ExerciseScript } from '../data/exerciseScripts.ts'
import { t } from '../i18n.ts'
import type { Exercise, Mission } from './mission.ts'
import type { ExerciseEvent, ExerciseRun } from './schema.ts'

export interface Timeline { events: ExerciseEvent[]; gate: number; question: string; decisions: Decision[]; seed: number }
export interface ExerciseState { index: number; decision?: string; attempted?: string }
export const initialExerciseState: ExerciseState = { index: 0 }

export function reportContext(mission: Mission, exercise: Exercise, question: string) {
  const referenced = new Set(exercise.controls)
  return {
    missionName: mission.name, datasetVersion: mission.datasetVersion,
    exerciseTitle: exercise.title, question,
    controlTitles: Object.fromEntries(mission.controls.filter(item => referenced.has(item.id)).map(item => [item.id, item.title])),
  }
}

// Check incoming files and exports separately from opening local storage.
// One ambiguous record from an earlier version must not block other reports.
export function reportEventIssue(run: ExerciseRun) {
  const unique = new Set(run.events.map(event => event.id)).size === run.events.length
  if (!unique || run.events.some(event => event.exerciseId !== run.exerciseId)) {
    return t('Harjoitusajon {id} tapahtumatunnus toistuu tai tapahtuma kuuluu toiseen harjoitukseen.', { id: run.id })
  }
}

function provideScript(exercise: Exercise): ExerciseScript {
  const found = scripts[exercise.id]
  if (found) return found
  return {
    question: 'Mikä puolustava päätös perustuu harjoituksen havaintoihin?',
    steps: [
      { phase: 'Alkutila', after: 0, source: 'Harjoitusaineisto', text: exercise.setup, quality: 'Odotettu', assetIds: [] },
      { phase: 'Poikkeama', after: 25, source: 'Harjoitusaineisto', text: 'Simulaatiossa kirjataan poikkeama odotetusta tilanteesta.', quality: 'Poikkeava', assetIds: [] },
      { phase: 'Havainto', after: 40, source: 'Harjoitusaineisto', text: exercise.requiredEvidence, quality: 'Epävarma', assetIds: [] },
      { phase: 'Päätöspiste', after: 55, source: 'Harjoitusaineisto', text: 'Valitse arvioitava päätös.', quality: 'Epävarma', assetIds: [] },
      { phase: 'Tuloksen tarkistus', after: 90, source: 'Harjoitusaineisto', text: exercise.result ?? exercise.requiredEvidence, quality: 'Tarkistettu', assetIds: [] },
    ],
    decisions: [
      { id: 'review', label: exercise.decision || 'Tarkista havainnot ja kirjaa päätös', accepted: true, feedback: 'Vertaa lopputulosta harjoituksen näyttövaatimukseen.' },
      { id: 'continue', label: 'Jatka tarkistamatta tilaa', accepted: false, feedback: 'Tarkista havainnot ja vaadittu näyttö ensin.' },
    ],
  }
}

export function makeTimeline(exercise: Exercise, seed: number, assetIds: ReadonlySet<string>, useBuiltinScript = true): Timeline {
  const script = provideScript(useBuiltinScript ? exercise : { ...exercise, id: '' })
  const base = Date.UTC(2026, 8, 24, 10, 0) + (seed % 86_400) * 1000
  let next = seed >>> 0
  const events = script.steps.map((step, index): ExerciseEvent => {
    next = (Math.imul(next, 1664525) + 1013904223) >>> 0
    const time = base + step.after * 1000
    const { phase, source, text, quality, uncertainty } = step
    return {
      id: `${exercise.id}-${index + 1}`, exerciseId: exercise.id, time: new Date(time).toISOString(), received: new Date(time + 1000 * (1 + next % 9)).toISOString(),
      phase, source, text, quality, uncertainty,
      assetIds: step.assetIds.filter(id => assetIds.has(id)),
    }
  })
  // Keep the chronology independent of the order in which options appear.
  const decisions = [...script.decisions]
  let random = seed >>> 0
  for (const char of exercise.id) random = Math.imul(random ^ char.charCodeAt(0), 16777619) >>> 0
  for (let i = decisions.length - 1; i > 0; i--) {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0
    const index = Math.floor(random / 2 ** 32 * (i + 1))
    const option = decisions[i]
    decisions[i] = decisions[index]
    decisions[index] = option
  }
  return { events, gate: events.findIndex(event => event.phase === 'Päätöspiste'), question: script.question, decisions, seed }
}

export function seek(timeline: Timeline, state: ExerciseState, index: number): ExerciseState {
  const max = state.decision ? timeline.events.length - 1 : timeline.gate
  return { ...state, index: Math.min(max, Math.max(0, Math.round(index))) }
}

export function decide(timeline: Timeline, state: ExerciseState, id: string): ExerciseState {
  if (state.index !== timeline.gate || !timeline.decisions.some(option => option.id === id)) return state
  const option = timeline.decisions.find(choice => choice.id === id)
  return { ...state, attempted: id, decision: option?.accepted ? id : undefined }
}
