import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import { language } from '../i18n.ts'
import { sources } from '../scene/noaaImagery.ts'
import type { AtlasRenderer } from '../scene/renderer.ts'

const say = (en: string, fi: string) => language === 'en' ? en : fi
const places = [
  { title: say('Finland', 'Suomi'), lat: 62, lon: 25 },
  { title: say('Caribbean', 'Karibia'), lat: 15, lon: -75 },
  { title: say('Pacific', 'Tyynimeri'), lat: 18, lon: -156 },
]

export function EarthInspector({ engine, stamps }: { engine: RefObject<AtlasRenderer | null>; stamps: string[] }) {
  const [point, setPoint] = useState(() => engine.current?.inspectCentre())
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) setPoint(engine.current?.inspectCentre())
    }, 250)
    return () => clearInterval(timer)
  }, [engine])
  if (!point) return null
  const { lat, lon, elevation, slot, blended } = point
  const source = slot === 4 ? 'Blue Marble' : slot === 0 || slot === 3 ? 'NOAA-20 VIIRS' : sources[slot]
  const stamp = stamps[slot]
  return <>
    <div className="earth-sight" aria-hidden="true" />
    <section className="earth-readout" aria-label={say('Centre of view', 'Näkymän keskikohta')}>
      <div className="readout-title"><strong>{Math.abs(lat).toFixed(2)}°{lat < 0 ? 'S' : 'N'} · {Math.abs(lon).toFixed(2)}°{lon < 0 ? 'W' : 'E'}</strong>
        <span>{say('Sun', 'Aurinko')} {elevation.toFixed(1)}°</span></div>
      <div>{say('Estimated coverage', 'Arvioitu kattavuus')} · {source}{blended ? say(' (blend)', ' (yhdistelmä)') : ''}</div>
      <div>{stamp ? stamp.replace('T', ' ').slice(0, 16) + ' UTC' : say('Historical mosaic', 'Arkistomosaiikki')}</div>
      <div className="readout-actions">{places.map(p => <button type="button" key={p.title}
        onClick={() => engine.current?.centreEarth(p.lat, p.lon)}>{p.title}</button>)}</div>
    </section>
  </>
}
