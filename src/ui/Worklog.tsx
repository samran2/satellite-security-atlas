import { t } from '../i18n.ts'
import { isBuiltInOrbitalRisk } from '../data/mission.ts'
import { cloneElement, useId, useRef, useState } from 'react'
import type { FormEvent, ReactElement } from 'react'
import { CheckCircle2, ClipboardList, Flag, Plus, Shield, X } from 'lucide-react'
import type { Control, Mission, ThreatScenario } from '../domain/mission.ts'
import { actionStatuses, applicabilityOptions, implementationOptions, riskTypes } from '../domain/schema.ts'
import type { Assessment, Evidence, RemediationAction, Retest, RiskAssessment, Workspace } from '../domain/schema.ts'
import type { UpdateWorkspace } from '../domain/useWorkspace.ts'
import { assessmentEvidence, coverageOf, impactScale, latestAssessment, localDate, mayConfirm, probabilityScale, riskLevel, statusOf } from '../domain/workspace.ts'
import { StatusPill } from './primitives.tsx'

export type LogTab = 'assessment' | 'risk' | 'actions'

function value(form: FormData, key: string) { return String(form.get(key) ?? '').trim() }

const workbookBaseline = 'Työkirjasta tuotu lähtötilanne.'

function isWorkbookBaseline(assessment: Assessment | undefined) {
  return assessment?.origin === 'XLSX' && assessment.comment === workbookBaseline
}

function assessmentComment(assessment: Assessment | undefined) {
  return isWorkbookBaseline(assessment) ? t(workbookBaseline) : assessment?.comment
}

function assessmentCommentInput(assessment: Assessment | undefined) {
  return isWorkbookBaseline(assessment)
    ? { placeholder: t(workbookBaseline) }
    : { defaultValue: assessment?.comment }
}

function useSave() {
  const [message, setMessage] = useState<{ ok: boolean; text: string }>()
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  return {
    busy, message,
    run: async (operation: () => Promise<unknown>, text: string) => {
      if (lock.current) return false
      lock.current = true
      setBusy(true)
      setMessage(undefined)
      try { await operation(); setMessage({ ok: true, text }); return true }
      catch (error) { setMessage({ ok: false, text: error instanceof Error ? error.message : 'Tallennus epäonnistui.' }); return false }
      finally { lock.current = false; setBusy(false) }
    },
  }
}

function Message({ value }: { value?: { ok: boolean; text: string } }) {
  if (!value) return null
  return <p className={value.ok ? 'success-text' : 'warning-text'} role={value.ok ? 'status' : 'alert'}>{t(value.text)}</p>
}

function Field({ label, children }: { label: string; children: ReactElement<{ id?: string }> }) {
  const id = useId()
  return <div className="form-field"><label htmlFor={id}>{t(label)}</label>{cloneElement(children, { id })}</div>
}

export function Coverage({ workspace, mission }: { workspace: Workspace; mission: Mission }) {
  const data = coverageOf(workspace, mission)
  return <section className="coverage" aria-label={t("Suojausten kattavuus")}><h3>{t("Kattavuus")}</h3>
    <strong>{data.applicable ? `${data.verified} / ${data.applicable}` : t('Ei vielä laskettavissa')}</strong>
    <p>{t("Todennetut / soveltuviksi arvioidut")}</p>
    <div><span>{t("Arvioimatta")} {data.unknown}</span><span>{t("Rajattu pois")} {data.excluded}</span></div>
    <details><summary>{t("Laskentasääntö")}</summary><p>{t("Nimittäjään lasketaan suojaukset, joiden soveltuvuudeksi on kirjattu Soveltuu. Osoittajaan lasketaan niiden erikseen todennetut arvioinnit.")}</p></details>
  </section>
}

