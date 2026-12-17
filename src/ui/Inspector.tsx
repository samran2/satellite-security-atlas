import { say, storyFor } from '../data/stories.ts'
import frostValley from './frost-valley.jpg'
import { t } from '../i18n.ts'
import { isBuiltInOrbitalRisk } from '../data/mission.ts'
import { lazy, Suspense, useRef, useState } from 'react'
import { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Box, ChevronDown, ClipboardList, Crosshair, Layers3, Link2, Orbit, Radio, ScanLine, Shield, TriangleAlert, X } from 'lucide-react'
import { controlAssets, interfaceAssets, referenceKeys, safeReferenceUrl } from '../domain/mission.ts'
import type { Asset, Control, ExternalReference, Mission, Status, ThreatScenario } from '../domain/mission.ts'
import type { Route, Shelf } from '../domain/navigation.ts'
import { AssetIcon, Chevron, StatusPill } from './primitives.tsx'

const OrbitalRiskBrief = lazy(() => import('./OrbitalRiskBrief.tsx'))

export interface AtlasActions {
  selectAsset: (id: string, from?: HTMLElement) => void
  selectScenario: (id: string) => void
  inspectScenarioAsset: (id: string) => void
  selectControl: (id: string) => void
  back: () => void
  showMatrix: (id?: string) => void
  mitigate?: (scenarioId: string) => void
  showAtlas: (id?: string, controlId?: string) => void
  assess?: (id: string) => void
  risk?: (id: string) => void
  riskSummary?: (id: string) => React.ReactNode
  exercise?: (id?: string) => void
  beginStory?: (id: string) => void
  trace?: (assetId: string) => void
  openLibrary?: (shelf: Shelf) => void
}

export function ReferenceLink({ reference, label }: { reference: ExternalReference; label?: string }) {
  const uri = safeReferenceUrl(reference.verificationUrl ?? reference.url)
  if (!uri) return <span>{label ?? reference.id}</span>
  return <a className="reference-link" href={uri} target="_blank" rel="noopener noreferrer">{label ?? reference.id}<ArrowUpRight size={13} aria-hidden="true" /></a>
}

export function ControlContent({ mission, control, status, actions, inMatrix, details, acceptanceInGuide }: {
  mission: Mission; control: Control; status: Status; actions: AtlasActions; inMatrix?: boolean; details?: React.ReactNode;
  acceptanceInGuide?: boolean
}) {
  const refs = referenceKeys(control.referenceRaw)
  const linked = controlAssets(mission, control.id)
  return <div className="card-content">
    <div className="card-title-row"><span className="mono control-id">{control.id}</span><StatusPill status={status} /></div>
    <h2>{t(control.title)}</h2>
    <p className="card-subtitle">{t(control.segment)} <span>·</span> {t(control.function)}</p>
    <section className="content-block"><h3>{t("Suojauksen tarkoitus")}</h3><p>{t(control.design)}</p></section>
    <section className="content-block"><h3>{t("Seurattavat havainnot")}</h3><p>{t(control.observations)}</p></section>
    <section className="content-block evidence-block">
      {!acceptanceInGuide && <><h3><ClipboardList size={16} />{t("Hyväksymisehto")}</h3><p>{t(control.acceptance)}</p></>}
      {details ?? <p className="muted">{t("Vahvistettua näyttöä ei ole kirjattu.")}</p>}
    </section>
    <section className="content-block"><h3>{t("Lähdeviitteet")}</h3><div className="tag-list">{refs.map(id => {
      const source = mission.references.find(item => item.id === id)
      const originalId = control.referenceRaw.includes(`${id}¹`) ? `${id}¹` : id
      return source ? <ReferenceLink key={id} reference={source} label={originalId} /> : <span className="tag" key={id}>{originalId}{t("· Tarkistettava")}</span>
    })}</div>{control.referenceRaw.includes('IA-0006¹') && <p className="muted">{t("¹ Isännöityä hyötykuormaa koskeva viite. Paikallinen sovitus on luonnos.")}</p>}</section>
    {inMatrix && mission.mappings.some(item => refs.includes(item.referenceId) && mission.scenarios.some(s => s.id === item.scenarioId && s.controlIds.includes(control.id))) &&
      <details className="source-fold"><summary>{say('How the sources apply', 'Lähteiden soveltuvuus')}</summary>
        {mission.scenarios.filter(s => s.controlIds.includes(control.id) && mission.mappings.some(item => item.scenarioId === s.id && refs.includes(item.referenceId))).map(s =>
          <div key={s.id}><p>{t(s.title)}</p><SourceNotes mission={mission} scenarioId={s.id} references={refs} /></div>)}
      </details>}
    <section className="content-block"><h3>{t("Kohteet")}</h3><div className="tag-list">{linked.map(asset => <button type="button" className="tag clickable" key={asset.id} onClick={() => inMatrix ? actions.showAtlas(asset.id, control.id) : actions.selectAsset(asset.id)}>{t(asset.short)}</button>)}</div></section>
    <div className="button-row">
      {inMatrix ? <button className="button primary" type="button" onClick={() => actions.showAtlas(undefined, control.id)}><Crosshair size={16} />{t("Näytä 3D:ssä")}</button>
        : <button className="button primary" type="button" onClick={() => actions.showMatrix(control.id)}><Layers3 size={16} />{t("Näytä matriisissa")}</button>}
      {actions.assess && <button className="button" type="button" onClick={() => actions.assess?.(control.id)}>{t("Arvioi")}</button>}
    </div>
  </div>
}

