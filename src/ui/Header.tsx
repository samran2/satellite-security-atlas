import { t } from '../i18n.ts'
import { useEffect, useRef, useState } from 'react'
import { BookOpen, ChevronDown, Command, Database, Grid3X3, ListChecks, Orbit, PlayCircle, Search, SatelliteDish, X } from 'lucide-react'
import { normalizeSearch } from '../domain/mission.ts'
import type { Mission } from '../domain/mission.ts'
import type { Section } from '../domain/navigation.ts'
import type { AtlasActions } from './Inspector.tsx'

const navigation = [
  { id: 'atlas', label: 'Atlas', icon: Orbit },
  { id: 'stations', label: 'Maa-asemat', icon: SatelliteDish },
  { id: 'library', label: 'Kirjasto', icon: BookOpen },
  { id: 'matrix', label: 'Matriisi', icon: Grid3X3 },
  { id: 'exercises', label: 'Harjoitukset', icon: PlayCircle },
  { id: 'worklog', label: 'Arvioinnit', icon: ListChecks },
  { id: 'data', label: 'Aineisto', icon: Database },
] as const

interface SearchHit { id: string; label: string; meta: string; kind: 'asset' | 'scenario' | 'control' }

function hits(mission: Mission, query: string): SearchHit[] {
  const words = normalizeSearch(query).trim().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const match = (...values: string[]) => {
    const index = normalizeSearch([...values, ...values.map(value => t(value))].join(' '))
    return words.every(word => index.includes(word))
  }
  const results: SearchHit[] = []
  for (const asset of mission.assets) if (match(asset.name, asset.id, asset.short, asset.group, asset.description)) results.push({ id: asset.id, label: asset.name, meta: asset.kind, kind: 'asset' })
  for (const scenario of mission.scenarios) {
    const refKeys = mission.mappings.filter(mapping => mapping.scenarioId === scenario.id).map(mapping => mapping.referenceId)
    const references = mission.references.filter(ref => refKeys.includes(ref.id))
    if (match(scenario.title, scenario.id, ...references.flatMap(ref => [ref.id, ref.title ?? '', ref.scope]))) results.push({ id: scenario.id, label: scenario.title, meta: 'Uhkatilanne', kind: 'scenario' })
  }
  for (const control of mission.controls) if (match(control.id, control.title, control.segment, control.referenceRaw)) results.push({ id: control.id, label: `${control.id} · ${t(control.title)}`, meta: 'Suojaus', kind: 'control' })
  return results.slice(0, 12)
}

export function Header({ mission, missions, section, changeSection, changeMission, actions }: {
  mission: Mission; missions: Mission[]; section: Section;
  changeSection: (next: Section) => void; changeMission: (id: string) => void; actions: AtlasActions;
}) {
  const [query, setQuery] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [active, setActive] = useState(-1)
  const input = useRef<HTMLInputElement>(null)
  const search = useRef<HTMLDivElement>(null)
  const results = hits(mission, query)

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.matches('input, textarea, select, [contenteditable]') || event.altKey || event.ctrlKey || event.metaKey || event.key !== '/') return
      event.preventDefault()
      input.current?.focus()
    }
    const outside = (event: PointerEvent) => { if (!search.current?.contains(event.target as Node)) setShowSearch(false) }
    window.addEventListener('keydown', shortcut)
    window.addEventListener('pointerdown', outside)
    return () => { window.removeEventListener('keydown', shortcut); window.removeEventListener('pointerdown', outside) }
  }, [])

  const select = (hit: SearchHit) => {
    if (hit.kind === 'asset') actions.selectAsset(hit.id, input.current ?? undefined)
    if (hit.kind === 'scenario') actions.selectScenario(hit.id)
    if (hit.kind === 'control') {
      actions.showAtlas(undefined, hit.id)
    }
    setShowSearch(false)
    setQuery('')
    setActive(-1)
  }

  return <header className="topbar">
    <div className="identity"><button type="button" className="wordmark" onClick={() => changeSection('atlas')} aria-label={t("Kiertorata, avaa atlas")}><span className="brand-mark"><Orbit size={23} strokeWidth={1.8} /></span><span>{t("Kiertorata")}</span></button>
      <label className="mission-select"><span className="sr-only">{t("Valitse missio")}</span><select value={mission.id} onChange={event => changeMission(event.target.value)}>{missions.map(item => <option value={item.id} key={item.id}>{t(item.name)}</option>)}</select><ChevronDown size={13} /></label>
    </div>
    <nav className="top-nav" aria-label={t("Päänavigaatio")}>{navigation.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-current={section === id ? 'page' : undefined} onClick={() => changeSection(id)}><Icon size={16} /><span>{t(label)}</span></button>)}</nav>
    <div className="search" ref={search} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setShowSearch(false) }}>
      <div className="search-field"><Search size={17} aria-hidden="true" /><input ref={input} type="search" role="combobox" aria-label={t("Hae kohteita, uhkia ja suojauksia")} aria-autocomplete="list" aria-expanded={showSearch && Boolean(query.trim())} aria-controls="mission-search-results" aria-activedescendant={showSearch && active >= 0 ? `search-opt-${active}` : undefined} placeholder={t("Hae atlaksesta…")} value={query}
        onChange={event => { setQuery(event.target.value); setShowSearch(true); setActive(-1) }} onFocus={() => setShowSearch(true)} onKeyDown={event => {
          if (event.key === 'Escape' && showSearch) { event.stopPropagation(); setShowSearch(false); setActive(-1) }
          if (!results.length) return
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            setShowSearch(true)
            setActive(value => event.key === 'ArrowDown' ? (value + 1) % results.length : value <= 0 ? results.length - 1 : value - 1)
          }
          if (event.key === 'Enter' && showSearch) { event.preventDefault(); select(results[Math.max(0, active)]) }
        }} />
        {query ? <button className="icon-button" type="button" aria-label={t("Tyhjennä haku")} onClick={() => { setQuery(''); setActive(-1); input.current?.focus() }}><X size={15} /></button> : <kbd aria-hidden="true"><Command size={10} /> /</kbd>}
      </div>
      <div id="mission-search-results" role="listbox" aria-label={t("Hakutulokset")} className="search-results" hidden={!showSearch || !query.trim()}>
        {results.length ? results.map((item, index) => <div key={`${item.kind}-${item.id}`} id={`search-opt-${index}`} role="option" aria-selected={index === active} className="search-option" onPointerDown={event => event.preventDefault()} onClick={() => select(item)}><strong>{t(item.label)}</strong><small>{t(item.meta)}</small></div>) : <p>{t("Ei hakutuloksia.")}</p>}
      </div>
    </div>
  </header>
}
