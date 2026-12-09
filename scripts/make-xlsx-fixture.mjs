import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { strToU8, zipSync } from 'fflate'
import data from '../src/data/v0.2.json' with { type: 'json' }

const sheetNs = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const officeNs = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const packageNs = 'http://schemas.openxmlformats.org/package/2006/relationships'
const header = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const escape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const column = number => String.fromCharCode(65 + number)
const serial = (Date.UTC(2026, 11, 9) - Date.UTC(1899, 11, 30)) / 86_400_000

function cell(at, value) {
  if (typeof value === 'number') return `<c r="${at}" s="1"><v>${value}</v></c>`
  if (value?.formula) return `<c r="${at}" t="str"><f>${escape(value.formula)}</f><v>Todennettu</v></c>`
  return `<c r="${at}" t="inlineStr"><is><t>${escape(value)}</t></is></c>`
}

function rowsToXml(rows, offset = 0, number = 1, hyperlinks = '') {
  const xml = rows.map((row, i) => {
    const r = i + number
    return `<row r="${r}">${row.map((value, j) => cell(`${column(j + offset)}${r}`, value)).join('')}</row>`
  }).join('')
  return `${header}<worksheet xmlns="${sheetNs}" xmlns:r="${officeNs}"><sheetData>${xml}</sheetData>${hyperlinks}</worksheet>`
}

const sheets = ['Arviointi', 'Lähteet', 'Harjoitukset', 'Korjausjono', 'Matriisi']

export function makeWorkbook({ duplicate = false, reverse = true, unknownReference = true } = {}) {
  const evaluation = [['Tunnus', 'Suojaus', 'Osa-alue', 'Tehtävä', 'Lähdeviite', 'Suunnittelu', 'Havainnot', 'Hyväksymisehto', 'Vastuurooli', 'Tila', 'Näyttöviite', 'Arviointipäivä', 'Näyttötila']]
  const controls = reverse ? data.controls.toReversed() : data.controls
  for (const control of controls) {
    const old = control.id === 'SAT-04'
    const reference = control.id === 'SAT-10' && unknownReference ? `${control.referenceRaw} / TESTI-LAHDE` : control.referenceRaw
    evaluation.push([control.id, control.title, control.segment, control.function, reference, control.design, control.observations, control.acceptance, control.role,
      old ? 'Todennettu' : control.status, old ? 'SYNTEETTINEN XLSX-04' : '', old ? serial : '', { formula: '"Todennettu"' }])
  }
  if (duplicate) evaluation.push(evaluation.at(-1))
  const sources = [['Tunniste', 'Julkaisija', 'Soveltamisala', 'Linkki'], ...data.references.map(source => [source.id, source.publisher, source.scope, source.id === 'SPARTA' ? 'Julkaisijan sivu' : source.url])]
  const exercises = [['Tunnus', 'Harjoitus', 'Suojaukset', 'Alkutila', 'Päätös', 'Vaadittu näyttö', 'Tulos'], ...data.exercises.map(item => [item.id, item.title, item.id === 'H2' ? 'SAT-04, 19, 20, 21' : item.controls.join(', '), item.setup, item.decision, item.requiredEvidence, item.result])]
  const action = [['Korjaustunnus', 'Suojaus', 'Alkuperäinen havainto', 'Korjaustoimi', 'Omistaja', 'Määräpäivä', 'Tila'], ['K-TEST-04', 'SAT-04', 'Puuttuva simuloitu uusintatestin tulos.', 'Kirjaa kuvitteellinen uusintatesti.', 'Testivastaava', serial, 'Avoin']]
  const workbook = `${header}<workbook xmlns="${sheetNs}" xmlns:r="${officeNs}"><workbookPr date1904="0"/><sheets>${sheets.map((sheet, i) => `<sheet name="${sheet}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`
  const workbookRelations = `${header}<Relationships xmlns="${packageNs}">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${officeNs}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="style" Type="${officeNs}/styles" Target="styles.xml"/></Relationships>`
  const styles = `${header}<styleSheet xmlns="${sheetNs}"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`
  const types = `application/vnd.openxmlformats-officedocument.spreadsheetml`
  const mime = `${header}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${types}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${types}.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${types}.worksheet+xml"/>`).join('')}</Types>`
  const zip = {
    '[Content_Types].xml': mime,
    '_rels/.rels': `${header}<Relationships xmlns="${packageNs}"><Relationship Id="workbook" Type="${officeNs}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': workbook,
    'xl/styles.xml': styles,
    'xl/_rels/workbook.xml.rels': workbookRelations,
    'xl/worksheets/sheet1.xml': rowsToXml(evaluation, 1, 7),
    'xl/worksheets/sheet2.xml': rowsToXml(sources, 0, 1, '<hyperlinks><hyperlink ref="D2" r:id="source"/></hyperlinks>'),
    'xl/worksheets/sheet3.xml': rowsToXml(exercises),
    'xl/worksheets/sheet4.xml': rowsToXml(action),
    'xl/worksheets/sheet5.xml': rowsToXml([['Johdettu näyttötila', 'Todennettu']]),
    'xl/worksheets/_rels/sheet2.xml.rels': `${header}<Relationships xmlns="${packageNs}"><Relationship Id="source" Type="${officeNs}/hyperlink" Target="https://sparta.aerospace.org/" TargetMode="External"/></Relationships>`,
  }
  return zipSync(Object.fromEntries(Object.entries(zip).map(([name, text]) => [name, strToU8(text)])), { level: 6, mtime: new Date('2026-01-01T00:00:00Z') })
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const directory = new URL('../tests/fixtures/', import.meta.url)
  await mkdir(directory, { recursive: true })
  await writeFile(new URL('kiertorata-v0.2-testi.xlsx', directory), makeWorkbook())
  await writeFile(new URL('kiertorata-kahdentunut-tunnus.xlsx', directory), makeWorkbook({ duplicate: true }))
}
