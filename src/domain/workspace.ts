import { demoMission } from '../data/mission.ts'
import { MAX_WORKSPACE_BYTES } from './limits.ts'
import type { Mission, Status } from './mission.ts'
import type { Assessment, Evidence, Workspace } from './schema.ts'
import { workspaceSchema } from './schema.ts'

export function emptyWorkspace(): Workspace {
  return { schemaVersion: 2, revision: 0, missions: [], assessments: [], evidence: [], risks: [], actions: [], runs: [] }
}

export function missionList(workspace: Workspace): Mission[] {
  return [workspace.missions.find(mission => mission.id === demoMission.id) ?? demoMission, ...workspace.missions.filter(mission => mission.id !== demoMission.id)]
}

export function latestAssessment(workspace: Workspace, missionId: string, controlId: string): Assessment | undefined {
  const records = workspace.assessments.filter(item => item.missionId === missionId && item.controlId === controlId)
  return records.findLast(item => item.origin === 'Paikallinen') ?? records.at(-1)
}

export function assessmentEvidence(workspace: Workspace, assessment: Assessment | undefined) {
  return workspace.evidence.find(item => item.id === assessment?.evidenceId)
}

export function mayConfirm(assessment: Assessment, evidence: Evidence | undefined) {
  return assessment.origin === 'Paikallinen' && !assessment.confirmation && Boolean(assessment.assessedOn)
    && assessment.applicability === 'Soveltuu' && assessment.implementation === 'Toteutettu'
    && Boolean(evidence?.passes && evidence.result.trim() && evidence.reference.trim())
}

export function statusOf(assessment: Assessment | undefined): Status {
  if (!assessment) return 'Arvioimatta'
  if (assessment.applicability === 'Ei sovellu') return 'Ei sovellu'
  if (assessment.confirmation) return 'Todennettu'
  return assessment.implementation
}

export function coverageOf(workspace: Workspace, mission: Mission) {
  const records = mission.controls.map(control => latestAssessment(workspace, mission.id, control.id))
  const applicable = records.filter(record => record?.applicability === 'Soveltuu')
  return {
    verified: applicable.filter(record => statusOf(record) === 'Todennettu').length,
    applicable: applicable.length,
    excluded: records.filter(record => record?.applicability === 'Ei sovellu').length,
    unknown: records.filter(record => !record || record.applicability === 'Arvioimatta').length,
  }
}

export const probabilityScale = ['Hyvin epätodennäköinen', 'Epätodennäköinen', 'Mahdollinen', 'Todennäköinen', 'Hyvin todennäköinen']
export const impactScale = ['Vähäinen', 'Rajattu', 'Tuntuva', 'Vakava', 'Mission kannalta kriittinen']

export function riskLevel(likelihood: number, impact: number) {
  const score = likelihood * impact
  if (score <= 4) return { score, label: 'Vähäinen', tone: 'neutral' }
  if (score <= 9) return { score, label: 'Kohtalainen', tone: 'plan' }
  if (score <= 16) return { score, label: 'Merkittävä', tone: 'gap' }
  return { score, label: 'Korkea', tone: 'gap' }
}

export function localDate(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function validateWorkspace(value: unknown): Workspace {
  const parsed = workspaceSchema.safeParse(value)
  if (!parsed.success) {
    const first = parsed.error.issues[0]
    const field = first?.path.join('.')
    throw new Error(field ? `${field} — ${first.message}` : first?.message ?? 'Aineisto ei vastaa skeemaa.')
  }
  const data = { ...parsed.data, missions: parsed.data.missions.map(mission => {
    if (mission.id === demoMission.id && (mission.name === 'Kiertorata-01' || mission.name === 'Orbit-01')) {
      return { ...mission, name: demoMission.name }
    }
    return mission
  }) }
  const portable = { ...data, missions: missionList(data) }
  if (new TextEncoder().encode(JSON.stringify(portable)).length > MAX_WORKSPACE_BYTES) {
    throw new Error('Työtilan varmuuskopion kokoraja ylittyy. Pienennä tuotavaa aineistoa.')
  }
  return data
}

export function migrateWorkspace(value: unknown): Workspace {
  if (typeof value !== 'object' || value === null) throw new Error('Tallennettu aineisto ei vastaa tuettua skeemaa.')
  const stored = value as Record<string, unknown>
  if (stored.schemaVersion === 1) return validateWorkspace({ ...stored, schemaVersion: 2, runs: [], revision: 0 })
  return validateWorkspace(stored)
}
