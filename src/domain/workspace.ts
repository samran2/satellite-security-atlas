import { t } from '../i18n.ts'
import { demoMission } from '../data/mission.ts'
import { orbitalRiskScenarios } from '../data/profile.ts'
import { MAX_WORKSPACE_BYTES } from './limits.ts'
import type { Mission, Status } from './mission.ts'
import type { Assessment, Evidence, Workspace } from './schema.ts'
import { missionSchema, schemaErrorMessage, workspaceSchema } from './schema.ts'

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

function addBuiltInOrbitalRisks(mission: Mission): Mission {
  if (mission.id !== demoMission.id) return mission
  let updated = mission
  for (const scenario of orbitalRiskScenarios) {
    if (updated.scenarios.some(item => item.id === scenario.id)) continue
    const controls = demoMission.controls.filter(control => scenario.controlIds.includes(control.id))
    const mappings = demoMission.mappings.filter(mapping => mapping.scenarioId === scenario.id)
    const references = demoMission.references.filter(reference => mappings.some(mapping => mapping.referenceId === reference.id))
    const candidate = missionSchema.safeParse({
      ...updated,
      scenarios: [...updated.scenarios, scenario],
      controls: [...updated.controls, ...controls],
      references: [...updated.references, ...references],
      mappings: [...updated.mappings, ...mappings],
    })
    // A customized built-in mission may already use an incoming ID or matrix cell.
    if (candidate.success) updated = candidate.data
  }
  return updated
}

function fitsPortableBackup(data: Workspace) {
  // The importer can resolve the built-in mission when a tight backup leaves it implicit.
  return new TextEncoder().encode(JSON.stringify(data)).length <= MAX_WORKSPACE_BYTES
}

export function validateWorkspace(value: unknown): Workspace {
  const parsed = workspaceSchema.safeParse(value)
  if (!parsed.success) throw new Error(schemaErrorMessage(parsed.error))
  const data = { ...parsed.data, missions: parsed.data.missions.map(mission => {
    if (mission.id === demoMission.id && (mission.name === 'Kiertorata-01' || mission.name === 'Orbit-01')) {
      return { ...mission, name: demoMission.name }
    }
    return mission
  }) }
  const missions = data.missions.map(addBuiltInOrbitalRisks)
  if (missions.some((mission, index) => mission !== data.missions[index])) {
    const upgraded = { ...data, missions }
    if (fitsPortableBackup(upgraded)) return upgraded
  }
  if (!fitsPortableBackup(data)) throw new Error(t('Työtilan varmuuskopion kokoraja ylittyy. Pienennä tuotavaa aineistoa.'))
  return data
}

export function migrateWorkspace(value: unknown): Workspace {
  if (typeof value !== 'object' || value === null) throw new Error(t('Tallennettu aineisto ei vastaa tuettua skeemaa.'))
  const stored = value as Record<string, unknown>
  if (stored.schemaVersion === 1) return validateWorkspace({ ...stored, schemaVersion: 2, runs: [], revision: 0 })
  return validateWorkspace(stored)
}
