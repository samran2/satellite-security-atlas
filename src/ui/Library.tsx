import { useState } from 'react'
import { ArrowDown, ArrowUpRight, Search } from 'lucide-react'
import { edition, say } from '../data/stories.ts'
import { demoMission } from '../data/mission.ts'
import { t } from '../i18n.ts'
import { normalizeSearch, referenceKeys } from '../domain/mission.ts'
import type { Mission, Status, Interface } from '../domain/mission.ts'
import { shelves } from '../domain/navigation.ts'
import type { Shelf } from '../domain/navigation.ts'
import { ControlContent, ReferenceLink, ThreatContent } from './Inspector.tsx'
import type { AtlasActions } from './Inspector.tsx'
import './library.css'

const titles: Record<Shelf, string> = {
  controls: say('Controls', 'Suojaukset'), risks: say('Risks', 'Riskit'),
  links: say('Architecture', 'Arkkitehtuuri'), methodology: say('Methodology', 'Menetelmät'),
}

interface Props {
  mission: Mission
  actions: AtlasActions
  statusFor: (id: string) => Status
  shelf: Shelf
}

function Methodology({ mission, actions }: Pick<Props, 'mission' | 'actions'>) {
  const count = mission.mappings.filter(item => item.state === 'Tarkistettu').length
  return <article className="library-method">
    <p className="card-kicker">{say('Edition', 'Julkaisu')} {edition} · {t('Aineistoversio')} {mission.datasetVersion}</p>
    <h2>{say('How to read the atlas', 'Näin luet atlasta')}</h2>
    <p>{say('A risk starts with an observation. Compare it with an alternative explanation, review the control and check what evidence would justify a decision.',
      'Aloita riskin arviointi havainnosta. Vertaa sitä vaihtoehtoiseen selitykseen ja tutki, mikä suojaus liittyy riskiin ja millä näytöllä päätöstä voi perustella.')}</p>
    {mission.id === demoMission.id && <>
      <h3>{say('Model, clock and imagery', 'Malli, kello ja kuvat')}</h3>
      <p>{say('Echo-01 and the ground sites are fictional. The circular orbit model gives approximately 7.59 km/s at 550 km. The atlas advances in real time. In a story, the clock moves between scripted UTC observations. Rotation and zoom change the camera only.',
        'Echo-01 ja maa-asemat ovat kuvitteellisia. Ympyräratamallin nopeus 550 km:n korkeudessa on noin 7,59 km/s. Atlas etenee tosiajassa. Tarinassa kello siirtyy käsikirjoitettujen UTC-havaintojen välillä. Kierto ja zoomaus liikuttavat vain kameraa.')}</p>
      <p>{say('The Earth imagery is historical. Celestial positions are calculated. The Starlink replay uses a recorded set of orbital elements. Exercise telemetry, delays and outcomes are synthetic. No real commands are transmitted.',
        'Maan kuvat ovat historiallisia. Taivaankappaleiden sijainnit lasketaan. Starlink-toisto käyttää tallennettuja rataelementtejä. Harjoitusten telemetria, viiveet ja tulokset on luotu harjoitteluun. Oikeita komentoja ei lähetetä.')}</p>
      <section className="imagery-credit" aria-labelledby="nasa-imagery">
        <h3 id="nasa-imagery">{say('NASA imagery', 'NASAn kuvalähteet')}</h3>
        <p>{say('NASA Earth Observatory provides the Blue Marble surface and cloud mosaics and the Black Marble night lights. Cloud detail draws on a Terra MODIS image of the Pacific by Jeff Schmaltz, NASA LANCE/EOSDIS Rapid Response. The 3D view simulates cloud height, light and shadows.',
          'Maan pinta ja pilvialueet perustuvat NASA Earth Observatoryn Blue Marble -kuviin ja yövalot Black Marble -kuviin. Pilvien yksityiskohdissa käytetään Jeff Schmaltzin Terra MODIS -kuvaa Tyyneltämereltä (NASA LANCE/EOSDIS Rapid Response). Pilvien korkeus, valaistus ja varjot ovat laskennallisia.')}</p>
        <a href="https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&amp;VERSION=1.3.0&amp;REQUEST=GetMap&amp;LAYERS=MODIS_Terra_CorrectedReflectance_TrueColor&amp;STYLES=&amp;CRS=EPSG:4326&amp;BBOX=57.99,11.58,61.99,19.58&amp;WIDTH=768&amp;HEIGHT=768&amp;FORMAT=image/jpeg&amp;TIME=2024-06-05" target="_blank" rel="noopener noreferrer">
          {say('Compare clouds over Sweden · 5 June 2024', 'Vertaa pilviä Ruotsin yllä · 5.6.2024')} <ArrowUpRight size={16} aria-hidden="true" />
        </a>
        <p>{say('This separate reference image comes from NASA’s Global Imagery Browse Services (GIBS), part of the Earth Science Data and Information System (ESDIS). Blue Marble is the default. Choose NOAA in Earth settings to check GIBS every ten minutes for GOES East and West GeoColor imagery (CIRA/NOAA) over the Western Hemisphere. The global layer checks hourly for new NOAA-20 VIIRS swaths over the previous UTC day’s mosaic. See Earth settings for scan times and coverage.',
          'Erillisen vertailukuvan tarjoaa NASAn Global Imagery Browse Services (GIBS), joka kuuluu Earth Science Data and Information System -järjestelmään (ESDIS). Oletuksena on Blue Marble. Kun valitset Maan asetuksista NOAA:n, demo tarkistaa kymmenen minuutin välein, onko GIBS-palvelussa uusia GOES East- ja West -satelliittien GeoColor-kuvia (CIRA/NOAA) läntiseltä pallonpuoliskolta. Demo tarkistaa uudet NOAA-20 VIIRS -kuvat tunnin välein ja täydentää niitä edellisen UTC-vuorokauden mosaiikilla. Havaintoajat ja kattavuus näkyvät Maan asetuksissa.')}</p>
        <a href={`${import.meta.env.BASE_URL}kolmannen-osapuolen-lisenssit.txt`} target="_blank" rel="noopener noreferrer">
          {say('Image credits and licenses', 'Kuvien tekijät ja lisenssit')} <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </section>
      <h3>{say('Release history', 'Julkaisuhistoria')}</h3>
      <p>{say('v0.2 supplied the original controls and exercises. Orbit Atlas added orbital hazards and ground sites. Edition 2026.12 connects four stories to their source observations, reviews the local mappings and adds a printable brief.',
        'Versiossa v0.2 määriteltiin alkuperäiset suojaukset ja harjoitukset. Atlas lisäsi kiertoradan riskit ja maa-asemat. Julkaisu 2026.12 yhdistää neljä tarinaa havaintoihin, arvioi lähdesovitukset ja tuo tulostettavan koosteen.')}</p>
    </>}
    <h3>{say('What a review means', 'Mitä arviointi tarkoittaa')}</h3>
    <p>{say('A reviewed mapping links the scope of a publication to a risk. Drafts name the remaining uncertainty. These are local interpretations. A control needs separate evidence before it can be verified. The publisher has not assessed this exercise.',
      'Tarkistettu sovitus liittää julkaisun soveltamisalan riskiin. Luonnos kertoo, mikä jäi epävarmaksi. Nämä ovat paikallisia tulkintoja. Suojauksen todentaminen edellyttää erillistä näyttöä. Lähteen julkaisija ei ole arvioinut harjoitusta.')}</p>
    <p className="mono">{count} {say('reviewed', 'tarkistettu')} · {mission.mappings.length - count} {say('draft', 'luonnos')} · {mission.references.length} {say('sources', 'lähdettä')}</p>
    <h3>{say('Source register', 'Lähderekisteri')}</h3>
    {mission.references.map(source => <details className="source-fold" key={source.id}>
      <summary>{source.id} · {source.title ?? t(source.publisher)}</summary>
      <p>{t(source.publisher)} · {source.version ?? say('Version unspecified', 'Versio ilmoittamatta')} · {say('Source checked', 'Lähde tarkistettu')} {source.checked ?? '—'}</p>
      <p>{t(source.scope)}</p>
      <ReferenceLink reference={source} label={say('Open publication', 'Avaa julkaisu')} />
      {mission.mappings.filter(item => item.referenceId === source.id).map(item =>
        <div className="mapping-note" key={item.scenarioId}>
          <button type="button" className="text-button" onClick={() => actions.selectScenario(item.scenarioId)}>
            {t(mission.scenarios.find(s => s.id === item.scenarioId)?.title ?? item.scenarioId)} <ArrowUpRight size={14} /></button>
          <small>{t(item.state)} · {item.checked ?? '—'}</small><p>{t(item.rationale)}</p>
        </div>)}
    </details>)}
  </article>
}

