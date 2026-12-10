import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Pause, Play, RotateCcw } from 'lucide-react'
import { language, t } from '../i18n.ts'
import { groundSkyAt, groundSkyScene } from '../scene/celestialSky.ts'
import { ORBIT_ALTITUDE_KM, ORBIT_SPEED_KM_PER_S, observeCircularOrbit, satelliteSunlitFraction } from '../scene/circularOrbit.ts'
import './sky-pass.css'

const PASS_DURATION_SECONDS = groundSkyScene.durationSeconds
const HORIZON = 0.79
const MAX_ELEVATION_DEG = 62
const HALF_AZIMUTH_DEG = 90
const RAD_PER_DEG = Math.PI / 180
const motionPreference = '(prefers-reduced-motion: reduce)'
const decimal = new Intl.NumberFormat(language, { maximumFractionDigits: 2 })
const integer = new Intl.NumberFormat(language, { maximumFractionDigits: 0 })
const utcDateTime = new Intl.DateTimeFormat(language, {
  dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC', hourCycle: 'h23',
})
const epoch = Date.parse(groundSkyScene.startsAt)
type Sky = ReturnType<typeof groundSkyAt>
type HorizonDirection = { azimuth: number; altitude: number }

function project(direction: HorizonDirection, width: number, height: number) {
  const bearing = (direction.azimuth - groundSkyScene.centerAzimuth + 540) % 360 - 180
  return {
    x: width * (0.5 + bearing / (2 * HALF_AZIMUTH_DEG)),
    y: height * HORIZON * (1 - direction.altitude / MAX_ELEVATION_DEG),
  }
}

function paintSky(canvas: HTMLCanvasElement, width: number, height: number, sky: Sky) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const pixelWidth = Math.max(1, Math.round(width * ratio))
  const pixelHeight = Math.max(1, Math.round(height * ratio))
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight
  const context = canvas.getContext('2d')
  if (!context || !width || !height) return

  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.clearRect(0, 0, width, height)

  const drawPoint = (body: HorizonDirection & { magnitude: number }, color: string) => {
    if (body.altitude <= 0) return
    const { x, y } = project(body, width, height)
    if (x < 0 || x > width || y < 0) return
    const brightness = Math.min(1, 0.54 * 10 ** (-0.24 * body.magnitude))
    const extinction = Math.min(1, body.altitude / 24) ** 0.8
    context.globalAlpha = brightness * extinction
    context.fillStyle = color
    context.beginPath()
    context.arc(x, y, 0.52 + brightness * 0.57, 0, 2 * Math.PI)
    context.fill()
  }

  for (const star of sky.stars) drawPoint(star, '#e1ecff')
  for (const planet of sky.planets) drawPoint(planet, planet.id === 'mars' ? '#f6bf94' : '#fff1db')
  if (sky.moon.altitude > 0) drawMoon(context, sky.moon, width, height)
  context.globalAlpha = 1
}

function drawMoon(context: CanvasRenderingContext2D, moon: Sky['moon'], width: number, height: number) {
  const { x, y } = project(moon, width, height)
  if (x < 0 || x > width || y < 0) return

  const radius = moon.angularDiameterDeg / 2
  const radiusX = radius * width / (2 * HALF_AZIMUTH_DEG * Math.cos(moon.altitude * RAD_PER_DEG))
  const radiusY = radius * height * HORIZON / MAX_ELEVATION_DEG
  const phase = moon.illuminatedFraction

  context.save()
  context.translate(x, y)
  context.scale(radiusX, radiusY)
  context.rotate(moon.brightLimbAngle * RAD_PER_DEG)

  context.globalAlpha = 0.20
  context.fillStyle = '#9bacc0'
  context.beginPath()
  context.arc(0, 0, 1, 0, 2 * Math.PI)
  context.fill()

  context.globalAlpha = 0.94 * Math.min(1, moon.altitude / 10)
  context.fillStyle = '#fff0db'
  context.beginPath()
  context.arc(0, 0, 1, Math.PI, 2 * Math.PI)
  const terminator = 2 * phase - 1
  if (terminator > 0) context.ellipse(0, 0, 1, terminator, 0, 0, Math.PI)
  else if (terminator < 0) context.ellipse(0, 0, 1, -terminator, 0, 0, -Math.PI, true)
  else context.lineTo(-1, 0)
  context.closePath()
  context.fill()
  context.restore()
}

function observation(elapsedSeconds: number) {
  return observeCircularOrbit(elapsedSeconds - PASS_DURATION_SECONDS / 2)
}

