import { storyFor } from '../data/stories.ts'
import type { Mission, Point } from './mission.ts'

export const sections = ['atlas', 'stations', 'matrix', 'exercises', 'worklog', 'data', 'library'] as const
export const shelves = ['controls', 'risks', 'links', 'methodology'] as const
export type Shelf = typeof shelves[number]
export const stationIds = ['north', 'coast', 'ridge'] as const
export const stationParts = ['tracking', 'radome', 'operations', 'power', 'standby'] as const
export type StationId = typeof stationIds[number]
export type StationPart = typeof stationParts[number]
export const views = ['overview', 'exterior', 'cutaway', 'close', 'explode'] as const
export const layers = ['structure', 'links', 'threats', 'controls'] as const
export const matrixModes = ['controls', 'techniques', 'mitigations', 'review'] as const
export const frameworks = ['SPARTA', 'MITRE ATT&CK', 'ESA SPACE-SHIELD'] as const
export const matrixFilters = ['all', 'gap', 'verified', 'not-evaluated'] as const

export type Section = typeof sections[number]
export type View = typeof views[number]
export type Layer = typeof layers[number]
export type Framework = typeof frameworks[number]
export type MatrixFilter = typeof matrixFilters[number]
export type Quality = 'auto' | 'light' | 'high'
export type GuidedStep = 'antenna' | 'receiver' | 'exercise' | 'control'

export interface CameraPose { position: Point; target: Point }

export interface Route {
  missionId: string
  section: Section
  view: View
  layer: Layer
  assetId?: string
  scenarioId?: string
  controlId?: string
  exerciseId?: string
  worklogRisk: boolean
  matrixMode: typeof matrixModes[number]
  framework: Framework
  filter: MatrixFilter
  explosion: number
  card: boolean
  guided?: boolean
  story?: boolean
  shelf?: Shelf
  station?: StationId
  part?: StationPart
}

export function defaultRoute(missionId: string): Route {
  return { missionId, section: 'atlas', view: 'exterior', layer: 'structure', worklogRisk: false, matrixMode: 'controls', framework: 'SPARTA', filter: 'all', explosion: 0.68, card: true }
}

function option<T extends string>(list: readonly T[], candidate: string | null, fallback: T): T {
  return list.find(item => item === candidate) ?? fallback
}

export function supportsGuidedDemo(mission: Mission) {
  return mission.id === 'kiertorata-01'
    && mission.assets.some(asset => asset.id === 'antenna' && asset.kind === 'Satelliitin osa')
    && mission.assets.some(asset => asset.id === 'receiver' && asset.kind === 'Satelliitin osa' && asset.anchor.interior)
    && mission.exercises.some(exercise => exercise.id === 'H2')
    && mission.controls.some(control => control.id === 'SAT-04')
}

export function guidedStep(route: Route): GuidedStep | undefined {
  if (!route.guided || route.missionId !== 'kiertorata-01' || !route.card) return
  if (route.section === 'exercises' && route.exerciseId === 'H2') return 'exercise'
  if (route.section !== 'atlas' || route.scenarioId) return
  if (route.assetId === 'receiver' && route.controlId === 'SAT-04') return 'control'
  if (route.controlId) return
  if (route.assetId === 'antenna' || route.assetId === 'receiver') return route.assetId
}