export function SourceNotes({ mission, scenarioId, references }: { mission: Mission; scenarioId: string; references?: string[] }) {
  return <>{mission.mappings.filter(item => item.scenarioId === scenarioId && (!references || references.includes(item.referenceId))).map(mapping => {
    const source = mission.references.find(item => item.id === mapping.referenceId)
    return <div className="mapping-note" key={mapping.referenceId}>
      <div>{source ? <ReferenceLink reference={source} label={[source.id, source.title].filter(Boolean).join(' ')} /> : <span>{mapping.referenceId}</span>} <span className="tag">{t(mapping.state)}</span></div>
      <p>{t(mapping.rationale)}</p>
      <small>{source?.version ?? say('Version unspecified', 'Versio ilmoittamatta')} · {say('Scope review', 'Soveltuvuusarvio')} {mapping.checked ?? '—'}</small>
    </div>
  })}</>
}

export function ThreatContent({ mission, scenario, actions, assetId }: { mission: Mission; scenario: ThreatScenario; actions: AtlasActions; assetId?: string }) {
  const mappings = mission.mappings.filter(item => item.scenarioId === scenario.id)
  const orbital = isBuiltInOrbitalRisk(mission, scenario)
  const spacecraftParts = orbital ? mission.assets.filter(asset => scenario.assetIds.includes(asset.id) && asset.kind === 'Satelliitin osa') : []
  return <div className="card-content">
    <p className="card-kicker warning"><TriangleAlert size={14} />{t(orbital ? 'Kiertoradan riskit' : 'Uhkatilanne')}</p>
    <h2>{t(scenario.title)}</h2>
    <section className="content-block"><h3>{t("Vaikutus missioon")}</h3><p>{t(scenario.impact)}</p></section>
    {orbital && <Suspense fallback={<div aria-busy="true" />}><OrbitalRiskBrief scenarioId={scenario.id} /></Suspense>}
    {spacecraftParts.length > 0 && <div className="content-block" role="group" aria-labelledby="scenario-parts-title">
      <h3 id="scenario-parts-title"><Crosshair size={15} />{t('Tarkastele 3D-mallissa')}</h3>
      <div className="tag-list">{spacecraftParts.map(part => <button key={part.id} className="tag clickable risk-part" type="button"
        aria-pressed={part.id === assetId} onClick={() => actions.inspectScenarioAsset(part.id)}>{t(part.name)}</button>)}</div>
    </div>}
    <section className="content-block"><h3>{t("Yleinen ennakkoehto")}</h3><p>{t(scenario.precondition)}</p></section>
    <section className="content-block"><h3>{t("Tutkintaa tukeva havainto")}</h3><p>{t(scenario.observation)}</p></section>
    <section className="content-block"><h3>{t("Vaihtoehtoinen selitys")}</h3><p>{t(scenario.alternative)}</p></section>
    {actions.riskSummary && <section className="content-block"><h3>{t("Riskin vakavuus")}</h3>{actions.riskSummary(scenario.id)}</section>}
    <section className="content-block"><h3>{t("Suojaukset")}</h3><div className="list-rows">{scenario.controlIds.map(id => {
      const control = mission.controls.find(item => item.id === id)
      return <button type="button" className="list-row" key={id} onClick={() => actions.selectControl(id)}><span className="row-icon"><Shield size={17} /></span><span className="row-main"><strong>{id}</strong><small>{t(control?.title ?? '')}</small></span><Chevron /></button>
    })}</div></section>
    {(!orbital || mappings.length > 0) && <section className="content-block"><h3>{t("Lähdesovitukset")}</h3>{!orbital && !mappings.some(item => item.state === 'Tarkistettu' && mission.references.some(ref => ref.id === item.referenceId && ref.kind === 'Tekniikka')) && <p className="muted">{t("Ei vielä sidottua tekniikkaa.")}</p>}
      <SourceNotes mission={mission} scenarioId={scenario.id} /></section>}
    {actions.mitigate && <button className="button primary" type="button" onClick={() => actions.mitigate?.(scenario.id)}><Shield size={15}/>{say('View mitigations', 'Näytä mitigointi')}</button>}
    {actions.risk && <button className="button" type="button" onClick={() => actions.risk?.(scenario.id)}>{t("Arvioi riski")}</button>}
  </div>
}

