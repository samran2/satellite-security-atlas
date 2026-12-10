import { Crosshair, Orbit, RotateCcw, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { language, t } from '../i18n.ts'
import type { AtlasRenderer } from '../scene/renderer.ts'
import './orbital-sky-menu.css'

const bodyNames: Record<string, string> = {
  Sun: 'Aurinko',
  Moon: 'Kuu',
  Mercury: 'Merkurius',
  Venus: 'Venus',
  Earth: 'Maa',
  Mars: 'Mars',
  Jupiter: 'Jupiter',
  Saturn: 'Saturnus',
  Uranus: 'Uranus',
  Neptune: 'Neptunus',
}

export default function OrbitalSkyMenu({ engine }: { engine: RefObject<AtlasRenderer | null> }) {
  const [open, setOpen] = useState(false)
  const [snapshot, setSnapshot] = useState<ReturnType<AtlasRenderer['skySnapshot']>>()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const title = t('Taivaankappaleet')
  const replay = new URLSearchParams(location.search).get('event') === 'starlink'
  const replayQuery = new URLSearchParams(replay ? { lang: language } : { event: 'starlink', lang: language })

  useEffect(() => {
    if (!open) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setSnapshot(engine.current?.skySnapshot())
    }, 500)
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('pointerdown', closeOutside)
    }
  }, [engine, open])

  const close = () => {
    setOpen(false)
    trigger.current?.focus()
  }
  const aim = (id: string) => {
    const renderer = engine.current
    const latest = renderer?.skySnapshot()
    if (!renderer || !latest?.bodies.some(body => body.id === id && !body.occluded)) {
      setSnapshot(latest)
      return
    }
    renderer.lookAtBody(id, t(bodyNames[id] ?? id))
    close()
  }
  const utc = open && snapshot ? new Date(snapshot.utc).toISOString() : undefined

  return <div ref={root} className="orbital-sky-menu" onKeyDown={event => {
    if (open && event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
    }
  }}>
    <button ref={trigger} className="orbital-sky-trigger" type="button" aria-label={title} title={title}
      aria-controls={panelId} aria-expanded={open} onClick={() => {
        if (!open) setSnapshot(engine.current?.skySnapshot())
        setOpen(!open)
      }}>
      <Orbit size={17} aria-hidden="true" /><span>{title}</span>
    </button>
    <section id={panelId} className="orbital-sky-popover" hidden={!open} aria-labelledby={`${panelId}-title`}>
      <header className="orbital-sky-heading">
        <div>
          <h2 id={`${panelId}-title`}>{title}</h2>
          {utc && <time dateTime={utc}>{utc.slice(11, 19)} UTC</time>}
        </div>
        <button className="icon-button orbital-sky-close" type="button" aria-label={t('Sulje taivaankappaleet')} onClick={close}>
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <div className="orbital-sky-content">
        {snapshot ? <ul role="list">
          {snapshot.bodies.map(body => {
            const name = t(bodyNames[body.id] ?? body.id)
            const status = body.occluded ? 'Maan takana' : body.visible ? 'Näkökentässä' : 'Näkökentän ulkopuolella'
            const statusId = `${panelId}-${body.id}-status`
            return <li key={body.id}><button className="orbital-sky-body" type="button"
              aria-label={body.occluded ? name : t('Kohdista kohteeseen {body}', { body: name })}
              aria-disabled={body.occluded}
              aria-describedby={statusId}
              tabIndex={body.occluded ? -1 : undefined}
              onClick={() => { if (!body.occluded) aim(body.id) }}>
              <span className="orbital-sky-body-text">
                <span>{name}</span><small id={statusId} data-visible={body.visible && !body.occluded}>{t(status)}</small>
              </span>
              {!body.occluded && <Crosshair size={15} aria-hidden="true" />}
            </button></li>
          })}
        </ul> : <p role="status">{t('Odotetaan taivaankappaleiden sijainteja.')}</p>}
        <p>{t('Avustettu paikannus näyttää suunnan ja nimen myös paljaalle silmälle himmeille kohteille.')}</p>
      </div>
      <footer className="orbital-sky-actions">
        <a href={`${location.pathname}?${replayQuery}`}>
          {t(replay ? 'Palaa nykyhetkeen' : 'Starlink-laukaisun uusinta')}
        </a>
        <button className="button orbital-sky-restore" type="button" onClick={() => {
          engine.current?.restoreOrbitView()
          close()
        }}>
          <RotateCcw size={14} aria-hidden="true" />{t('Palauta näkymä')}
        </button>
      </footer>
    </section>
  </div>
}
