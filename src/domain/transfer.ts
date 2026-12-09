import { z } from 'zod'
import { MAX_TRANSFER_BYTES } from './limits.ts'
import { t } from '../i18n.ts'
import { demoMission } from '../data/mission.ts'
import { referenceKeys } from './mission.ts'
import type { Mission } from './mission.ts'
import { missionSchema } from './schema.ts'
import type { Assessment, Evidence, Workspace } from './schema.ts'
import { latestAssessment, migrateWorkspace, missionList, validateWorkspace } from './workspace.ts'
import { readWorkbook, stableImportId } from './xlsx.ts'

export interface FieldChange { field: string; before: string; after: string }
export interface ImportChange { id: string; label: string; conflict: boolean; fields: FieldChange[] }
interface Operation { change: ImportChange; apply: (data: Workspace) => Workspace }
export interface ImportPlan {
  revision: number
  source: string
  changes: ImportChange[]
  warnings: string[]
  errors: string[]
  apply: (current: Workspace, resolved: ReadonlySet<string>) => Workspace
}

const collections = ['assessments', 'evidence', 'risks', 'actions', 'runs'] as const
type Collection = typeof collections[number]
const collectionLabels: Record<Collection, string> = { assessments: 'Suojausarvio', evidence: 'Näyttö', risks: 'Riskiarvio', actions: 'Korjaustoimi', runs: 'Harjoitusmuistio' }
const localEpoch = '2026-01-01T00:00:00.000Z'

function normalized(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalized)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, data]) => [key, normalized(data)]))
  return value
}

function equal(left: unknown, right: unknown) { return JSON.stringify(normalized(left)) === JSON.stringify(normalized(right)) }

function display(value: unknown) {
  if (value === undefined || value === null || value === '') return '—'
  if (typeof value === 'string') return value
  if (Array.isArray(value) && value.some(item => typeof item === 'object')) return `${value.length} tietuetta`
  if (typeof value === 'boolean') return value ? 'Kyllä' : 'Ei'
  return typeof value === 'number' ? String(value) : JSON.stringify(value)
}

function fields(before: object | undefined, after: object) {
  const left = (before ?? {}) as Record<string, unknown>
  const right = after as Record<string, unknown>
  const keys = new Set([...Object.keys(left), ...Object.keys(right)])
  return [...keys].filter(key => !equal(left[key], right[key])).map(key => ({ field: key, before: display(left[key]), after: display(right[key]) }))
}

function upsert<T extends { id: string }>(items: T[], row: T) {
  const index = items.findIndex(item => item.id === row.id)
  return index < 0 ? [...items, row] : items.map((item, i) => index === i ? row : item)
}

function patchCollection<K extends Collection>(data: Workspace, key: K, record: Workspace[K][number]) {
  return { ...data, [key]: upsert(data[key] as { id: string }[], record) } as Workspace
}

function buildPlan(base: Workspace, source: string, operations: Operation[], warnings: string[] = [], errors: string[] = [], finish = (data: Workspace) => data): ImportPlan {
  return {
    revision: base.revision, source, changes: operations.map(op => op.change), warnings, errors,
    apply(current, resolved) {
      if (errors.length) throw new Error('Korjaa tiedoston virheet ennen tuontia.')
      if (base.revision !== current.revision) throw new Error('Paikallinen aineisto on muuttunut. Avaa esikatselu uudelleen.')
      const selected = operations.filter(op => !op.change.conflict || resolved.has(op.change.id))
      if (!selected.length) return current
      return validateWorkspace(finish(selected.reduce((data, op) => op.apply(data), current)))
    },
  }
}

function createOperation<T extends { id: string }>(operations: Operation[], bucket: string, label: string, previous: T | undefined, next: T, conflict: boolean, apply: (data: Workspace, next: T) => Workspace) {
  if (equal(previous, next)) return
  operations.push({ change: { id: `${bucket}:${next.id}`, label, conflict, fields: fields(previous, next) }, apply: data => apply(data, next) })
}

function modifyMission(data: Workspace, mission: Mission, transform: (current: Mission) => Mission) {
  const current = data.missions.find(item => item.id === mission.id) ?? mission
  return { ...data, missions: upsert(data.missions, transform(current)) }
}