export function AssessmentDetails({ workspace, missionId, controlId }: { workspace: Workspace; missionId: string; controlId: string }) {
  const assessment = latestAssessment(workspace, missionId, controlId)
  const proof = assessmentEvidence(workspace, assessment)
  return <div className="assessment-details">
    <dl className="detail-grid"><div><dt>{t("Soveltuvuus")}</dt><dd>{t(assessment?.applicability ?? 'Arvioimatta')}</dd></div><div><dt>{t("Toteutus")}</dt><dd>{t(assessment?.implementation ?? 'Arvioimatta')}</dd></div></dl>
    {proof ? <><p><strong>{t("Näyttöviite")}</strong> {proof.reference}</p>{proof.result && <p>{proof.result}</p>}</> : <p>{t("Vahvistettua näyttöä ei ole kirjattu.")}</p>}
    {assessment?.confirmation ? <p className="success-text"><CheckCircle2 size={14} />{t("Todennettu")} {assessment.confirmation.confirmedAt.slice(0, 10)} · {assessment.confirmation.reviewer}</p>
      : proof && <p className="muted">{t("Näyttö odottaa erillistä vahvistusta.")}</p>}
    {assessment?.origin === 'XLSX' && <p className="muted">{t("Tuotu XLSX-arvio · alkuperäinen tila")} {t(assessment.originalStatus ?? 'Arvioimatta')}{assessment.assessedOn ? ` · ${assessment.assessedOn}` : ''}</p>}
    {assessment?.comment && <p>{assessmentComment(assessment)}</p>}
  </div>
}

export function RiskSummary({ workspace, missionId, scenarioId }: { workspace: Workspace; missionId: string; scenarioId: string }) {
  return <dl className="detail-grid risk-summary">{riskTypes.map(type => {
    const risk = workspace.risks.findLast(item => item.missionId === missionId && item.scenarioId === scenarioId && item.type === type)
    const severity = risk && riskLevel(risk.likelihood, risk.impact)
    return <div key={type}><dt>{t(type)}</dt><dd>{severity ? <span className={`status-pill status-${severity.tone}`}><Flag size={13} /> {severity.score} · {t(severity.label)}</span> : t('Arvioimatta')}</dd>{risk && <dd className="muted">{risk.reason}</dd>}</div>
  })}</dl>
}

