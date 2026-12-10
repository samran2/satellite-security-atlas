import { ZodError } from 'zod'
import { t } from '../i18n.ts'
import { normalizeSearch, referenceKeys, safeReferenceUrl } from './mission.ts'
import type { Control, Exercise, ExternalReference, Mission } from './mission.ts'
import { functions, statuses } from './mission.ts'
import { controlSchema, date, exerciseSchema, externalReferenceSchema, remediationSchema, schemaErrorMessage } from './schema.ts'
import type { RemediationAction } from './schema.ts'
import { readZip } from './xlsxArchive.ts'

type Archive = ReturnType<typeof readZip>
interface Relationship { target: string; external: boolean }
interface Cell { value: string; formula: boolean; url?: string }
interface WorkbookRow { number: string; cells: Map<string, Cell> }
export interface WorkbookDraft { controls: Control[]; references: ExternalReference[]; exercises: Exercise[]; actions: RemediationAction[]; warnings: string[]; errors: string[] }

export const evaluationHeaders = {
  id: ['Tunnus', 'Suojaustunniste', 'Suojaustunnus', 'SAT-tunnus', 'ID'],
  title: ['Suojaus', 'Hallintakeino', 'Kontrolli', 'Otsikko', 'Title'],
  segment: ['Osa-alue', 'Mission osa-alue', 'Kohdealue', 'Segmentti', 'Segment'],
  function: ['Tehtävä', 'Suojaustehtävä', 'Puolustustehtävä', 'Toiminto', 'Function'],
  referenceRaw: ['Lähdeviite', 'Viite', 'Lähdetunniste', 'SPARTA / ATT&CK / viite', 'ReferenceRaw'],
  design: ['Suunnittelu', 'Toteutusehdotus', 'Toteutus', 'Suositeltu toteutus', 'Design'],
  observations: ['Havainnot', 'Seurattavat havainnot', 'Havainto', 'Observations'],
  acceptance: ['Hyväksymisehto', 'Hyväksymiskriteeri', 'Testi / hyväksymiskriteeri', 'Acceptance'],
  role: ['Vastuurooli', 'Vastuuhenkilö', 'Omistaja', 'Vastuu', 'Role'],
  status: ['Tila', 'Arviointitila', 'Tilanne', 'Status'],
  evidence: ['Näyttöviite', 'Näyttö', 'Näytön sijainti', 'Evidence'],
  date: ['Arviointipäivä', 'Arviointipvm', 'Päiväys', 'Päivämäärä', 'Date'],
} as const

const sourceHeaders = { id: ['Tunnus', 'Tunniste', 'ID'], publisher: ['Julkaisija', 'Publisher'], scope: ['Soveltamisala', 'Kuvaus', 'Scope'], url: ['Linkki', 'Osoite', 'URL'] } as const
const exerciseHeaders = {
  id: ['Tunnus', 'Harjoitustunnus', 'ID'], title: ['Harjoitus', 'Otsikko', 'Title'], controls: ['Suojaukset', 'SAT-suojaukset', 'SAT-tunnukset', 'Controls'],
  setup: ['Alkutila', 'Tilanne', 'Setup'], decision: ['Päätös', 'Decision'], requiredEvidence: ['Vaadittu näyttö', 'Hyväksymisnäyttö', 'RequiredEvidence'], result: ['Tulos', 'Result'],
} as const
const actionHeaders = {
  id: ['Korjaustunnus', 'Tunnus', 'ID'], controlId: ['Suojaus', 'Suojaustunnus', 'SAT-tunnus', 'ControlId'], observation: ['Alkuperäinen havainto', 'Havainto', 'Puute', 'Observation'],
  action: ['Korjaustoimi', 'Toimenpide', 'Action'], owner: ['Omistaja', 'Vastuuhenkilö', 'Owner'], due: ['Määräpäivä', 'Määräaika', 'Due'], status: ['Tila', 'Status'],
} as const

type Headers = Readonly<Record<string, readonly string[]>>
const normalizeHeader = (text: string) => normalizeSearch(text.trim()).replace(/[^a-z0-9]/g, '')