function readEnvelope(text: string) {
  let value: unknown
  try { value = JSON.parse(text) } catch { throw new Error('JSON-tiedostoa ei voitu jäsentää.') }
  const envelope = z.object({ format: z.enum(['kiertorata.workspace', 'kiertorata.mission']), version: z.literal(1), workspace: z.unknown().optional(), mission: z.unknown().optional() }).safeParse(value)
  if (!envelope.success) throw new Error('JSON-siirtomuotoa tai tiedoston versiota ei tueta.')
  if (envelope.data.format === 'kiertorata.mission') return migrateWorkspace({
    schemaVersion: 2, revision: 0, missions: [missionSchema.parse(envelope.data.mission)], assessments: [], evidence: [], risks: [], actions: [], runs: [],
  })
  return migrateWorkspace(envelope.data.workspace)
}

export function exportWorkspace(workspace: Workspace) {
  const envelope = {
    format: 'kiertorata.workspace', version: 1, exportedAt: new Date().toISOString(),
    workspace: { ...workspace, missions: missionList(workspace), revision: 0 },
  }
  const pretty = JSON.stringify(envelope, null, 2)
  return new TextEncoder().encode(pretty).length <= MAX_TRANSFER_BYTES ? pretty : JSON.stringify(envelope)
}

export function planJson(base: Workspace, text: string) {
  if (new TextEncoder().encode(text).length > MAX_TRANSFER_BYTES) throw new Error('Tiedostokoko ylittää 6 MiB.')
  const incoming = readEnvelope(text)
  const operations: Operation[] = []
  for (const mission of incoming.missions) {
    const old = missionList(base).find(item => item.id === mission.id)
    createOperation(operations, 'missio', t('Missio · {name}', { name: t(mission.name) }), old, mission, Boolean(old), (workspace, row) => ({ ...workspace, missions: upsert(workspace.missions, row) }))
  }
  for (const bucket of collections) {
    for (const item of incoming[bucket]) {
      const old = base[bucket].find(record => record.id === item.id)
      const key = 'controlId' in item ? item.controlId : 'scenarioId' in item ? item.scenarioId : item.exerciseId
      const differentAssessment = bucket === 'assessments' && !old && 'controlId' in item ? latestAssessment(base, item.missionId, item.controlId) : undefined
      const differentRisk = bucket === 'risks' && !old && 'scenarioId' in item && 'type' in item
        ? base.risks.findLast(record => record.missionId === item.missionId && record.scenarioId === item.scenarioId && record.type === item.type) : undefined
      const comparison = old ?? differentAssessment ?? differentRisk
      createOperation(operations, bucket, `${t(collectionLabels[bucket])} · ${key}`, comparison, item, Boolean(comparison), (workspace, row) => patchCollection(workspace, bucket, row))
    }
  }
  return buildPlan(base, 'JSON-siirto', operations)
}

function reconcileReferences(mission: Mission): Mission {
  const mappings = mission.scenarios.flatMap(scenario => {
    const keys = new Set(mission.controls.filter(control => scenario.controlIds.includes(control.id)).flatMap(control => referenceKeys(control.referenceRaw)))
    return [...keys].map(id => {
      const original = mission.mappings.find(item => item.scenarioId === scenario.id && item.referenceId === id)
      const reference = mission.references.find(item => item.id === id)
      if (original && (original.state === 'Luonnos' || reference?.checked)) return original
      return { scenarioId: scenario.id, referenceId: id, state: 'Luonnos' as const, rationale: 'Viite tuotiin työkirjasta. Tarkista lähde ja soveltuvuus mission uhkatilanteeseen.' }
    })
  })
  return { ...mission, mappings }
}