function AssessForm({ mission, control, workspace, update, retest, newAction }: {
  mission: Mission; control: Control; workspace: Workspace; update: UpdateWorkspace; retest?: Retest; newAction: () => void;
}) {
  const assessment = latestAssessment(workspace, mission.id, control.id)
  const proof = assessmentEvidence(workspace, assessment)
  const record = useSave()
  const verification = useSave()
  const history = workspace.assessments.filter(item => item.missionId === mission.id && item.controlId === control.id).toReversed()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const applicability = value(form, 'applicability') as Assessment['applicability']
    const comment = value(form, 'comment')
    const reference = value(form, 'reference')
    const result = value(form, 'result')
    const passes = form.has('passes')
    const now = new Date().toISOString()
    const evidence: Evidence | undefined = reference ? {
      id: crypto.randomUUID(), missionId: mission.id, controlId: control.id, reference, result, passes, recordedAt: now,
    } : undefined
    const next: Assessment = {
      id: crypto.randomUUID(), missionId: mission.id, controlId: control.id, origin: 'Paikallinen', createdAt: now,
      applicability, implementation: value(form, 'implementation') as Assessment['implementation'],
      assessedOn: value(form, 'date') || null, reviewer: value(form, 'reviewer'), comment, evidenceId: evidence?.id,
    }
    void record.run(async () => {
      if (applicability === 'Ei sovellu' && !comment) throw new Error('Kirjaa, miksi suojaus rajataan pois.')
      if (!next.reviewer) throw new Error('Anna arvioijan nimi.')
      if (!reference && (result || passes)) throw new Error('Anna tulokselle paikallinen näyttöviite.')
      if (passes && !result) throw new Error('Kuvaa, miten tulos täyttää hyväksymisehdon.')
      await update(old => ({ ...old, assessments: [...old.assessments, next], evidence: evidence ? [...old.evidence, evidence] : old.evidence }))
    }, 'Arviointi tallennettu.')
  }

  async function confirm(event: FormEvent<HTMLFormElement>, current: Assessment) {
    event.preventDefault()
    const reviewer = value(new FormData(event.currentTarget), 'verifier')
    await verification.run(async () => {
      if (!reviewer) throw new Error('Anna vahvistajan nimi.')
      await update(old => {
        const latest = latestAssessment(old, mission.id, control.id)
        if (!latest || latest.id !== current.id || !mayConfirm(latest, assessmentEvidence(old, latest))) throw new Error('Nykyinen arviointi ei täytä todentamisen ehtoja.')
        return { ...old, assessments: old.assessments.map(item => item.id === latest.id ? { ...item, confirmation: { reviewer, confirmedAt: new Date().toISOString() } } : item) }
      })
    }, 'Todentaminen vahvistettu ja päivitetty matriisiin.')
  }

  return <>
    <div className="work-card"><div className="card-title-row"><span className="mono control-id">{control.id}</span><StatusPill status={statusOf(assessment)} /></div><h3>{t(control.title)}</h3><p><strong>{t("Hyväksymisehto")}</strong> {t(control.acceptance)}</p><AssessmentDetails workspace={workspace} missionId={mission.id} controlId={control.id} /></div>
    {assessment && mayConfirm(assessment, proof) && <form className="work-card form-stack" onSubmit={event => void confirm(event, assessment)}><h3>{t("Vahvista todentaminen")}</h3><p>{t("Tarkista, että kirjattu tulos ja näyttöviite osoittavat hyväksymisehdon täyttyneen.")}</p><Field label={t("Vahvistajan nimi")}><input name="verifier" required maxLength={420} /></Field><button className="button primary" type="submit" disabled={verification.busy}><CheckCircle2 size={15} />{t("Vahvista todentaminen")}</button><Message value={verification.message} /></form>}
    {assessment?.confirmation && <Message value={verification.message} />}
    <form className="work-card form-stack" onSubmit={submit} key={`${assessment?.id ?? 'new'}-${retest?.id ?? ''}`}>
      <h3>{t("Kirjaa arviointi")}</h3>
      <div className="form-grid">
        <Field label={t("Soveltuvuus")}><select name="applicability" defaultValue={retest ? 'Soveltuu' : assessment?.applicability ?? 'Arvioimatta'}>{applicabilityOptions.map(item => <option key={item} value={item}>{t(item)}</option>)}</select></Field>
        <Field label={t("Toteutuksen tila")}><select name="implementation" defaultValue={retest?.passes ? 'Toteutettu' : assessment?.implementation ?? 'Arvioimatta'}>{implementationOptions.map(item => <option key={item} value={item}>{t(item)}</option>)}</select></Field>
        <Field label={t("Arvioijan nimi")}><input name="reviewer" required maxLength={420} defaultValue={retest?.reviewer ?? assessment?.reviewer} /></Field>
        <Field label={t("Arviointipäivä")}><input type="date" name="date" required defaultValue={retest?.date ?? localDate()} /></Field>
      </div>
      <Field label={t("Perustelu tai havaittu puute")}><textarea name="comment" rows={2} maxLength={4500} {...assessmentCommentInput(assessment)} /></Field>
      <Field label={t("Näyttöviite")}><input name="reference" maxLength={420} defaultValue={retest?.reference ?? proof?.reference} placeholder={t("Esimerkiksi testiraportin tunniste")} /></Field>
      <Field label={t("Testitulos")}><textarea name="result" rows={2} maxLength={4500} defaultValue={retest?.result ?? proof?.result} /></Field>
      <label className="check-field"><input name="passes" type="checkbox" defaultChecked={retest?.passes ?? proof?.passes ?? false} />{t("Testitulos täyttää hyväksymisehdon")}</label>
      <div className="button-row"><button className="button primary" type="submit" disabled={record.busy}>{t("Tallenna arviointi")}</button><button className="button" type="button" onClick={newAction}><Plus size={15} />{t("Korjaustoimi")}</button></div>
      <Message value={record.message} />
    </form>
    {history.length > 0 && <section className="content-block"><h3>{t("Arviointihistoria")}</h3>{history.map(item => <details className="saved-item" key={item.id}><summary>{item.assessedOn ?? item.createdAt.slice(0, 10)} · {t(statusOf(item))} · {t(item.origin)}</summary><p>{item.reviewer} {assessmentComment(item)}</p>{item.originalStatus && <p>{t("Tuotu tila")} {t(item.originalStatus)}</p>}{assessmentEvidence(workspace, item) && <p>{t("Näyttöviite")} {assessmentEvidence(workspace, item)?.reference}</p>}</details>)}</section>}
  </>
}

