import { ArrowUpRight, BookOpen } from 'lucide-react'
import { say } from '../data/stories.ts'
import { notesReviewed } from '../data/fieldNotes.ts'
import type { fieldNote } from '../data/fieldNotes.ts'

export function FieldNote({ note }: { note: NonNullable<ReturnType<typeof fieldNote>> }) {
  const title = {
    case: say('Mission record', 'Tapaus maailmalta'),
    guidance: say('Published guidance', 'Julkaistu ohje'),
    operations: say('Operational practice', 'Toimintakäytäntö'),
  }[note.kind]
  return <section className="field-note">
    <div className="field-attribution">
      <h3><BookOpen size={15} aria-hidden="true"/>{title}</h3>
      <a target="_blank" rel="noopener noreferrer" href={note.url}>{note.source}<ArrowUpRight size={14} aria-hidden="true"/></a>
    </div>
    <p>{note.observation}</p>
    <h3>{say('Exercise question', 'Harjoituskysymys')}</h3>
    <p>{note.question}</p>
    <small>{say('Source checked', 'Lähde tarkistettu')} <time dateTime={notesReviewed}>{notesReviewed}</time></small>
  </section>
}
