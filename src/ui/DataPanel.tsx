import { changeLanguage, language, t } from '../i18n.ts'
import { useRef, useState } from 'react'
import { Database, Download, FolderInput, Info, ShieldCheck, X } from 'lucide-react'
import type { Mission } from '../domain/mission.ts'
import type { Workspace } from '../domain/schema.ts'
import { exportWorkspace, planFile } from '../domain/transfer.ts'
import type { ImportPlan } from '../domain/transfer.ts'
import type { UpdateWorkspace } from '../domain/useWorkspace.ts'
import { localDate } from '../domain/workspace.ts'
import { ReferenceLink } from './Inspector.tsx'
import { saveJson } from './download.ts'

const fieldLabels: Record<string, string> = {
  context: 'Harjoitusajon tiedot', seed: 'Harjoituksen siemen', completedAt: 'Valmistunut', decision: 'Päätös',
  observationIds: 'Raporttiin valitut havainnot', followUp: 'Avoimet kysymykset ja jatkotoimet', controlIds: 'Suojausviitteet',
  title: 'Otsikko', name: 'Nimi', id: 'Tunniste', segment: 'Osa-alue', function: 'Suojaustehtävä', referenceRaw: 'Alkuperäinen viite',
  role: 'Vastuurooli', design: 'Suunnittelu', observations: 'Havainnot', acceptance: 'Hyväksymisehto', date: 'Päiväys',
  originalStatus: 'Tuotu tila', evidence: 'Näyttö', evidenceId: 'Näyttöviite', reviewer: 'Arvioija', assessedOn: 'Arviointipäivä',
  owner: 'Omistaja', due: 'Määräpäivä', action: 'Korjaustoimi', applicability: 'Soveltuvuus', implementation: 'Toteutuksen tila',
  description: 'Kuvaus', url: 'Lähdeosoite', publisher: 'Julkaisija', scope: 'Soveltamisala', datasetVersion: 'Aineistoversio',
  status: 'Tila', origin: 'Alkuperä', controls: 'Suojaukset', tests: 'Uusintatestit',
  exercises: 'Harjoitukset', references: 'Lähteet', mappings: 'Lähdesovitukset', scenarios: 'Uhkatilanteet', assets: 'Kohteet',
  interfaces: 'Rajapinnat', comment: 'Perustelu tai havaittu puute', reason: 'Perustelu', likelihood: 'Todennäköisyys', impact: 'Vaikutus',
}