function RiskForm({ mission, workspace, update, scenario }: { mission: Mission; workspace: Workspace; update: UpdateWorkspace; scenario: ThreatScenario }) {
  const save = useSave()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const item: RiskAssessment = {
      id: crypto.randomUUID(), missionId: mission.id, scenarioId: scenario.id, type: value(form, 'type') as RiskAssessment['type'],
      likelihood: Number(form.get('likelihood')), impact: Number(form.get('impact')), reason: value(form, 'reason'), reviewer: value(form, 'reviewer'),
      assessedOn: value(form, 'date'), createdAt: new Date().toISOString(),
    }
    void save.run(() => update(old => ({ ...old, risks: [...old.risks, item] })), `${t(item.type)} ${t('tallennettu.')}`)
  }
  const history = workspace.risks.filter(risk => risk.scenarioId === scenario.id && risk.missionId === mission.id).toReversed()
  return <>
    <div className="work-card"><h3>{t(scenario.title)}</h3><p>{t(scenario.impact)}</p><RiskSummary workspace={workspace} missionId={mission.id} scenarioId={scenario.id} /></div>
    <form className="work-card form-stack" onSubmit={submit}><h3>{t("Kirjaa riskiarvio")}</h3><Field label={t("Arvioinnin tyyppi")}><select name="type">{riskTypes.map(item => <option key={item} value={item}>{t(item)}</option>)}</select></Field>
      {scenario.id === 'debris-conjunction' && isBuiltInOrbitalRisk(mission, scenario) && <p>{t('Pisteytä vaikutus missioon ja sen todennäköisyys asteikolla 1–5. Varsinainen törmäystodennäköisyys arvioidaan ratatiedoista ja niiden epävarmuudesta.')}</p>}
      <div className="form-grid">
        <Field label={t("Todennäköisyys")}><select name="likelihood" defaultValue="" required><option value="" disabled>{t('Valitse arvio')}</option>{probabilityScale.map((item, i) => <option key={item} value={i + 1}>{i + 1} · {t(item)}</option>)}</select></Field>
        <Field label={t("Vaikutus")}><select name="impact" defaultValue="" required><option value="" disabled>{t('Valitse arvio')}</option>{impactScale.map((item, i) => <option key={item} value={i + 1}>{i + 1} · {t(item)}</option>)}</select></Field>
      </div>
      <Field label={t("Riskin perustelu")}><textarea required name="reason" rows={3} maxLength={4500} /></Field><div className="form-grid"><Field label={t("Riskin arvioija")}><input required name="reviewer" maxLength={420} /></Field><Field label={t("Arviointipäivä")}><input required name="date" type="date" defaultValue={localDate()} /></Field></div>
      <details className="saved-item"><summary>{t("Riskipisteet ja luokkarajat")}</summary><p>{t("Todennäköisyys × vaikutus. 1–4 vähäinen, 5–9 kohtalainen, 10–16 merkittävä ja 17–25 korkea.")}</p></details>
      <button className="button primary" type="submit" disabled={save.busy}>{t("Tallenna riskiarvio")}</button><Message value={save.message} />
    </form>
    {history.length > 0 && <section className="content-block"><h3>{t("Riskiarvioiden historia")}</h3>{history.map(item => {
      const { score, label } = riskLevel(item.likelihood, item.impact)
      return <details className="saved-item" key={item.id}><summary>{item.assessedOn} · {t(item.type)} · {score} {t(label)}</summary><p>{item.reviewer} · {item.reason}</p></details>
    })}</section>}
  </>
}