export function planWorkbook(base: Workspace, mission: Mission, bytes: Uint8Array) {
  const draft = readWorkbook(bytes, mission)
  const operations: Operation[] = []
  for (const row of draft.controls) {
    const previous = mission.controls.find(item => item.id === row.id)
    if (!previous) continue
    const original = demoMission.id === mission.id ? demoMission.controls.find(item => item.id === row.id) : undefined
    const definition = { ...row, status: previous.status, date: previous.date, evidence: previous.evidence }
    createOperation(operations, 'suojaus', `${row.id} · ${t(row.title)}`, previous, definition, Boolean(original && !equal(previous, original)),
      (data, item) => modifyMission(data, mission, current => ({ ...current, controls: upsert(current.controls, item) })))
    if (row.status === 'Arvioimatta' && !row.evidence && !row.date) continue
    const id = stableImportId(`${mission.id}:${row.id}:${row.status}:${row.date}:${row.evidence}`)
    const proof: Evidence | undefined = row.evidence ? { id: `${id}-e`, missionId: mission.id, controlId: row.id, reference: row.evidence, result: '', passes: false, recordedAt: localEpoch } : undefined
    const assessed: Assessment = {
      id, missionId: mission.id, controlId: row.id, origin: 'XLSX', originalStatus: row.status, assessedOn: row.date, createdAt: localEpoch,
      applicability: 'Arvioimatta',
      implementation: row.status === 'Todennettu' ? 'Toteutettu' : row.status === 'Ei sovellu' ? 'Arvioimatta' : row.status,
      reviewer: '', comment: 'Työkirjasta tuotu lähtötilanne.', evidenceId: proof?.id,
    }
    const same = base.assessments.find(item => item.id === id)
    const prior = same ?? latestAssessment(base, mission.id, row.id)
    createOperation(operations, 'xlsx-arvio', t('{id} · Tuotu arvio', { id: row.id }), prior, assessed, Boolean(prior?.origin === 'Paikallinen'), (data, item) => ({
      ...data, assessments: upsert(data.assessments, item), evidence: proof ? upsert(data.evidence, proof) : data.evidence,
    }))
  }
  for (const row of draft.references) {
    const prior = mission.references.find(item => item.id === row.id)
    const changed = !prior || ['publisher', 'scope', 'url'].some(key => prior[key as 'publisher' | 'scope' | 'url'] !== row[key as 'publisher' | 'scope' | 'url'])
    if (!changed) continue
    const next = { ...prior, ...row, checked: undefined, tactics: undefined, verificationUrl: undefined }
    const original = demoMission.id === mission.id ? demoMission.references.find(item => item.id === row.id) : undefined
    createOperation(operations, 'lähde', t('Lähde · {name}', { name: row.id }), prior, next, Boolean(prior && !equal(prior, original)),
      (data, item) => modifyMission(data, mission, current => ({ ...current, references: upsert(current.references, item) })))
  }
  for (const row of draft.exercises) {
    const prior = mission.exercises.find(item => item.id === row.id)
    const original = demoMission.id === mission.id ? demoMission.exercises.find(item => item.id === row.id) : undefined
    createOperation(operations, 'harjoitus', t('Harjoitus · {name}', { name: row.id }), prior, row, Boolean(prior && !equal(prior, original)),
      (data, item) => modifyMission(data, mission, current => ({ ...current, exercises: upsert(current.exercises, item) })))
  }
  for (const row of draft.actions) {
    const prior = base.actions.find(item => item.id === row.id)
    const merged = prior ? { ...row, tests: prior.tests, createdAt: prior.createdAt, assessmentId: prior.assessmentId } : row
    createOperation(operations, 'korjausjono', t('Korjausjono · {name}', { name: row.controlId }), prior, merged, Boolean(prior), (data, item) => ({ ...data, actions: upsert(data.actions, item) }))
  }
  return buildPlan(base, 'XLSX-työkirja', operations, draft.warnings, draft.errors, data => ({ ...data, missions: data.missions.map(entry => entry.id === mission.id ? reconcileReferences(entry) : entry) }))
}

export async function planFile(base: Workspace, mission: Mission, file: File) {
  if (file.size > MAX_TRANSFER_BYTES) throw new Error('Tiedostokoko ylittää 6 MiB.')
  const name = file.name.toLowerCase()
  if (name.endsWith('.json')) return planJson(base, await file.text())
  if (name.endsWith('.xlsx')) return planWorkbook(base, mission, new Uint8Array(await file.arrayBuffer()))
  throw new Error('Valitse JSON- tai XLSX-tiedosto.')
}