function paintSatellite(point: HTMLSpanElement | null, seconds: number, width: number, height: number, sun: HorizonDirection) {
  if (!point || !width || !height) return

  const sightline = observation(seconds)
  const { x, y } = project({ azimuth: sightline.azimuthDeg, altitude: sightline.elevationDeg }, width, height)
  const brightness = Math.min(0.98, 0.52 + 0.45 * (700 / sightline.rangeKm) ** 2)
  const extinction = Math.max(0, Math.min(1, sightline.elevationDeg / 24))

  point.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
  point.style.opacity = String(satelliteSunlitFraction(sightline, sun.azimuth, sun.altitude) * brightness * extinction)
  point.dataset.elapsedSeconds = seconds.toFixed(2)
}

function clock(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function Landscape() {
  return <svg className="sky-pass-landscape" viewBox="0 0 1240 230" preserveAspectRatio="none" aria-hidden="true">
    <path className="sky-pass-ridge-far" d="M0 49 37 43 66 44 100 52 128 53 152 58 193 60 223 62 263 68 293 71 336 71 379 74 410 79 446 81 496 84 537 85 579 88 630 89 668 84 725 81 767 76 800 78 841 67 894 65 923 56 954 54 991 45 1029 43 1072 38 1106 44 1123 42 1164 49 1196 46 1240 50V230H0Z" />
    <path className="sky-pass-ridge-near" d="M0 67 42 60 64 63 85 68 113 68 132 72 165 73 184 79 220 79 253 87 292 88 316 93 356 94 409 98 454 104 496 106 544 108 593 110 641 112 685 110 739 107 772 104 817 103 858 99 880 94 918 91 943 87 971 82 1008 79 1045 73 1078 74 1105 69 1130 70 1150 62 1186 64 1214 56 1240 57V230H0Z" />
    <path className="sky-pass-water" d="M0 136 101 127 182 124 257 118 355 115 442 113 553 112 641 113 721 110 812 115 917 118 1008 125 1118 126 1240 137V230H0Z" />
    <path className="sky-pass-shore" d="M0 105 13 96 24 106 34 85 46 111 53 102 59 111 72 105 86 119 95 117 115 127 135 124 151 133 176 135 200 146 228 146 278 158 336 164 385 170 454 180 517 184 585 189 679 190 762 181 813 174 873 168 924 157 975 153 1010 143 1048 140 1066 129 1086 131 1115 114 1131 117 1148 100 1153 111 1168 93 1180 108 1191 92 1199 104 1207 81 1220 103 1230 95 1240 105V230H0Z" />
  </svg>
}

export default function SkyPass({ satelliteName, onClose }: { satelliteName: string; onClose: () => void }) {
  const [playing, setPlaying] = useState(() => !window.matchMedia(motionPreference).matches)
  const [clockSeconds, setClockSeconds] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const point = useRef<HTMLSpanElement>(null)
  const elapsed = useRef(0)
  const lastClockSecond = useRef(0)
  const size = useRef({ width: 0, height: 0 })
  const sky = useMemo(() => groundSkyAt(clockSeconds), [clockSeconds])
  const currentSky = useRef(sky)
  const { angularSpeedDegPerSec, elevationDeg, rangeKm } = observation(clockSeconds)
  const observedAt = new Date(epoch + 1000 * clockSeconds)
  const coordinates = `${decimal.format(groundSkyScene.observer.latitude)}° N, ${decimal.format(groundSkyScene.observer.longitude)}° E`

  useEffect(() => { heading.current?.focus() }, [])

  useEffect(() => {
    const preference = window.matchMedia(motionPreference)
    const update = () => { if (preference.matches) setPlaying(false) }
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])

  useLayoutEffect(() => {
    const surface = scene.current
    const starCanvas = canvas.current
    if (!surface || !starCanvas) return

    const redraw = () => {
      const { width, height } = surface.getBoundingClientRect()
      size.current = { width, height }
      paintSky(starCanvas, width, height, currentSky.current)
      paintSatellite(point.current, elapsed.current, width, height, currentSky.current.sun)
    }

    const observer = new ResizeObserver(redraw)
    observer.observe(surface)
    window.addEventListener('resize', redraw)
    redraw()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', redraw)
    }
  }, [])

  useLayoutEffect(() => {
    currentSky.current = sky
    const { width, height } = size.current
    if (canvas.current) paintSky(canvas.current, width, height, sky)
    const sun = project(sky.sun, 100, 100)
    scene.current?.style.setProperty('--sky-sun-x', `${sun.x}%`)
    scene.current?.style.setProperty('--sky-sun-y', `${sun.y}%`)
  }, [sky])

  useEffect(() => {
    if (!playing) return
    let frame = 0
    let previous: number | undefined

    function advance(now: number) {
      frame = 0
      if (document.hidden) {
        previous = undefined
        return
      }

      if (previous !== undefined) elapsed.current = Math.min(PASS_DURATION_SECONDS, elapsed.current + (now - previous) / 1000)
      previous = now
      paintSatellite(point.current, elapsed.current, size.current.width, size.current.height, currentSky.current.sun)
      const second = Math.floor(elapsed.current)
      if (second !== lastClockSecond.current) {
        lastClockSecond.current = second
        setClockSeconds(second)
      }

      if (elapsed.current < PASS_DURATION_SECONDS) frame = requestAnimationFrame(advance)
      else setPlaying(false)
    }

    function syncVisibility() {
      cancelAnimationFrame(frame)
      frame = 0
      previous = undefined
      if (!document.hidden) frame = requestAnimationFrame(advance)
    }

    syncVisibility()
    document.addEventListener('visibilitychange', syncVisibility)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', syncVisibility)
    }
  }, [playing])

  function restart() {
    elapsed.current = 0
    lastClockSecond.current = 0
    setClockSeconds(0)
    paintSatellite(point.current, 0, size.current.width, size.current.height, currentSky.current.sun)
  }

  function toggle() {
    if (elapsed.current >= PASS_DURATION_SECONDS) restart()
    setPlaying(!playing)
  }

  return <main className="sky-pass" aria-labelledby="sky-pass-heading" data-sky-pass="" data-playing={playing}>
    <header className="sky-pass-header">
      <div>
        <p className="sky-pass-context">{t('Simuloitu havainto')} <span aria-hidden="true">·</span> {coordinates}</p>
        <h1 id="sky-pass-heading" tabIndex={-1} ref={heading}>{t('Hämäräylilento')}</h1>
        <p className="sky-pass-lede">{t('{satellite} näkyy hämärässä auringon valaisemana valkopisteenä.', { satellite: satelliteName })}</p>
      </div>
      <button className="button sky-pass-return" type="button" onClick={onClose}><ArrowLeft size={16} aria-hidden="true" />{t('Palaa 3D-atlakseen')}</button>
    </header>

    <div className="sky-pass-window">
      <div className="sky-pass-scene" role="img" aria-label={t('Maanpinnalta nähty hämärätaivas. Satelliitti näkyy liikkuvana valkopisteenä.')} ref={scene}>
        <canvas aria-hidden="true" ref={canvas} />
        <Landscape />
        <span className="sky-pass-satellite" data-sky-satellite="" data-elapsed-seconds="0.00" ref={point} aria-hidden="true" />
      </div>
      <div className="sky-pass-controls">
        <div className="button-row">
          <button type="button" className="button primary" onClick={toggle}>
            {playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
            {t(playing ? 'Pysäytä ylilento' : 'Toista ylilento')}
          </button>
          <button type="button" className="button" onClick={restart}><RotateCcw size={15} aria-hidden="true" />{t('Aloita ylilento alusta')}</button>
        </div>
        <span className="sky-pass-clock" data-sky-clock="">{clock(clockSeconds)} <span>/</span> {clock(PASS_DURATION_SECONDS)}</span>
      </div>
      <dl className="sky-pass-metrics">
        <div><dt>{t('Ratanopeus')}</dt><dd>{decimal.format(ORBIT_SPEED_KM_PER_S)} <span>km/s</span></dd></div>
        <div><dt>{t('Näennäinen nopeus')}</dt><dd>{decimal.format(angularSpeedDegPerSec)} <span>°/s</span></dd></div>
        <div><dt>{t('Korkeuskulma')}</dt><dd>{decimal.format(elevationDeg)}<span>°</span></dd></div>
        <div><dt>{t('Etäisyys havaitsijaan')}</dt><dd>{integer.format(rangeKm)} <span>km</span></dd></div>
      </dl>
    </div>
    <p className="sky-pass-note">
      <time dateTime={observedAt.toISOString()}>{utcDateTime.format(observedAt)} UTC</time>
      <span>{t('Kuvitteellinen {altitude} km:n ympyrärata. Simulaatio etenee reaaliajassa.', { altitude: ORBIT_ALTITUDE_KM })}</span>
    </p>
    <p className="sr-only" role="status">{clockSeconds === PASS_DURATION_SECONDS ? t('Ylilento päättyi.') : ''}</p>
  </main>
}