function ActionItem({ action, update, useRetest }: { action: RemediationAction; update: UpdateWorkspace; useRetest: (item: Retest) => void }) {
  const save = useSave()
  function addRetest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const element = event.currentTarget
    const form = new FormData(element)
    const item: Retest = { id: crypto.randomUUID(), date: value(form, 'date'), reviewer: value(form, 'reviewer'), reference: value(form, 'reference'), result: value(form, 'result'), passes: form.has('passes') }
    void save.run(() => update(old => ({ ...old, actions: old.actions.map(existing => existing.id === action.id ? { ...existing, tests: [...existing.tests, item] } : existing) })), 'Uusintatesti tallennettu.').then(ok => { if (ok) element.reset() })
  }
  function setStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const status = value(new FormData(event.currentTarget), 'status') as RemediationAction['status']
    void save.run(() => update(old => ({ ...old, actions: old.actions.map(item => item.id === action.id ? { ...item, status } : item) })), 'Korjaustoimen tila päivitetty.')
  }
  return <details className="saved-item action-item"><summary><span className="mono">{action.controlId}</span> · {action.owner} · {t(action.status)}</summary>
    <p><strong>{t("Alkuperäinen havainto")}</strong> {action.observation || t('Kirjaamaton')}</p><p><strong>{t("Korjaustoimi")}</strong> {action.action}</p>
    <p><strong>{t("Määräpäivä")}</strong> {t(action.due ?? 'Ei määräpäivää')} · {t(action.origin)}</p>
    <form className="button-row action-state" onSubmit={setStatus}><Field label={t("Korjaustila")}><select name="status" defaultValue={action.status}>{actionStatuses.map(item => <option key={item} value={item}>{t(item)}</option>)}</select></Field><button className="button" type="submit" disabled={save.busy}>{t("Päivitä tila")}</button></form>
    {action.tests.map(item => <section className="retest-item" key={item.id}><h4>{t("Uusintatesti")} {item.date}</h4><p>{item.result}</p><p>{item.reference} · {item.reviewer} · {t(item.passes ? 'Hyväksymisehto täyttyy' : 'Avoin tulos')}</p><button className="text-button" type="button" onClick={() => useRetest(item)}>{t("Avaa arviointi uusintatestistä")}</button></section>)}
    <form className="form-stack retest-form" onSubmit={addRetest}><h4>{t("Kirjaa uusintatesti")}</h4><div className="form-grid"><Field label={t("Uusintatestin päivä")}><input name="date" type="date" required defaultValue={localDate()} /></Field><Field label={t("Uusintatestin arvioija")}><input name="reviewer" required maxLength={420} /></Field></div>
      <Field label={t("Uusintatestin näyttöviite")}><input name="reference" required maxLength={420} /></Field><Field label={t("Uusintatestin tulos")}><textarea name="result" required maxLength={4500} rows={2} /></Field><label className="check-field"><input type="checkbox" name="passes" />{t("Hyväksymisehto täyttyi")}</label><button className="button" type="submit" disabled={save.busy}>{t("Tallenna uusintatesti")}</button></form><Message value={save.message} />
  </details>
}

function ActionsForm({ mission, control, workspace, update, useRetest }: {
  mission: Mission; control: Control; workspace: Workspace; update: UpdateWorkspace; useRetest: (id: string, item: Retest) => void;
}) {
  const save = useSave()
  const assessment = latestAssessment(workspace, mission.id, control.id)
  const actions = workspace.actions.filter(item => item.missionId === mission.id).toReversed()
  const [openOnly, setOpenOnly] = useState(false)
  const visible = openOnly ? actions.filter(action => action.status !== 'Valmis') : actions

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const element = event.currentTarget
    const form = new FormData(element)
    const item: RemediationAction = {
      id: crypto.randomUUID(), missionId: mission.id, controlId: control.id, assessmentId: assessment?.id,
      observation: value(form, 'observation'), action: value(form, 'action'), owner: value(form, 'owner'),
      due: value(form, 'due') || null, origin: 'Paikallinen', status: 'Avoin', tests: [], createdAt: new Date().toISOString(),
    }
    void save.run(() => update(old => ({ ...old, actions: [...old.actions, item] })), 'Korjaustoimi tallennettu.').then(ok => { if (ok) element.reset() })
  }

  return <>
    <form className="work-card form-stack" onSubmit={submit}><h3>{t("Uusi korjaustoimi ·")} {control.id}</h3>
      <Field label={t("Alkuperäinen havainto")}><textarea name="observation" required rows={2} maxLength={4500} {...assessmentCommentInput(assessment)} /></Field>
      <Field label={t("Korjaustoimi")}><textarea name="action" required rows={2} maxLength={4500} /></Field>
      <div className="form-grid"><Field label={t("Korjauksen omistaja")}><input name="owner" required maxLength={420} /></Field><Field label={t("Määräpäivä")}><input name="due" type="date" /></Field></div>
      <button type="submit" className="button primary" disabled={save.busy}>{t("Tallenna korjaustoimi")}</button><Message value={save.message} />
    </form>
    <section className="content-block"><h3>{t("Korjausjono")}</h3><label className="check-field"><input type="checkbox" checked={openOnly} onChange={event => setOpenOnly(event.target.checked)} />{t("Näytä vain keskeneräiset")}</label>
      {visible.length ? visible.map(action => <ActionItem key={action.id} action={action} update={update} useRetest={item => useRetest(action.controlId, item)} />) : <p className="muted">{t("Korjausjonossa ei ole valintaa vastaavia toimia.")}</p>}
    </section>
  </>
}

