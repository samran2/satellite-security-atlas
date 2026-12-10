import { z } from 'zod'
import { demoMission } from '../data/mission.ts'
import { functions, statuses } from './mission.ts'

export const identifier = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,87}$/)
export const label = z.string().trim().min(1).max(420)
export const note = z.string().max(4500)
export const date = z.iso.date()
export const moment = z.iso.datetime()
const nullableNote = note.nullable()
const point = z.tuple([z.number(), z.number(), z.number()]).refine(values => values.every(value => Math.abs(value) <= 23), 'Ankkurin koordinaattiraja ylittyy.')
const anchor = z.strictObject({
  node: identifier, position: point, offset: point, explosion: point, pickSize: point.refine(size => size.every(dimension => dimension >= 0.06 && dimension <= 9)), interior: z.boolean().optional(),
})

export const controlSchema = z.strictObject({
  id: identifier, title: label, segment: label, function: z.enum(functions), referenceRaw: note, design: note, observations: note,
  acceptance: label.or(note.refine(value => Boolean(value.trim()))), role: label, status: z.enum(statuses), evidence: nullableNote, date: date.nullable(),
})

export const externalReferenceSchema = z.strictObject({
  id: label, publisher: label, scope: note, url: note, title: label.optional(), kind: z.enum(['Tekniikka', 'Vastatoimi', 'Ohje', 'Lähdekehys']).optional(),
  framework: label.optional(), tactics: z.array(label).max(20).optional(), checked: date.optional(), version: label.optional(), terms: note.optional(), verificationUrl: note.optional(),
})

export const exerciseSchema = z.strictObject({
  id: identifier, title: label, controls: z.array(identifier).max(200), setup: note, decision: note, requiredEvidence: note, result: nullableNote,
})

const verifiedRelations = z.strictObject({ scenarioId: identifier, referenceId: label, state: z.enum(['Tarkistettu', 'Luonnos']), rationale: note, checked: date.optional() })

export const missionSchema = z.strictObject({
  id: identifier, name: label, description: note, orbit: label, payload: label, datasetVersion: label,
  assets: z.array(z.strictObject({ id: identifier, name: label, short: label, group: label, kind: z.enum(['Satelliitin osa', 'Maa-asema', 'Looginen palvelu']), description: note, anchor, defaultPin: z.boolean().optional() })).min(1).max(120),
  interfaces: z.array(z.strictObject({ id: identifier, from: identifier, to: identifier, kind: z.enum(['Komento', 'Telemetria', 'Data', 'Luottamus', 'Riippuvuus']), purpose: note })).max(500),
  scenarios: z.array(z.strictObject({ id: identifier, title: label, assetIds: z.array(identifier).min(1).max(120), controlIds: z.array(identifier).min(1).max(200), precondition: note, impact: note, observation: note, alternative: note })).max(350),
  controls: z.array(controlSchema).min(1).max(300),
  references: z.array(externalReferenceSchema).max(1000),
  mappings: z.array(verifiedRelations).max(1200),
  exercises: z.array(exerciseSchema).max(100),
}).superRefine((mission, ctx) => {
  const tell = (message: string) => ctx.addIssue({ code: 'custom', message })
  const collections = [mission.assets, mission.interfaces, mission.scenarios, mission.controls, mission.references, mission.exercises]
  if (collections.some(records => new Set(records.map(record => record.id)).size !== records.length)) tell(`${mission.id} sisältää kahdentuneen tunnisteen.`)
  if (new Set(mission.assets.map(asset => asset.anchor.node)).size !== mission.assets.length) tell(`${mission.id} sisältää kahdentuneen 3D-ankkurin.`)
  const matrix = mission.controls.map(control => `${control.segment}\u0000${control.function}`)
  if (new Set(matrix).size !== matrix.length) tell(`${mission.id} sisältää kahdentuneen matriisisolun.`)
  const assets = new Set(mission.assets.map(asset => asset.id))
  const controls = new Set(mission.controls.map(control => control.id))
  if (mission.interfaces.some(link => !assets.has(link.from) || !assets.has(link.to))) tell(`${mission.id} sisältää rajapinnan, jolta puuttuu kohde.`)
  if (mission.scenarios.some(scenario => scenario.assetIds.some(id => !assets.has(id)) || scenario.controlIds.some(id => !controls.has(id)))) tell(`${mission.id} sisältää rikkoutuneen uhkatilanteen viitteen.`)
  const linked = new Set(mission.scenarios.flatMap(scenario => scenario.controlIds))
  if (mission.controls.some(control => !linked.has(control.id))) tell(`${mission.id} sisältää suojauksen ilman paikallista uhkatilannetta ja kohdetta.`)
  const scenarioIds = new Set(mission.scenarios.map(scenario => scenario.id))
  const sourceIds = new Set(mission.references.map(reference => reference.id))
  if (mission.mappings.some(mapping => !scenarioIds.has(mapping.scenarioId) || (mapping.state === 'Tarkistettu' && (!sourceIds.has(mapping.referenceId) || !mapping.checked)))) tell(`${mission.id} sisältää rikkoutuneen lähdesovituksen.`)
  if (mission.exercises.some(exercise => exercise.controls.some(control => !controls.has(control)))) tell(`${mission.id} sisältää harjoituksen, jonka suojausta ei löydy.`)
})