export function DataPanel({ mission, workspace, ready, update, close }: {
  mission: Mission; workspace: Workspace; ready: boolean; update: UpdateWorkspace; close: () => void;
}) {
  const [plan, setPlan] = useState<ImportPlan>()
  const [resolved, setResolved] = useState(new Set<string>())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const request = useRef(0)

  function cancel() {
    request.current++
    setPlan(undefined)
    setLoading(false)
    setResolved(new Set())
    setError('')
  }

  async function preview(file: File) {
    cancel()
    const id = request.current
    setLoading(true)
    setMessage('')
    try { const next = await planFile(workspace, mission, file); if (request.current === id) setPlan(next) }
    catch (failure) { if (request.current === id) setError(failure instanceof Error && !(failure instanceof DOMException) ? failure.message : 'Tiedostoa ei voitu lukea.') }
    finally { if (request.current === id) setLoading(false) }
  }

  async function apply() {
    if (!plan || loading || plan.errors.length) return
    setLoading(true)
    setError('')
    try {
      const merged = await update(current => plan.apply(current, resolved), plan.revision)
      cancel()
      setMessage(merged.revision === plan.revision ? 'Tiedot olivat jo ajan tasalla.' : 'Valitut tiedot tuotu paikalliseen työtilaan.')
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Tuonti epäonnistui.') }
    finally { setLoading(false) }
  }

  const count = plan?.changes.filter(change => !change.conflict || resolved.has(change.id)).length ?? 0
  return <aside className="side-panel operational-panel" aria-label={t("Aineisto ja tietoja")}>
    <div className="panel-top"><div className="panel-heading"><Database size={17} />{t("Aineisto")}</div><button className="icon-button" type="button" aria-label={t("Sulje aineisto")} onClick={close}><X size={18} /></button></div>
    <div className="panel-scroll workspace-content">
      <div className="workspace-heading"><h2>{t("Aineisto ja tiedonsiirto")}</h2><p>{t(mission.name)} {t("· Aineisto v")}{mission.datasetVersion} {t("· Tallennusskeema v")}{workspace.schemaVersion}</p></div>
      <div className="filter-bar language-choice"><label>{t('Kieli')} <select value={language} onChange={event => changeLanguage(event.target.value === 'en' ? 'en' : 'fi')}><option value="en" lang="en">English</option><option value="fi" lang={language}>{t('Suomi')}</option></select></label></div>
      <section className="work-card form-stack"><h3><FolderInput size={17} />{t("Tuo tiedosto")}</h3><p>{t("Esikatsele XLSX-työkirjan tai JSON-paketin muutokset. Tiedostot käsitellään tässä selaimessa.")}</p>
        <label className="button file-choice">{t("Valitse XLSX- tai JSON-tiedosto")}<input className="sr-only" type="file" accept=".xlsx,.json" disabled={!ready || loading} onChange={event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void preview(file)
        }} /></label>
        {loading && <p role="status">{t("Käsitellään tiedostoa…")}</p>}
        {message && <p role="status" className="success-text">{t(message)}</p>}
        {error && <p role="alert" className="warning-text">{t(error)}</p>}
      </section>
      {plan && <section className="work-card form-stack" aria-label={t("Tuonnin esikatselu")}><h3>{t("Tuonnin esikatselu")}</h3><p>{t(plan.source)} · {count} {t("valittua muutosta /")} {plan.changes.length}</p>
        {plan.errors.length > 0 && <div role="alert" className="warning-text"><strong>{t("Tiedostoa ei voi tuoda")}</strong><ul>{plan.errors.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
        {plan.warnings.length > 0 && <details className="saved-item"><summary>{t("Tarkistettavat havainnot (")}{plan.warnings.length})</summary><ul>{plan.warnings.map((item, index) => <li key={index}>{item}</li>)}</ul></details>}
        {!plan.changes.length && !plan.errors.length && <p>{t("Aineisto vastaa nykyistä tallennusta.")}</p>}
        {plan.changes.map(change => <details className="saved-item import-change" key={change.id}><summary>{change.label}{t(change.conflict ? ' · Ristiriita' : '')}</summary>
          {change.conflict && <label className="check-field"><input type="checkbox" checked={resolved.has(change.id)} onChange={event => {
            const checked = event.target.checked
            setResolved(previous => {
              const next = new Set(previous)
              if (checked) next.add(change.id); else next.delete(change.id)
              return next
            })
          }} />{t(change.id.startsWith('xlsx-arvio:') ? 'Tuo XLSX-arvio historiatiedoksi' : 'Hyväksy tuotu muutos')}</label>}
          <div className="table-scroll" tabIndex={0} role="region" aria-label={t('{label}, kenttäkohtaiset erot', { label: change.label })}><table className="change-table"><thead><tr><th scope="col">{t("Kenttä")}</th><th scope="col">{t("Nykyinen")}</th><th scope="col">{t("Tuotava")}</th></tr></thead><tbody>{change.fields.map(field => <tr key={field.field}><th scope="row">{t(fieldLabels[field.field] ?? field.field)}</th><td>{field.before}</td><td>{field.after}</td></tr>)}</tbody></table></div>
        </details>)}
        <div className="button-row"><button type="button" className="button primary" disabled={!ready || loading || Boolean(plan.errors.length)} onClick={() => void apply()}><ShieldCheck size={16} />{t("Hyväksy tuonti")}</button><button type="button" className="button" disabled={loading} onClick={cancel}>{t("Peruuta tuonti")}</button></div>
      </section>}
      <section className="work-card form-stack"><h3><Download size={17} />{t("Vie JSON")}</h3><p>{t("Varmuuskopio sisältää kaikki missiot ja paikalliset arvioinnit, näytöt, korjaustoimet, sovitukset ja harjoitusmuistiot.")}</p><div className="button-row">
        <button type="button" className="button primary" disabled={!ready} onClick={() => saveJson(t('kiertorata-varmuuskopio-{date}.json', { date: localDate() }), exportWorkspace(workspace))}>{t("Vie JSON-varmuuskopio")}</button>
        <button type="button" className="button" onClick={() => saveJson(`${mission.id}.json`, JSON.stringify({ format: 'kiertorata.mission', version: 1, mission }, null, 2))}>{t("Vie mission määrittely")}</button>
      </div></section>
      <section className="work-card form-stack"><h3><Info size={17} />{t("Tietoja mallista")}</h3><p>{t("Satelliitti, kiertorata, maa-asemien sijainnit ja yhteydet ovat havainnollisia. Harjoitusten ajat, tunnisteet ja havainnot ovat synteettisiä.")}</p><p><strong>{t(mission.orbit)}</strong> · {t(mission.payload)}</p><a className="text-button" href={`${import.meta.env.BASE_URL}kolmannen-osapuolen-lisenssit.txt`} target="_blank" rel="noopener noreferrer">{t("Kolmannen osapuolen lisenssit")}</a></section>
      <section className="content-block"><h3>{t("Lähteet")}</h3>{mission.references.map(ref => <details className="saved-item source-item" key={ref.id}>
        <summary>{ref.id}{ref.title ? ` · ${ref.title}` : ''}</summary><p>{t(ref.publisher)} · {t(ref.kind ?? 'Tuotu viite')} {t("· Versio")} {t(ref.version ?? 'Ei tiedossa')}{ref.checked ? t(' · Tarkistettu {date}', { date: ref.checked }) : t(' · Tarkistuspäivä avoin')}</p><p>{t(ref.scope)}</p>{ref.terms && <p>{t(ref.terms)}</p>}<ReferenceLink reference={ref} label={t("Avaa julkaisijan lähde")} />
      </details>)}</section>
    </div>
  </aside>
}
