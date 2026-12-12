import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Printer, X } from 'lucide-react'
import { say } from '../data/stories.ts'
import type { ExerciseRun } from '../domain/schema.ts'
import { t } from '../i18n.ts'
import { reportObservations } from './exerciseReport.ts'
import './mission-brief.css'

const utc = (iso: string) => iso.replace('T', ' ').replace(/(?:\.0+)?Z$/, ' UTC')

export default function MissionBrief({ run, onClose }: { run: ExerciseRun; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  const { context, observationIds, controlIds } = run
  const observations = reportObservations(run)
  const before = observations.filter(event => event.phase !== 'Tuloksen tarkistus')
  const after = observations.filter(event => event.phase === 'Tuloksen tarkistus')
  const missing = say('No entry recorded.', 'Ei kirjausta.')
  const legacy = observationIds === undefined
  return createPortal(<dialog className="mission-brief" ref={ref} aria-labelledby="brief-title" onCancel={onClose}>
    <header>
      <button className="button primary" onClick={() => window.print()}><Printer size={16} />{say('Print or save PDF', 'Tulosta tai tallenna PDF')}</button>
      <button className="icon-button" aria-label={say('Close brief', 'Sulje kooste')} onClick={onClose}><X size={20} /></button>
    </header>
    <article>
      <div className="brief-rule">Orbit Atlas · {say('Simulated exercise', 'Simuloitu harjoitus')} · {run.exerciseId}</div>
      <h1 id="brief-title">{say('Mission brief', 'Missiokooste')}</h1>
      <p>{context ? [t(context.missionName), t(context.exerciseTitle)].join(' / ') : run.missionId} · {utc(run.completedAt)}</p>
      <section>
        {context && <p>{t(context.question)}</p>}
        <h2>{t(run.decision)}</h2>
        <p>{run.reason}</p>
      </section>
      {[before, after].map((group, i) => <div key={i}>
        <h3>{i === 0 ? say('Basis for the decision', 'Päätöksen perusteet') : say('After the decision', 'Päätöksen jälkeen')}</h3>
        {legacy && i === 0 && <p>{t('Tallennetussa muistiossa ei ole havaintovalintaa.')}</p>}
        {group.length ? group.map(item => <p key={item.id}><strong>{item.id}</strong> · {t(item.text)}</p>) : !legacy && <p>{say('No observations selected.', 'Ei valittuja havaintoja.')}</p>}
      </div>)}
      <h3>{t('Avoimet kysymykset ja jatkotoimet')}</h3>
      <p>{run.followUp || missing}</p>
      <footer>{say('Fictional data. This decision applies only to the exercise.', 'Kuvitteellista aineistoa. Päätös koskee vain harjoitusta.')} · {run.id}</footer>
    </article>
    <article>
      <div className="brief-rule">Orbit Atlas · {run.exerciseId} · {run.id}</div>
      <h2>{say('Technical appendix', 'Tekninen liite')}</h2>
      <p>{run.missionId} · {t('Siemen')} {run.seed} · {t('Aineistoversio')} {context?.datasetVersion ?? '—'} · {say('Edition', 'Julkaisu')} {context?.edition ?? '—'}</p>
      {!context && <p>{say('The original mission details were not saved with this run.', 'Alkuperäisiä missiotietoja ei tallennettu ajon yhteydessä.')}</p>}
      <h3>{legacy ? say('Recorded outcomes', 'Kirjatut tulokset') : t('Raporttiin valitut havainnot')}</h3>
      {observations.length === 0 && <p>{missing}</p>}
      {observations.map(item => <div className="brief-event" key={item.id}>
        <strong>{item.id} · {t(item.source)}</strong>
        <p>{t(item.phase)} / {t(item.quality)} · {item.assetIds.join(' / ')}</p>
        <p className="mono">{t('Tapahtuma-aika')} {utc(item.time)} · {t('Vastaanottoaika')} {utc(item.received)}</p>
        <p>{t(item.text)}</p>
        {item.uncertainty && <p><b>{t('Epävarmuus')}</b> · {t(item.uncertainty)}</p>}
      </div>)}
      <h3>{say('Related controls', 'Liittyvät suojaukset')}</h3>
      {controlIds?.length ? controlIds.map(id => <p key={id}><b>{id}</b> {context && t(context.controlTitles[id])}
        {context?.evidenceByControl && <span> · {context.evidenceByControl[id].join(', ') || say('No linked selection', 'Ei liittyvää valintaa')}</span>}
      </p>) : <p>{missing}</p>}
      <footer>{say('Control references describe the exercise scope. Verification requires separate evidence.', 'Suojausviitteet kuvaavat harjoituksen laajuuden. Todentaminen vaatii erillistä näyttöä.')}</footer>
    </article>
  </dialog>, document.body)
}