export function Worklog({ mission, workspace, update, tab, chooseTab, controlId, scenarioId, chooseControl, chooseScenario, close }: {
  mission: Mission; workspace: Workspace; update: UpdateWorkspace; tab: LogTab; chooseTab: (tab: LogTab) => void;
  controlId?: string; scenarioId?: string; chooseControl: (id: string) => void; chooseScenario: (id: string) => void; close: () => void;
}) {
  const [retest, setRetest] = useState<{ controlId: string; item: Retest }>()
  const [gaps, setGaps] = useState(false)
  const controls = gaps ? mission.controls.filter(item => statusOf(latestAssessment(workspace, mission.id, item.id)) === 'Puute') : mission.controls
  const control = controls.find(item => item.id === controlId) ?? controls[0]
  const scenario = mission.scenarios.find(item => item.id === scenarioId) ?? mission.scenarios[0]

  return <aside className="side-panel operational-panel" aria-label={t("Arvioinnit ja korjaukset")}>
    <div className="panel-top"><div className="panel-heading"><ClipboardList size={17} />{t("Arvioinnit")}</div><button className="icon-button" type="button" aria-label={t("Sulje arvioinnit")} onClick={close}><X size={18} /></button></div>
    <div className="panel-scroll workspace-content">
      <div className="workspace-heading"><h2>{t(tab === 'assessment' ? 'Suojausarvioinnit' : tab === 'risk' ? 'Mission riskiarviot' : 'Korjausjono')}</h2><p>{t(mission.name)} {t("· Paikallinen työtila")}</p></div>
      <div className="segmented" role="group" aria-label={t("Arvioinnin näkymä")}><button type="button" aria-pressed={tab === 'assessment'} onClick={() => chooseTab('assessment')}>{t("Suojaukset")}</button><button type="button" aria-pressed={tab === 'risk'} onClick={() => chooseTab('risk')}>{t("Riskit")}</button><button type="button" aria-pressed={tab === 'actions'} onClick={() => chooseTab('actions')}>{t("Korjausjono")}</button></div>
      {tab === 'risk' ? <>
        {scenario ? <><Field label={t("Uhkatilanne")}><select value={scenario.id} onChange={event => chooseScenario(event.target.value)}>{mission.scenarios.map(item => <option key={item.id} value={item.id}>{t(item.title)}</option>)}</select></Field><RiskForm key={scenario.id} mission={mission} scenario={scenario} workspace={workspace} update={update} /></> : <p>{t("Missiolla ei ole uhkatilanteita.")}</p>}
      </> : <>
        <label className="check-field"><input type="checkbox" checked={gaps} onChange={event => setGaps(event.target.checked)} />{t("Näytä vain puutteet")}</label>
        {control ? <><Field label={t("Suojaus")}><select value={control.id} onChange={event => { setRetest(undefined); chooseControl(event.target.value) }}>{controls.map(item => <option key={item.id} value={item.id}>{item.id} · {t(item.title)}</option>)}</select></Field>
          {tab === 'assessment' ? <AssessForm key={control.id} mission={mission} control={control} workspace={workspace} update={update} retest={retest?.controlId === control.id ? retest.item : undefined} newAction={() => chooseTab('actions')} />
            : <ActionsForm key={control.id} mission={mission} control={control} workspace={workspace} update={update} useRetest={(id, item) => { setGaps(false); setRetest({ controlId: id, item }); chooseControl(id); chooseTab('assessment') }} />}</> : <p className="muted"><Shield size={15} />{t("Valintaan sopivia suojauksia ei ole.")}</p>}
      </>}
      <Coverage workspace={workspace} mission={mission} />
    </div>
  </aside>
}