function parseXml(archive: Archive, path: string, required = true) {
  const xml = archive.text(path)
  if (!xml && !required) return undefined
  if (!xml || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error(t('XLSX-osaa {path} ei voitu lukea.', { path }))
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.getElementsByTagNameNS('*', 'parsererror').length) throw new Error(t('XLSX-osan {path} XML on vioittunut.', { path }))
  return doc
}

function all(node: Document | Element, name: string) { return [...node.getElementsByTagNameNS('*', name)] }

function relationId(node: Element) {
  return [...node.attributes].find(attribute => attribute.localName === 'id' && attribute.namespaceURI?.includes('relationships'))?.value ?? ''
}

function relations(archive: Archive, docPath: string): Map<string, Relationship> {
  const index = docPath.lastIndexOf('/') + 1
  const path = `${docPath.slice(0, index)}_rels/${docPath.slice(index)}.rels`
  const document = parseXml(archive, path, false)
  return new Map(document ? all(document, 'Relationship').map(node => [node.getAttribute('Id') ?? '', { target: node.getAttribute('Target') ?? '', external: node.getAttribute('TargetMode') === 'External' }]) : [])
}

function internalPart(from: string, relation: Relationship | undefined) {
  if (!relation || relation.external || !relation.target || /[:\\%?#]/.test(relation.target)) throw new Error(t('XLSX-välilehden sisäinen viite ei ole tuettu.'))
  const root = relation.target.startsWith('/') ? [] : from.split('/').slice(0, -1)
  for (const section of relation.target.split('/')) {
    if (section === '..') {
      if (!root.length) throw new Error(t('XLSX-välilehden sisäinen viite on rikkoutunut.'))
      root.pop()
    } else if (section && section !== '.') root.push(section)
  }
  return root.join('/')
}

function worksheet(archive: Archive, path: string, strings: string[]) {
  const doc = parseXml(archive, path)
  if (!doc) return []
  const linkRelations = relations(archive, path)
  const links = new Map(all(doc, 'hyperlink').map(node => [node.getAttribute('ref') ?? '', linkRelations.get(relationId(node))]))
  const rows = all(doc, 'row')
  if (rows.length > 2000) throw new Error(t('XLSX-välilehdessä on liian monta riviä.'))
  return rows.map((row, i): WorkbookRow => {
    const entries = all(row, 'c')
    if (entries.length > 180) throw new Error(t('XLSX-rivillä on liian monta solua.'))
    const cells = new Map<string, Cell>()
    for (const [j, cell] of entries.entries()) {
      const address = cell.getAttribute('r') ?? `${String.fromCharCode(65 + j)}${i + 1}`
      const column = /^[A-Z]+/.exec(address)?.[0]
      if (!column) continue
      if (cells.has(column)) throw new Error(t('XLSX-rivillä on kahdentunut solu.'))
      const type = cell.getAttribute('t')
      const raw = all(cell, 'v')[0]?.textContent ?? ''
      const text = type === 'inlineStr' ? all(cell, 't').map(node => node.textContent).join('')
        : type === 's' ? strings[Number(raw)] ?? '' : raw
      const link = links.get(address)
      cells.set(column, { value: text.trim(), formula: all(cell, 'f').length > 0, url: link?.external ? link.target : undefined })
    }
    return { number: row.getAttribute('r') ?? `${i + 1}`, cells }
  })
}

function namedRows<T extends Headers>(rows: WorkbookRow[], headers: T, required: (keyof T)[], warnings: string[], sheet: string, skipDerived = false) {
  const alias = new Map(Object.entries(headers).flatMap(([key, aliases]) => aliases.map(name => [normalizeHeader(name), key as keyof T] as const)))
  for (const [index, row] of rows.entries()) {
    const matched = new Map<keyof T, string>()
    for (const [column, cell] of row.cells) {
      if (cell.formula || (skipDerived && column === 'N')) continue
      const name = alias.get(normalizeHeader(cell.value))
      if (name) matched.set(name, column)
    }
    if (!required.every(key => matched.has(key))) continue
    return rows.slice(index + 1).map(item => {
      const values = {} as Record<keyof T, string>
      for (const key of Object.keys(headers) as (keyof T)[]) {
        const cell = item.cells.get(matched.get(key) ?? '')
        if (cell?.formula) warnings.push(t('{sheet}, rivi {row} · kaavakenttä {field} ohitettiin.', {
          sheet: t(sheet), row: item.number, field: String(key),
        }))
        const hyperlink = key === 'url' || key === 'evidence' ? cell?.url : undefined
        values[key] = cell?.formula ? '' : hyperlink ?? cell?.value ?? ''
      }
      return { values, row: item.number }
    }).filter(row => Object.values(row.values).some(Boolean))
  }
  throw new Error(t('{sheet}-välilehden vaadittuja otsikoita ei löytynyt.', { sheet: t(sheet) }))
}

export function excelDate(value: string, uses1904 = false) {
  if (!value) return null
  const dotted = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value)
  const iso = dotted ? `${dotted[3]}-${dotted[2].padStart(2, '0')}-${dotted[1].padStart(2, '0')}` : value
  if (date.safeParse(iso).success) return iso
  if (/^\d+(?:\.\d+)?$/.test(value)) {
    const days = Math.floor(Number(value))
    if (days < (uses1904 ? 0 : 1) || days > 2_958_000 || (!uses1904 && days === 60)) throw new Error(t('Excel-päivämäärä on virheellinen.'))
    const epoch = uses1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 31)
    return date.parse(new Date(epoch + (uses1904 || days < 60 ? days : days - 1) * 86_400_000).toISOString().slice(0, 10))
  }
  throw new Error(t('Päiväys ei ole kelvollinen ({value}).', { value: value.slice(0, 28) }))
}