function InterfaceView({ mission, actions, link }: Pick<Props, 'mission' | 'actions'> & { link: Interface }) {
  const endpoints = [link.from, link.to].map(id => mission.assets.find(asset => asset.id === id)!)
  const related = mission.scenarios.filter(s => endpoints.some(a => s.assetIds.includes(a.id)))
  return <div className="card-content">
    <p className="card-kicker">{link.id} · {t(link.kind)}</p>
    <h2>{endpoints.map(a => t(a.short)).join(' → ')}</h2><p>{t(link.purpose)}</p>
    <div className="link-path">{endpoints.map((a, i) => <div key={i}>
      {i === 1 && <ArrowDown size={20} />}
      <button type="button" onClick={() => actions.showAtlas(a.id)}><small>{i === 0 ? say('From', 'Lähtö') : say('To', 'Kohde')}</small>
        <strong>{t(a.name)} <ArrowUpRight size={14} /></strong><span>{t(a.description)}</span></button>
    </div>)}</div>
    <button className="button primary" onClick={() => actions.trace?.(link.from)}>{say('Show connections in 3D', 'Näytä yhteydet 3D-mallissa')}</button>
    {related.length > 0 && <section className="content-block">
      <h3>{say('Risks at either endpoint', 'Päätepisteiden riskit')}</h3>
      {related.map(s => <button key={s.id} className="list-row" onClick={() => actions.selectScenario(s.id)}>{t(s.title)} <ArrowUpRight size={14} /></button>)}
    </section>}
  </div>
}

