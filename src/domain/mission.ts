export const functions = ['Ehkäise', 'Havaitse', 'Rajoita ja palauta'] as const
export const statuses = ['Arvioimatta', 'Puute', 'Suunniteltu', 'Toteutettu', 'Todennettu', 'Ei sovellu'] as const
export type FunctionName = typeof functions[number]
export type Status = typeof statuses[number]
export type Point = [number, number, number]

export interface Control {
  id: string
  title: string
  segment: string
  function: FunctionName
  referenceRaw: string
  design: string
  observations: string
  acceptance: string
  role: string
  status: Status
  evidence: string | null
  date: string | null
}

export type ReferenceKind = 'Tekniikka' | 'Vastatoimi' | 'Ohje' | 'Lähdekehys'

export interface ExternalReference {
  id: string
  publisher: string
  scope: string
  url: string
  title?: string
  kind?: ReferenceKind
  framework?: string
  tactics?: string[]
  checked?: string
  version?: string
  terms?: string
  verificationUrl?: string
}

export interface Mapping {
  scenarioId: string
  referenceId: string
  state: 'Tarkistettu' | 'Luonnos'
  rationale: string
  checked?: string
}

export interface Exercise {
  id: string
  title: string
  controls: string[]
  setup: string
  decision: string
  requiredEvidence: string
  result: string | null
}

export interface SceneAnchor {
  node: string
  position: Point
  offset: Point
  explosion: Point
  pickSize: Point
  interior?: boolean
}

export interface Asset {
  id: string
  name: string
  short: string
  group: string
  kind: 'Satelliitin osa' | 'Maa-asema' | 'Looginen palvelu'
  description: string
  anchor: SceneAnchor
  defaultPin?: boolean
}

export interface Interface {
  id: string
  from: string
  to: string
  kind: 'Komento' | 'Telemetria' | 'Data' | 'Luottamus' | 'Riippuvuus'
  purpose: string
}

export interface ThreatScenario {
  id: string
  title: string
  assetIds: string[]
  controlIds: string[]
  precondition: string
  impact: string
  observation: string
  alternative: string
}

export interface Mission {
  id: string
  name: string
  description: string
  orbit: string
  payload: string
  datasetVersion: string
  assets: Asset[]
  interfaces: Interface[]
  scenarios: ThreatScenario[]
  controls: Control[]
  references: ExternalReference[]
  mappings: Mapping[]
  exercises: Exercise[]
}

export function referenceKeys(raw: string) {
  return raw.split(/\s+\/\s+/).map(key => key.replace(/[¹²³⁰⁴-⁹]/g, '').trim()).filter(Boolean)
}

export function controlAssets(mission: Mission, controlId: string) {
  const assetIds = new Set(mission.scenarios.filter(scenario => scenario.controlIds.includes(controlId)).flatMap(scenario => scenario.assetIds))
  return mission.assets.filter(asset => assetIds.has(asset.id))
}

export function interfaceAssets(mission: Mission, assetId: string) {
  return mission.interfaces.filter(link => link.from === assetId || link.to === assetId)
}

export function normalizeSearch(value: string) {
  return value.toLocaleLowerCase('fi').normalize('NFD').replace(/\p{Diacritic}/gu, '')
}

export function safeReferenceUrl(value: string) {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && url.hostname && !url.username && !url.password) return url.href
  } catch { /* Invalid links are rendered as text. */ }
  return undefined
}