export const applicabilityOptions = ['Arvioimatta', 'Soveltuu', 'Ei sovellu'] as const
export const implementationOptions = ['Arvioimatta', 'Puute', 'Suunniteltu', 'Toteutettu'] as const
export const riskTypes = ['Lähtöriski', 'Jäännösriski'] as const
export const actionStatuses = ['Avoin', 'Työn alla', 'Valmis'] as const

const evidence = z.strictObject({ id: identifier, missionId: identifier, controlId: identifier, reference: label, result: note, passes: z.boolean(), recordedAt: moment })
const assessment = z.strictObject({
  id: identifier, missionId: identifier, controlId: identifier, applicability: z.enum(applicabilityOptions), implementation: z.enum(implementationOptions),
  assessedOn: date.nullable(), reviewer: note, comment: note, evidenceId: identifier.optional(), createdAt: moment,
  origin: z.enum(['Paikallinen', 'XLSX']), originalStatus: z.enum(statuses).optional(),
  confirmation: z.strictObject({ reviewer: label, confirmedAt: moment }).optional(),
})
const risk = z.strictObject({
  id: identifier, missionId: identifier, scenarioId: identifier, type: z.enum(riskTypes),
  likelihood: z.number().int().min(1).max(5), impact: z.number().int().min(1).max(5), reason: label.or(note.refine(value => Boolean(value.trim()))),
  reviewer: label, assessedOn: date, createdAt: moment,
})
const retest = z.strictObject({ id: identifier, date, reviewer: label, result: note, reference: label, passes: z.boolean() })
export const remediationSchema = z.strictObject({
  id: identifier, missionId: identifier, controlId: identifier, assessmentId: identifier.optional(), observation: note, action: note,
  owner: label, due: date.nullable(), status: z.enum(actionStatuses), createdAt: moment, tests: z.array(retest).max(150), origin: z.enum(['Paikallinen', 'XLSX']),
})
export const exerciseEventSchema = z.strictObject({
  id: identifier, exerciseId: identifier, phase: z.enum(['Alkutila', 'Poikkeama', 'Havainto', 'Päätöspiste', 'Tuloksen tarkistus']),
  time: moment, received: moment, source: label, text: note, quality: z.enum(['Odotettu', 'Poikkeava', 'Epävarma', 'Tarkistettu']),
  uncertainty: note.optional(), assetIds: z.array(identifier).max(40),
})
const exerciseRun = z.strictObject({
  id: identifier, missionId: identifier, exerciseId: identifier, seed: z.number().int().min(1).max(2147483647), completedAt: moment,
  decision: label, reason: note, events: z.array(exerciseEventSchema).min(1).max(60),
  observationIds: z.array(identifier).max(60).optional(), followUp: note.optional(), controlIds: z.array(identifier).max(200).optional(),
}).refine(run => {
  if (!run.observationIds) return true
  const observations = new Set(run.events.filter(event => event.phase !== 'Päätöspiste').map(event => event.id))
  return new Set(run.observationIds).size === run.observationIds.length && run.observationIds.every(id => observations.has(id))
}, { path: ['observationIds'], message: 'Raportin havaintovalinta ei vastaa harjoitusajon tapahtumia.' })