export function expandControlList(value: string) {
  return [...new Set(value.split(/[,;\s]+/).filter(Boolean).map(token => {
    const part = /^(?:SAT-)?(\d{1,5})$/i.exec(token)
    if (!part) throw new Error(t('Suojausviite {id} on virheellinen.', { id: token }))
    return `SAT-${part[1].padStart(2, '0')}`
  }))]
}

export function stableImportId(value: string) {
  let hash = 0xcbf29ce484222325n
  for (const unit of value) hash = BigInt.asUintN(64, (hash ^ BigInt(unit.codePointAt(0) ?? 0)) * 0x100000001b3n)
  return `xlsx-${hash.toString(16).padStart(16, '0')}`
}

export function readWorkbook(bytes: Uint8Array, mission: Mission): WorkbookDraft {
  const archive = readZip(bytes)
  const workbookPath = 'xl/workbook.xml'
  const workbook = parseXml(archive, workbookPath)
  if (!workbook) throw new Error(t('Työkirjan määrittely puuttuu.'))
  const workbookRelations = relations(archive, workbookPath)
  const uses1904 = ['1', 'true'].includes(all(workbook, 'workbookPr')[0]?.getAttribute('date1904') ?? '')
  const stringTable = parseXml(archive, 'xl/sharedStrings.xml', false)
  const strings = stringTable ? all(stringTable, 'si').map(entry => all(entry, 't').map(node => node.textContent).join('')) : []
  const sheets = new Map(all(workbook, 'sheet').map(sheet => [normalizeHeader(sheet.getAttribute('name') ?? ''), relationId(sheet)]))
  const sheetRows = (name: string) => {
    const id = sheets.get(normalizeHeader(name))
    return id ? worksheet(archive, internalPart(workbookPath, workbookRelations.get(id)), strings) : []
  }
  const warnings: string[] = []
  const errors: string[] = []
  const draft: WorkbookDraft = { controls: [], references: [], exercises: [], actions: [], warnings, errors }
  if (archive.macroPresent) warnings.push(t('Paketissa oli makro-osa. Se ohitettiin.'))
  const evaluate = sheetRows('Arviointi')
  if (!evaluate.length) throw new Error(t('Työkirjasta puuttuu Arviointi-välilehti tai sen rivit.'))
  const fields = namedRows(evaluate, evaluationHeaders, ['id', 'title', 'segment', 'function'], warnings, 'Arviointi', true)
  const seen = new Set<string>()
  function collect<T extends { id: string }>(items: T[], sheet: string, row: string, create: () => T | undefined) {
    try {
      const item = create()
      if (!item) return
      const key = `${sheet}:${item.id}`
      if (seen.has(key)) throw new Error(t('Kahdentunut tunniste {id}.', { id: item.id }))
      seen.add(key)
      items.push(item)
    } catch (error) {
      const message = error instanceof ZodError ? schemaErrorMessage(error) : error instanceof Error ? error.message : undefined
      errors.push(t('{sheet}, rivi {row} · {message}', { sheet: t(sheet), row, message: t(message ?? 'Virheellinen rivi.') }))
    }
  }
  for (const { values, row } of fields) collect(draft.controls, 'Arviointi', row, () => {
    const ids = expandControlList(values.id)
    const [id] = ids
    if (ids.length > 1) throw new Error(t('Arviointiriville kuuluu yksi SAT-tunnus.'))
    if (!id || !mission.controls.some(control => control.id === id)) {
      throw new Error(t('Suojaus {id} tarvitsee ensin mission kohdekytkennän.', { id: id ?? t('ilman tunnistetta') }))
    }
    const kind = functions.find(item => normalizeHeader(item) === normalizeHeader(values.function))
    const status = statuses.find(item => normalizeHeader(item) === normalizeHeader(values.status || 'Arvioimatta'))
    if (!kind || !status) throw new Error(t('Suojaustehtävä tai arviointitila on tuntematon.'))
    return controlSchema.parse({ ...values, id, function: kind, status, evidence: values.evidence || null, date: excelDate(values.date, uses1904) })
  })
  const sources = sheetRows('Lähteet')
  if (sources.length) for (const { values, row } of namedRows(sources, sourceHeaders, ['id', 'publisher'], warnings, 'Lähteet')) collect(draft.references, 'Lähteet', row, () => {
    if (values.url && !safeReferenceUrl(values.url)) warnings.push(t('Lähteet, rivi {row} · linkki säilytetään tekstinä tarkistettavaksi.', { row }))
    return externalReferenceSchema.parse(values)
  })
  const exercises = sheetRows('Harjoitukset')
  if (exercises.length) for (const { values, row } of namedRows(exercises, exerciseHeaders, ['id', 'title', 'controls'], warnings, 'Harjoitukset')) collect(draft.exercises, 'Harjoitukset', row, () => {
    const controls = expandControlList(values.controls)
    const missing = controls.filter(id => !mission.controls.some(control => control.id === id))
    if (missing.length) throw new Error(t('Harjoitukseen liitettyä suojausta ei löydy ({ids}).', { ids: missing.join(', ') }))
    return exerciseSchema.parse({ ...values, controls, result: values.result || null })
  })
  const actions = sheetRows('Korjausjono')
  if (actions.length) for (const { values, row } of namedRows(actions, actionHeaders, ['controlId', 'action', 'owner'], warnings, 'Korjausjono')) collect(draft.actions, 'Korjausjono', row, () => {
    if (!values.action && !values.owner) return undefined
    const controls = expandControlList(values.controlId)
    const [controlId] = controls
    if (controls.length > 1) throw new Error(t('Korjaustoimelle kuuluu yksi SAT-tunnus.'))
    if (!mission.controls.some(control => control.id === controlId)) throw new Error(t('Korjaustoimen suojausviite puuttuu.'))
    const status = ['Avoin', 'Työn alla', 'Valmis'].find(item => normalizeHeader(item) === normalizeHeader(values.status || 'Avoin'))
    if (!status) throw new Error(t('Korjaustila on tuntematon.'))
    return remediationSchema.parse({ ...values, controlId, status, id: stableImportId(`${mission.id}:korjaus:${values.id || JSON.stringify(values)}`),
      missionId: mission.id, due: excelDate(values.due, uses1904), origin: 'XLSX', tests: [], createdAt: '2026-01-01T00:00:00.000Z' })
  })
  const known = new Set([...mission.references, ...draft.references].map(source => source.id))
  for (const item of draft.controls) for (const id of referenceKeys(item.referenceRaw)) if (!known.has(id)) {
    warnings.push(t('{id} · lähdeviite {reference} jäi tarkistettavaksi.', { id: item.id, reference: id }))
  }
  if (!draft.controls.length && !errors.length) errors.push(t('Arviointi-välilehdellä ei ole tuotavia suojauksia.'))
  return draft
}