function Catalog({ mission, actions, statusFor, shelf }: Props) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const name = (id: string) => t(mission.assets.find(item => item.id === id)?.name ?? id)
  const items = shelf === 'controls' ? mission.controls.map(c => ({
    id: c.id, label: t(c.title), meta: t(c.segment), words: [c.function, c.role, c.design, c.observations, c.acceptance, ...referenceKeys(c.referenceRaw)],
  })) : shelf === 'risks' ? mission.scenarios.map(s => ({
    id: s.id, label: t(s.title), meta: s.controlIds.join(' · '), words: [s.impact, s.observation, s.precondition, s.alternative, ...s.assetIds.map(name), ...mission.mappings.filter(m => m.scenarioId === s.id).map(m => m.referenceId)],
  })) : mission.interfaces.map(l => ({
    id: l.id, label: name(l.from) + ' → ' + name(l.to), meta: t(l.kind), words: [l.purpose],
  }))
  const terms = normalizeSearch(query).trim().split(/\s+/)
  const matches = items.filter(item => {
    const text = normalizeSearch([item.id, item.label, item.meta, ...item.words.map(word => t(word))].join(' '))
    return terms.every(term => text.includes(term))
  })
  const id = (matches.find(item => item.id === selected) ?? matches[0])?.id
  const control = mission.controls.find(c => c.id === id)
  const risk = mission.scenarios.find(s => s.id === id)
  const link = mission.interfaces.find(l => l.id === id)
  const search = say('Search this collection', 'Hae tästä kokoelmasta')
  return <div className="catalog">
    <aside>
      <label className="catalog-filter"><Search size={16} /><input type="search" value={query} aria-label={search} placeholder={search}
        onChange={event => { setQuery(event.target.value); setSelected('') }} />
        <output>{matches.length}/{items.length}</output></label>
      <div className="catalog-items">
        {matches.map(item => <button key={item.id} aria-current={id === item.id || undefined} onClick={() => setSelected(item.id)}>
          <small>{item.id} · {item.meta}</small>{item.label}</button>)}
      </div>
      {matches.length > 0 && <select aria-label={titles[shelf]} onChange={event => setSelected(event.target.value)} value={id}>
        {matches.map(item => <option key={item.id} value={item.id}>{item.id} · {item.label}</option>)}
      </select>}
    </aside>
    <article key={id} className="catalog-detail">
      {!id && <p className="card-content">{t('Ei hakutuloksia.')}</p>}
      {shelf === 'controls' && control && <>
        <ControlContent mission={mission} control={control} status={statusFor(id)} actions={actions} inMatrix
          details={<p>{say('Owner', 'Vastuurooli')} · {t(control.role)}</p>} />
        <button className="text-button" onClick={() => actions.showMatrix(id)}>{t('Näytä matriisissa')} <ArrowUpRight size={14} /></button>
      </>}
      {shelf === 'risks' && risk && <>
        <button className="text-button" onClick={() => actions.selectScenario(id)}>{t('Näytä 3D:ssä')} <ArrowUpRight size={14} /></button>
        <ThreatContent mission={mission} scenario={risk} actions={{ ...actions, selectControl: key => actions.showAtlas(undefined, key), inspectScenarioAsset: key => actions.showAtlas(key) }} />
      </>}
      {shelf === 'links' && link && <InterfaceView mission={mission} link={link} actions={actions} />}
    </article>
  </div>
}

export default function Library(props: Props) {
  const { mission, actions, shelf } = props
  return <main className="library" id="workspace" tabIndex={-1}>
    <header><h1>{say('Security library', 'Turvallisuuskirjasto')}</h1>
      <nav aria-label={say('Collections', 'Kokoelmat')}>{shelves.map(key => <button type="button" key={key} aria-current={key === shelf ? 'page' : undefined}
        onClick={() => actions.openLibrary?.(key)}>{titles[key]}</button>)}</nav>
    </header>
    {shelf === 'methodology' ? <Methodology mission={mission} actions={actions} /> : <Catalog key={mission.id + shelf} {...props} />}
  </main>
}
