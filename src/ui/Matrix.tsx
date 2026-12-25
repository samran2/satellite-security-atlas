import { useLayoutEffect, useRef } from 'react'
import { say } from '../data/stories.ts'
import { Mitigations } from './Mitigations.tsx'
import { t } from '../i18n.ts'
import { ArrowLeft, ArrowUpRight, Crosshair, Grid3X3, Info, SlidersHorizontal, X } from 'lucide-react'
import { demoMission } from '../data/mission.ts'
import { functions } from '../domain/mission.ts'
import type { Mission, Status } from '../domain/mission.ts'
import { frameworks } from '../domain/navigation.ts'
import type { Framework, MatrixFilter, Route } from '../domain/navigation.ts'
import type { AtlasActions } from './Inspector.tsx'
import { ControlContent, ReferenceLink } from './Inspector.tsx'
import { StatusPill } from './primitives.tsx'

const filters: Record<MatrixFilter, string> = { all: 'Kaikki', gap: 'Puutteet', verified: 'Todennetut', 'not-evaluated': 'Arvioimatta' }
const filterStatuses: Partial<Record<MatrixFilter, Status>> = { gap: 'Puute', verified: 'Todennettu', 'not-evaluated': 'Arvioimatta' }

function officialTechniques(mission: Mission, framework: Framework) {
  return demoMission.references.filter(reference => reference.framework === framework && reference.kind === 'Tekniikka' && reference.checked && reference.tactics?.length
    && mission.references.some(local => local.id === reference.id && local.url === reference.url && local.checked === reference.checked)
    && mission.mappings.some(mapping => mapping.referenceId === reference.id && mapping.state === 'Tarkistettu'))
}

