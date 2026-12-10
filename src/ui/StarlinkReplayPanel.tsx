import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import { ArrowLeft, Pause, Play, RotateCcw } from 'lucide-react'
import { language, t } from '../i18n.ts'
import type { AtlasRenderer } from '../scene/renderer.ts'

export default function StarlinkReplayPanel({ engine }: { engine: RefObject<AtlasRenderer | null> }) {
  const [snapshot, setSnapshot] = useState(() => engine.current?.replaySnapshot())
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) setSnapshot(engine.current?.replaySnapshot())
    }, 250)
    return () => window.clearInterval(timer)
  }, [engine])
  const info = snapshot?.info
  const ended = !!info && !!snapshot && snapshot.seconds >= info.durationSeconds
  const timestamp = snapshot && new Date(snapshot.utc).toISOString()
  return <aside className="side-panel" aria-label={t('Starlink-laukaisun uusinta')}>
    <div className="panel-top"><h2 className="panel-heading">{t('Starlink-laukaisun uusinta')}</h2></div>
    <div className="panel-scroll card-content replay-details">
      {info && snapshot && timestamp ? <>
        <p className="mode-label">{info.label}</p>
        <p><time dateTime={timestamp}>{timestamp.slice(0, 10)} · {timestamp.slice(11, 19)} UTC</time></p>
        <p>{t('Ratatiedot kuvaavat saman laukaisun satelliitteja. Katselupaikka on Echo-01:n simuloidulla radalla.')}</p>
        <p><strong data-replay-visible="">{info.visibleCount}</strong> / {info.count} {t('valaistua kohdetta näkökentässä')}</p>
        <p>{t('Valopisteiden kirkkaus on arvio. Yksittäisen satelliitin asento vaikuttaa havaittuun kirkkauteen.')}</p>
        <div className="button-row">
          <button type="button" className="button primary" onClick={() => {
            if (ended) engine.current?.restartReplay()
            engine.current?.setBackgroundPlaying(!snapshot.playing)
            setSnapshot(engine.current?.replaySnapshot())
          }}>{snapshot.playing ? <Pause size={15} /> : <Play size={15} />}{t(snapshot.playing ? 'Tauota toisto' : 'Toista uusinta')}</button>
          <button type="button" className="button" onClick={() => {
            engine.current?.restartReplay()
            setSnapshot(engine.current?.replaySnapshot())
          }}><RotateCcw size={15} />{t('Aloita uusinta alusta')}</button>
        </div>
        <small>{t('Ratatietojen lähde')} · <a href="https://github.com/findstarlink/data/blob/0a10152e8c812b81262ddd3a15909a559a0f994b/sat-data.json" target="_blank" rel="noreferrer">CelesTrak / Find Starlink</a></small>
        <small><a href="https://satellitemap.space/sat/101240" target="_blank" rel="noreferrer">STARLINK-38458 · SatelliteMap.space</a></small>
      </> : <p role="status">{t(snapshot?.failed ? 'Uusinnan lataaminen epäonnistui.' : 'Ladataan ratatietoja…')}</p>}
      <a className="button" href={`?lang=${language}`}><ArrowLeft size={15} />{t('Palaa nykyhetkeen')}</a>
    </div>
  </aside>
}
