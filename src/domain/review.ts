import type { Control, Mission, Status, ThreatScenario } from './mission.ts'
import type { RiskAssessment, Workspace } from './schema.ts'
import { latestAssessment, riskLevel, statusOf } from './workspace.ts'

export interface ReviewControl {
  control: Control
  status: Status
  scenarios: ThreatScenario[]
  openActions: number
}

function rating(entry?: RiskAssessment) {
  if (!entry) return
  const { assessedOn, likelihood, impact } = entry
  return { ...riskLevel(likelihood, impact), assessedOn, likelihood, impact }
}

export interface ReviewRow {
  scenario: ThreatScenario
  checks: ReviewControl[]
  next?: ReviewControl
  inherent: ReturnType<typeof rating>
  residual: ReturnType<typeof rating>
  gaps: number
  sharedOpen: number
}

export type ReviewFilter = 'all' | 'gap' | 'unassessed' | 'shared' | 'elevated' | 'actions'

// This is a work order for the exercise. Neither control counts nor missing assessments create a risk score.
function elevated(row: ReviewRow) {
  return row.residual && row.residual.score >= 10 ? row.residual.score : 0
}

export function matchesFilter(row: ReviewRow, filter: ReviewFilter) {
  switch (filter) {
    case 'gap': return row.gaps > 0
    case 'unassessed': return row.checks.some(c => c.status === 'Arvioimatta')
    case 'shared': return row.checks.some(c => c.scenarios.length > 1)
    case 'elevated': return elevated(row) > 0
    case 'actions': return row.checks.some(c => c.openActions > 0)
    case 'all': return true
  }
}

function pending(c: ReviewControl) {
  return c.status !== 'Todennettu' && c.status !== 'Ei sovellu'
}

export function missionReview(mission: Mission, workspace: Workspace) {
  const links = new Map<string, ThreatScenario[]>()
  for (const scenario of mission.scenarios) {
    for (const id of new Set(scenario.controlIds)) {
      if (!links.has(id)) links.set(id, [])
      links.get(id)!.push(scenario)
    }
  }
  const actions = new Map<string, number>()
  for (const a of workspace.actions) {
    if (a.missionId === mission.id && a.status !== 'Valmis') actions.set(a.controlId, (actions.get(a.controlId) ?? 0) + 1)
  }
  const controls: ReviewControl[] = mission.controls.map(control => ({
    control, scenarios: links.get(control.id) ?? [], openActions: actions.get(control.id) ?? 0,
    status: statusOf(latestAssessment(workspace, mission.id, control.id)),
  }))
  const inherent = new Map<string, RiskAssessment>()
  const residual = new Map<string, RiskAssessment>()
  for (const risk of workspace.risks) {
    if (risk.missionId !== mission.id) continue
    const history = risk.type === 'Jäännösriski' ? residual : inherent
    history.set(risk.scenarioId, risk)
  }
  const rows = mission.scenarios.map((scenario): ReviewRow => {
    const ids = new Set(scenario.controlIds)
    const checks = controls.filter(c => ids.has(c.control.id))
    const outstanding = checks.filter(pending)
    const next = outstanding.toSorted((a, b) =>
      Number(b.status === 'Puute') - Number(a.status === 'Puute') || b.scenarios.length - a.scenarios.length)[0]
    return {
      scenario, checks, next,
      inherent: rating(inherent.get(scenario.id)), residual: rating(residual.get(scenario.id)),
      gaps: checks.filter(c => c.status === 'Puute').length,
      sharedOpen: outstanding.filter(c => c.scenarios.length > 1).length,
    }
  }).sort((a, b) => elevated(b) - elevated(a) || b.gaps - a.gaps || b.sharedOpen - a.sharedOpen)
  return {
    controls, rows,
    shared: controls.filter(c => c.scenarios.length > 1).length,
    openActions: controls.reduce((sum, c) => sum + c.openActions, 0),
  }
}

export type MissionReview = ReturnType<typeof missionReview>

export function verificationPreview(review: MissionReview, id: string) {
  const target = review.controls.find(item => item.control.id === id)
  if (!target || !pending(target)) return
  const affected = review.rows.filter(row => row.checks.includes(target)).map(row => {
    const before = row.checks.filter(pending).length
    return { scenario: row.scenario, before, after: before - 1 }
  })
  const before = review.controls.filter(pending).length
  return { affected, before, after: before - 1 }
}