export function Matrix({ mission, route, navigate, actions, statusFor, detail, coverage }: {
  mission: Mission; route: Route; navigate: (next: Partial<Route>, replace?: boolean) => void;
  actions: AtlasActions; statusFor: (id: string) => Status; detail?: (id: string) => React.ReactNode; coverage?: React.ReactNode;
}) {
  const mitigating = route.matrixMode === 'mitigations'
  const content = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!mitigating) return
    content.current?.scrollTo(0, 0)
    if (matchMedia('(max-width: 900px)').matches) window.scrollTo(0, 0)
  }, [mitigating])
  const reviewScenario = route.scenarioId ?? (mitigating && !route.controlId ? mission.scenarios[0]?.id : undefined)
  const mitigationLabel = say('Mitigations', 'Mitigointi')
  const segments = [...new Set(mission.controls.map(control => control.segment))]
  const control = mission.controls.find(item => item.id === route.controlId)
  const techniques = officialTechniques(mission, route.framework)
  const columns = [...new Set(techniques.flatMap(ref => ref.tactics ?? []))]
  return <aside className="side-panel matrix-panel" data-mode={route.matrixMode} aria-label={t("Mission matriisi")}>
    <div className="panel-top">
      <div className="panel-heading"><Grid3X3 size={18} /><span>{t("Mission matriisi")}</span></div>
      <button type="button" className="button review-entry" onClick={() => navigate({ matrixMode: 'review', scenarioId: reviewScenario })}>
        {say('Risk review', 'Riskikatsaus')}<ArrowUpRight size={15} aria-hidden="true"/>
      </button>
      <button type="button" className="icon-button" aria-label={t("Sulje matriisi")} onClick={() => navigate({ section: 'atlas' })}><X size={18} /></button>
    </div>
    <div ref={content} className="panel-scroll workspace-content">
      {mitigating
        ? <h2 className="sr-only">{mitigationLabel}</h2>
        : <div className="workspace-heading"><h2>{t(route.matrixMode === 'controls' ? 'Suojausmatriisi' : 'Taktiikat ja tekniikat')}</h2><p>{route.matrixMode === 'controls' ? t('{areas} osa-aluetta · {controls} suojausta', { areas: segments.length, controls: mission.controls.length }) : t('Mission tarkistetut sovitukset')}</p></div>}
      <div className="segmented" role="group" aria-label={t("Matriisin tyyppi")}>
        <button type="button" aria-pressed={route.matrixMode === 'controls'} onClick={() => navigate({ matrixMode: 'controls' })}>{t("Suojaukset")}</button>
        <button type="button" aria-pressed={route.matrixMode === 'techniques'} onClick={() => navigate({ matrixMode: 'techniques' })}>{t("Taktiikat ja tekniikat")}</button>
        <button type="button" aria-pressed={mitigating} onClick={() => navigate({ matrixMode: 'mitigations' })}>{mitigationLabel}</button>
      </div>
      {mitigating ? <Mitigations mission={mission} route={route} navigate={navigate} actions={actions} statusFor={statusFor}/> : route.matrixMode === 'controls' ? <>
        {control && <div className="matrix-selected"><span><strong className="mono">{control.id}</strong> {t(control.title)}</span><button type="button" className="text-button" onClick={() => actions.showAtlas(undefined, control.id)}><Crosshair size={15} />{t("Palaa valittuun 3D-kohteeseen")}</button></div>}
        <div className="filter-bar"><label><SlidersHorizontal size={15} /> <span className="sr-only">{t("Suojausten suodatin")}</span><select value={route.filter} onChange={event => navigate({ filter: event.target.value as MatrixFilter })}>{Object.entries(filters).map(([id, label]) => <option value={id} key={id}>{t(label)}</option>)}</select></label>
          {route.filter !== 'all' && <button className="text-button" type="button" onClick={() => navigate({ filter: 'all' })}>{t("Nollaa suodatin")}</button>}
        </div>
        <div className="table-scroll" tabIndex={0} role="region" aria-label={t("Suojausmatriisin taulukko")}>
          <table className="matrix-table"><thead><tr><th scope="col">{t("Osa-alue")}</th>{functions.map(item => <th key={item} scope="col">{t(item)}</th>)}</tr></thead>
            <tbody>{segments.map(segment => <tr key={segment}><th scope="row">{t(segment)}</th>{functions.map(kind => {
              const cell = mission.controls.find(item => item.segment === segment && item.function === kind)
              const status = cell && statusFor(cell.id)
              const filter = filterStatuses[route.filter]
              return <td key={kind}>{cell && status && (!filter || status === filter) ? <button type="button" className="matrix-cell" aria-pressed={cell.id === control?.id} onClick={() => actions.selectControl(cell.id)}><span className="mono">{cell.id}</span><span>{t(cell.title)}</span><StatusPill status={status} /></button> : <span className="muted">—</span>}</td>
            })}</tr>)}</tbody>
          </table>
        </div>
      </> : <>
        <div className="filter-bar"><label>{t("Lähdekehys")}<select value={route.framework} onChange={event => navigate({ framework: event.target.value as Framework })}>{frameworks.map(framework => <option key={framework}>{framework}</option>)}</select></label></div>
        {columns.length ? <div className="table-scroll" tabIndex={0} role="region" aria-label={t("Taktiikkojen taulukko")}><table className="matrix-table technique-table"><thead><tr>{columns.map(column => <th scope="col" key={column}>{column}</th>)}</tr></thead><tbody><tr>{columns.map(column => <td key={column}>{techniques.filter(ref => ref.tactics?.includes(column)).map(ref => {
          const mapping = mission.mappings.find(item => item.referenceId === ref.id && item.state === 'Tarkistettu')
          const scenario = mission.scenarios.find(item => item.id === mapping?.scenarioId)
          return <div className="technique-cell" key={ref.id}><ReferenceLink reference={ref} /><strong>{ref.title}</strong><small>{t("Tarkistettu")} {ref.checked}{ref.version ? ` · v${ref.version}` : ''}</small>{scenario && <>
            <small>{scenario.controlIds.join(' · ')}</small><button type="button" className="text-button" onClick={() => navigate({ matrixMode: 'mitigations', scenarioId: scenario.id, controlId: undefined })}>{mitigationLabel}<ArrowUpRight size={13}/></button><button type="button" className="text-button" onClick={() => actions.selectScenario(scenario.id)}>{t("Näytä 3D:ssä")}<ArrowUpRight size={13} /></button>
          </>}</div>
        })}</td>)}</tr></tbody></table></div> : <div className="empty-message"><Info size={20} /><p>{t("Tähän lähdekehykseen ei ole vielä vahvistettu paikallisia tekniikkasovituksia.")}</p></div>}
      </>}
      {control && route.matrixMode === 'controls' && <section className="matrix-detail" aria-label={t("Valittu suojaus")}><button type="button" className="text-button" onClick={() => navigate({ controlId: undefined, scenarioId: undefined })}><ArrowLeft size={14} />{t("Sulje valittu suojaus")}</button><ControlContent mission={mission} control={control} status={statusFor(control.id)} actions={actions} inMatrix details={detail?.(control.id)} /></section>}
      {mitigating && coverage ? <details className="source-fold mission-coverage">
        <summary>{say('All mission controls', 'Koko mission suojaustilanne')}</summary>
        {coverage}
      </details> : coverage}
    </div>
  </aside>
}