export const workspaceSchema = z.strictObject({
  schemaVersion: z.literal(2), revision: z.number().int().min(0), missions: z.array(missionSchema).max(30),
  assessments: z.array(assessment).max(3000), evidence: z.array(evidence).max(3000), risks: z.array(risk).max(3000),
  actions: z.array(remediationSchema).max(1600), runs: z.array(exerciseRun).max(1500),
}).superRefine((data, ctx) => {
  const collections = [data.missions, data.assessments, data.evidence, data.risks, data.actions, data.runs]
  const tell = (message: string) => ctx.addIssue({ code: 'custom', message })
  if (collections.some(list => new Set(list.map(item => item.id)).size !== list.length)) tell('Paikallisessa aineistossa on kahdentuneita tunnisteita.')
  const missions = new Map([demoMission, ...data.missions].map(mission => [mission.id, mission]))
  const hasControl = (missionId: string, id: string) => missions.get(missionId)?.controls.some(control => control.id === id)
  const evidenceById = new Map(data.evidence.map(item => [item.id, item]))
  const assessmentsById = new Map(data.assessments.map(item => [item.id, item]))
  for (const item of data.assessments) {
    if (!hasControl(item.missionId, item.controlId)) tell(`Arvioinnin ${item.id} suojausviite puuttuu.`)
    if (item.applicability === 'Ei sovellu' && !item.comment.trim()) tell(`Arvioinnin ${item.id} soveltuvuusrajauksen perustelu puuttuu.`)
    const proof = item.evidenceId ? evidenceById.get(item.evidenceId) : undefined
    if (item.evidenceId && (!proof || proof.missionId !== item.missionId || proof.controlId !== item.controlId)) tell(`Arvioinnin ${item.id} näyttöviite puuttuu.`)
    if (item.confirmation && (item.origin !== 'Paikallinen' || !item.assessedOn || item.applicability !== 'Soveltuu' || item.implementation !== 'Toteutettu' || !proof?.passes || !proof.result.trim())) tell(`Arvioinnin ${item.id} todentamisehdot eivät täyty.`)
  }
  for (const proof of data.evidence) if (!hasControl(proof.missionId, proof.controlId)) tell(`Näytön ${proof.id} suojaus puuttuu.`)
  for (const action of data.actions) {
    if (!hasControl(action.missionId, action.controlId)) tell(`Korjaustoimen ${action.id} suojaus puuttuu.`)
    const original = action.assessmentId ? assessmentsById.get(action.assessmentId) : undefined
    if (action.assessmentId && (original?.missionId !== action.missionId || original.controlId !== action.controlId)) tell(`Korjaustoimen ${action.id} alkuperäinen arviointi puuttuu.`)
  }
  for (const item of data.risks) if (!missions.get(item.missionId)?.scenarios.some(scenario => scenario.id === item.scenarioId)) tell(`Riskin ${item.id} uhkatilanne puuttuu.`)
  for (const item of data.runs) if (!missions.get(item.missionId)?.exercises.some(exercise => exercise.id === item.exerciseId)) tell(`Muistion ${item.id} harjoitus puuttuu.`)
})

export type Workspace = z.infer<typeof workspaceSchema>
export type Assessment = z.infer<typeof assessment>
export type Evidence = z.infer<typeof evidence>
export type RiskAssessment = z.infer<typeof risk>
export type RemediationAction = z.infer<typeof remediationSchema>
export type Retest = z.infer<typeof retest>
export type ExerciseEvent = z.infer<typeof exerciseEventSchema>
export type ExerciseRun = z.infer<typeof exerciseRun>