function AssetContent({ mission, asset, route, actions, statusFor }: { mission: Mission; asset: Asset; route: Route; actions: AtlasActions; statusFor: (id: string) => Status }) {
  const scenarios = mission.scenarios.filter(scenario => scenario.assetIds.includes(asset.id))
  const ids = [...new Set(scenarios.flatMap(scenario => scenario.controlIds))]
  const links = interfaceAssets(mission, asset.id)
  return <div className="card-content">
    <p className="card-kicker"><AssetIcon asset={asset} size={15} />{t(asset.kind)}</p>
    <h2>{t(asset.name)}</h2>
    <p>{t(asset.description)}</p>
    {asset.id === 'antenna' && <button type="button" className="action-tile" onClick={event => actions.selectAsset('receiver', event.currentTarget)}><ScanLine size={21} /><span><strong>{t("Avaa komentovastaanotin")}</strong><small>{t("Näytä satelliitin leikkauskuvassa")}</small></span><ArrowRight size={17} /></button>}
    {route.layer !== 'links' && <section className="content-block"><h3><TriangleAlert size={15} />{t("Uhkatilanteet")}</h3>
      {scenarios.length ? <div className="list-rows">{scenarios.map(scenario => <button type="button" className="list-row" key={scenario.id} onClick={() => actions.selectScenario(scenario.id)}><span className="row-main"><strong>{t(scenario.title)}</strong><small>{scenario.controlIds.join(' · ')}</small></span><Chevron /></button>)}</div> : <p className="muted">{t("Kattavuusaukko. Kohteelle ei ole vielä liitetty omaa uhkatilannetta tai suojausta.")}</p>}
    </section>}
    {route.layer === 'structure' || route.layer === 'links' ? <section className="content-block"><h3><Link2 size={15} /> {t(route.layer === 'links' ? 'Valitun kohteen yhteydet' : 'Rajapinnat ja riippuvuudet')}</h3>
      {links.length ? <div className="list-rows">{links.map(link => {
        const outgoing = asset.id === link.from
        const other = mission.assets.find(item => item.id === (outgoing ? link.to : link.from))
        if (!other) return null
        return <button type="button" className="list-row" key={link.id} onClick={event => actions.selectAsset(other.id, event.currentTarget)}><span className="row-icon">{outgoing ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}</span><span className="row-main"><strong>{t(other.name)}</strong><small>{t(link.kind)} · {t(outgoing ? 'Lähtevä' : 'Saapuva')}</small><small>{t(link.purpose)}</small></span><Chevron /></button>
      })}</div> : <p className="muted">{t("Kohteelle ei ole kytketty rajapintoja.")}</p>}
    </section> : null}
    {route.layer === 'controls' && <section className="content-block"><h3><Shield size={15} />{t("Kohteen suojaukset")}</h3><div className="list-rows">{ids.map(id => <button type="button" className="list-row" key={id} onClick={() => actions.selectControl(id)}><span className="row-main"><strong>{id} · {t(mission.controls.find(control => control.id === id)?.title ?? '')}</strong><small><StatusPill status={statusFor(id)} /></small></span><Chevron /></button>)}</div></section>}
    {scenarios.length > 0 && <details className="source-fold"><summary>{say('Evidence and sources', 'Näyttö ja lähteet')}</summary>
      {scenarios.map(item => <details key={item.id}>
        <summary>{t(item.title)}</summary><p>{t(item.observation)}</p>
        <p>{t('Vaihtoehtoinen selitys')} · {t(item.alternative)}</p>
        <SourceNotes mission={mission} scenarioId={item.id} />
      </details>)}
    </details>}
    {asset.id === 'receiver' && actions.exercise && <button type="button" className="button" onClick={() => actions.exercise?.('H2')}>{t("Avaa H2-harjoitus")}<ArrowRight size={15} /></button>}
  </div>
}