export function parseRoute(url: URL, missions: Mission[]): { route: Route; missing: string[] } {
  const query = url.searchParams
  const missing: string[] = []
  const missionId = query.get('missio')
  const mission = missions.find(item => item.id === missionId) ?? missions[0]
  if (missionId && missionId !== mission.id) missing.push(missionId)
  const base = defaultRoute(mission.id)
  const readId = (key: string, records: { id: string }[]) => {
    const value = query.get(key)
    if (value && records.some(record => record.id === value)) return value
    if (value) missing.push(value.slice(0, 60))
    return undefined
  }
  const controlId = readId('suojaus', mission.controls)
  const scenarioId = readId('tilanne', mission.scenarios)
  const storyId = readId('story', mission.exercises)
  const story = storyFor(mission, mission.exercises.find(exercise => exercise.id === storyId))
  if (storyId && !story) missing.push(storyId)
  if (story) return { route: { ...base, section: 'exercises', exerciseId: storyId, story: true }, missing }
  const screen = query.get('view')
  const section = screen === 'stations' || screen === 'library' || screen === 'matrix' ? screen : option(sections, query.get('nakymä'), base.section)
  const assessmentView = query.get('arviointi')
  const worklogRisk = section === 'worklog' && (assessmentView === 'risk' || (!assessmentView && Boolean(scenarioId && !controlId)))
  const incident = mission.scenarios.find(scenario => scenario.id === scenarioId || (!scenarioId && controlId && scenario.controlIds.includes(controlId)))
  const assetId = readId('kohde', mission.assets) ?? incident?.assetIds[0]
  const asset = mission.assets.find(item => item.id === assetId)
  const view = asset?.anchor.interior ? 'cutaway' : asset && asset.kind !== 'Satelliitin osa' ? 'overview' : base.view
  const rawExplosion = query.get('hajotus')
  const value = Number(rawExplosion)
  return {
    route: {
      ...base, assetId, view: option(views, query.get('kuva'), view),
      section, layer: option(layers, query.get('kerros'), controlId ? 'controls' : scenarioId ? 'threats' : base.layer),
      scenarioId, controlId, worklogRisk, exerciseId: readId('harjoitus', mission.exercises),
      matrixMode: option(matrixModes, query.get('matriisi') ?? (screen === 'matrix' ? query.get('mode') : null), base.matrixMode), framework: option(frameworks, query.get('kehys'), base.framework),
      filter: option(matrixFilters, query.get('suodatin'), base.filter),
      explosion: rawExplosion && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : base.explosion,
      card: query.get('kortti') !== '0',
      guided: query.get('opastus') === '1' && supportsGuidedDemo(mission) ? true : undefined,
      ...(section === 'library' ? { shelf: option(shelves, query.get('shelf'), 'controls') } : {}),
      ...(section === 'stations' ? {
        station: option(stationIds, query.get('station'), 'north'),
        part: option(stationParts, query.get('part'), 'tracking'),
      } : {}),
    },
    missing,
  }
}

export function routeUrl(route: Route, basePath: string, privateState = false) {
  const baseline = defaultRoute(route.missionId)
  if (route.missionId !== 'kiertorata-01' && !privateState) return basePath
  const query = new URLSearchParams()
  if (route.missionId !== 'kiertorata-01') query.set('missio', route.missionId)
  if (route.section === 'exercises' && route.story && route.exerciseId) {
    query.set('story', route.exerciseId)
    return `${basePath}?${query}`
  }
  if (route.section === 'library') {
    query.set('view', 'library')
    if (route.shelf) query.set('shelf', route.shelf)
    return `${basePath}?${query}`
  }
  if (route.section === 'stations') {
    query.set('view', 'stations')
    if (route.station) query.set('station', route.station)
    if (route.part) query.set('part', route.part)
    return `${basePath}?${query}`
  }
  if (route.section !== baseline.section) query.set('nakymä', route.section)
  if (route.view !== baseline.view || route.assetId) query.set('kuva', route.view)
  if (route.layer !== baseline.layer || route.controlId || route.scenarioId) query.set('kerros', route.layer)
  if (route.assetId) query.set('kohde', route.assetId)
  if (route.scenarioId) query.set('tilanne', route.scenarioId)
  if (route.controlId) query.set('suojaus', route.controlId)
  if (route.section === 'worklog') {
    if (route.worklogRisk) query.set('arviointi', 'risk')
    else if (route.scenarioId && !route.controlId) query.set('arviointi', 'assessment')
  }
  if (route.exerciseId) query.set('harjoitus', route.exerciseId)
  if (route.matrixMode !== baseline.matrixMode) query.set('matriisi', route.matrixMode)
  if (route.framework !== baseline.framework) query.set('kehys', route.framework)
  if (route.filter !== baseline.filter) query.set('suodatin', route.filter)
  if (route.explosion !== baseline.explosion) query.set('hajotus', String(route.explosion))
  if (!route.card) query.set('kortti', '0')
  if (guidedStep(route)) query.set('opastus', '1')
  return query.size ? `${basePath}?${query}` : basePath
}

export function validPose(value: unknown): value is CameraPose {
  if (!value || typeof value !== 'object') return false
  const pose = value as CameraPose
  return [pose.position, pose.target].every(point => Array.isArray(point) && point.length === 3 && point.every(n => Number.isFinite(n) && Math.abs(n) < 200))
}