function AssetTree({ mission, select }: { mission: Mission; select: AtlasActions['selectAsset'] }) {
  const buttons = useRef<HTMLButtonElement[]>([])
  return <div className="asset-tree" aria-label={t("Mission kohdeluettelo")} onKeyDown={event => {
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    const nodes = buttons.current.filter(button => button?.offsetParent !== null)
    const index = nodes.indexOf(event.target as HTMLButtonElement)
    if (index < 0 || !nodes.length) return
    event.preventDefault()
    const destination = event.key === 'Home' ? 0 : event.key === 'End' ? nodes.length - 1
      : (index + (['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : -1) + nodes.length) % nodes.length
    nodes[destination].focus()
  }}>
    {(['Satelliitin osa', 'Maa-asema', 'Looginen palvelu'] as const).map(kind => <details key={kind} open={kind === 'Satelliitin osa'}>
      <summary>{t(kind === 'Satelliitin osa' ? 'Satelliitin osat' : kind === 'Maa-asema' ? 'Fyysiset maa-asemat' : 'Loogiset palvelut')} <ChevronDown size={15} /></summary>
      <ul>{mission.assets.filter(asset => asset.kind === kind).map(asset => <li key={asset.id}><button type="button" className="list-row" ref={node => { if (node) buttons.current[mission.assets.indexOf(asset)] = node }} onClick={event => select(asset.id, event.currentTarget)}><span className="row-icon"><AssetIcon asset={asset} /></span><strong>{t(asset.name)}</strong><Chevron /></button></li>)}</ul>
    </details>)}
  </div>
}

function LayerOverview({ mission, route, actions, statusFor }: { mission: Mission; route: Route; actions: AtlasActions; statusFor: (id: string) => Status }) {
  if (route.layer === 'threats') return <div className="card-content"><p className="card-kicker warning"><TriangleAlert size={14} />{t("Uhkat ja riskit")}</p><h2>{t("Mission uhkatilanteet")}</h2><div className="list-rows">{mission.scenarios.map(scenario => <button className="list-row" type="button" key={scenario.id} onClick={() => actions.selectScenario(scenario.id)}><span className="row-main"><strong>{t(scenario.title)}</strong><small>{scenario.controlIds.join(' · ')}</small></span><Chevron /></button>)}</div></div>
  if (route.layer === 'controls') return <div className="card-content"><p className="card-kicker"><Shield size={14} />{t("Suojaukset")}</p><h2>{t("Mission suojaukset")}</h2><button className="button primary" type="button" onClick={() => actions.showMatrix()}><Layers3 size={15} />{t("Avaa suojausmatriisi")}</button><div className="list-rows content-block">{mission.controls.map(control => <button className="list-row" type="button" key={control.id} onClick={() => actions.selectControl(control.id)}><span className="row-main"><strong>{control.id} · {t(control.title)}</strong><small><StatusPill status={statusFor(control.id)} /></small></span><Chevron /></button>)}</div></div>
  return <div className="card-content"><p className="card-kicker"><Link2 size={14} />{t("Yhteydet")}</p><h2>{t("Rajapinnat")}</h2><p>{t("Valitse kohde nähdäksesi sen saapuvat ja lähtevät yhteydet.")}</p><div className="content-block"><AssetTree mission={mission} select={actions.selectAsset} /></div></div>
}

export function Inspector({ mission, route, actions, close, statusFor, detail, coverage, guide }: {
  mission: Mission; route: Route; actions: AtlasActions; close: () => void; statusFor: (id: string) => Status;
  detail?: (id: string) => React.ReactNode; coverage?: React.ReactNode;
  guide?: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false)
  const asset = mission.assets.find(item => item.id === route.assetId)
  const scenario = mission.scenarios.find(item => item.id === route.scenarioId)
  const control = mission.controls.find(item => item.id === route.controlId)
  const title = control ? 'Suojaus' : scenario ? 'Uhkatilanne' : asset ? 'Kohteen tiedot' : 'Mission tiedot'
  const flagship = storyFor(mission, mission.exercises.find(item => item.id === 'H2'))
  const shortcuts = mission.assets.filter(item => item.defaultPin)
  const orbitalRisks = mission.scenarios.filter(item => isBuiltInOrbitalRisk(mission, item))
  return <aside aria-label={t(title)} className={`side-panel inspector ${expanded ? 'mobile-expanded' : ''}`}>
    <div className="panel-top">
      <div className="panel-heading">{asset || control || scenario ? <button type="button" className="icon-button" onClick={actions.back} aria-label={t("Edellinen kohde")}><ArrowLeft size={17} /></button> : <Orbit size={17} />}
        <span>{t(title)}</span></div>
      <div className="panel-actions"><button className="icon-button mobile-only" type="button" aria-label={t(expanded ? 'Pienennä korttia' : 'Laajenna kortti')} aria-expanded={expanded} onClick={() => setExpanded(value => !value)}><ChevronDown size={17} className={expanded ? '' : 'chevron-up'} /></button><button type="button" className="icon-button" aria-label={t("Sulje kortti")} onClick={close}><X size={18} /></button></div>
    </div>
    <div className="panel-scroll" key={control?.id ?? scenario?.id ?? asset?.id ?? 'home'}>
      {guide}
      {control ? <ControlContent mission={mission} control={control} status={statusFor(control.id)} actions={actions} details={detail?.(control.id)} acceptanceInGuide={Boolean(guide)} />
        : scenario ? <ThreatContent mission={mission} scenario={scenario} actions={actions} assetId={asset?.id} />
        : asset ? <AssetContent mission={mission} asset={asset} route={route} actions={actions} statusFor={statusFor} />
        : route.layer !== 'structure' ? <LayerOverview mission={mission} route={route} actions={actions} statusFor={statusFor} />
        : <div className="card-content start-card">
          {flagship && route.view === 'exterior' && actions.beginStory ? <section className="story-cover">
            <div className="story-photo"><img src={frostValley} width="736" height="336" alt="" />
              <span>GS-01 · Frost Valley</span>
            </div>
            <p className="card-kicker">{say('Mission story', 'Missiotarina')} · {flagship.title}</p>
            <h2>{flagship.hook}</h2>
            <p>{flagship.premise}</p>
            <small className="story-duration">{say('90-second story · Go at your own pace', '90 sekunnin tarina · Etene omaan tahtiin')}</small>
            <div className="story-launch">
              <button type="button" className="button primary" onClick={() => actions.beginStory?.('H2')}>{say('Begin mission', 'Aloita missio')} <ArrowRight size={16} /></button>
              <button type="button" className="text-button" onClick={() => actions.selectAsset('bus')}><Box size={15} />{say('Explore spacecraft', 'Tutki satelliittia')}</button>
            </div>
            <button type="button" className="story-index-link" onClick={() => actions.exercise?.()}>{say('All mission stories', 'Kaikki missiotarinat')} <Chevron /></button>
          </section> : <>
            <p className="card-kicker">{t("Mission yleiskuva")}</p>
            <h2>{t(mission.payload)}</h2>
          </>}
          <p className="mission-description">{t(mission.description)}</p>
          <div className="quick-metrics">
            <button type="button" onClick={() => actions.showMatrix()}><Shield size={16} /><strong>{mission.controls.length}</strong><span>{t("Suojausta")}</span></button>
            <button type="button" onClick={() => actions.openLibrary?.('risks')}><TriangleAlert size={16} /><strong>{mission.scenarios.length}</strong><span>{t("Uhkatilannetta")}</span></button>
          </div>
          <button type="button" className="text-button method-link" onClick={() => actions.openLibrary?.('methodology')}>{say('Methodology and sources', 'Menetelmät ja lähteet')} <ArrowRight size={14} /></button>
          {orbitalRisks.length > 0 && <section className="content-block orbital-risk-shortcuts" aria-labelledby="orbital-risks-title">
            <h3 id="orbital-risks-title"><TriangleAlert size={15} />{t('Kiertoradan riskit')}</h3>
            <div className="list-rows">{orbitalRisks.map(item => <button key={item.id} className="list-row" type="button" onClick={() => actions.selectScenario(item.id)}>
              <span className="row-icon">{item.id === 'space-interference' ? <Radio size={17} /> : <Orbit size={17} />}</span>
              <span className="row-main"><strong>{t(item.title)}</strong></span><Chevron />
            </button>)}</div>
          </section>}
          <section className="content-block quick-targets"><h3>{t("Valitse kohde")}</h3><div className="list-rows">
            {shortcuts.map(asset => <button key={asset.id} type="button" className="list-row" onClick={event => actions.selectAsset(asset.id, event.currentTarget)}><span className="row-icon">{asset.id === 'antenna' ? <Radio size={18} /> : <AssetIcon asset={asset} />}</span><span className="row-main"><strong>{t(asset.name)}</strong><small>{t(asset.id === 'antenna' ? 'Komento ja telemetria' : asset.id === 'optics' ? 'Kuvaus ja havaintodata' : 'Lentoelektroniikka ja rakenne')}</small></span><Chevron /></button>)}
          </div></section>
          <section className="content-block"><h3>{t("Kohdeluettelo")}</h3><AssetTree mission={mission} select={actions.selectAsset} /></section>
          {coverage}
        </div>}
    </div>
  </aside>
}
