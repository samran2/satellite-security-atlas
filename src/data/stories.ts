import type { Exercise, Mission } from '../domain/mission.ts'
import { demoMission } from './mission.ts'
import { language } from '../i18n.ts'

export const edition = '2026.12'
export const say = (en: string, fi: string) => language === 'en' ? en : fi

export interface MissionStory {
  title: string
  hook: string
  premise: string
  stakes: string
  shots: string[]
  readings: [string, string]
  contrast: string
  debrief: string
  criteria: Record<string, string>
  // Event IDs point to relevant observations, never a pass/fail judgement.
  evidence: Record<string, string[]>
}

// A shot is an existing atlas asset. The primary station is Frost Valley in
// these fictional replays. Reading captions accompany events 2 and 3.
export const stories: Record<string, MissionStory> = {
  H2: {
    title: say('The Last Command', 'Viimeinen komento'),
    hook: say('Would you send the next command?', 'Lähettäisitkö seuraavan komennon?'),
    premise: say('Frost Valley has changed its key. Before the next radar pass, find out which key Echo-01 is using.',
      'Frost Valley on vaihtanut avaimensa. Selvitä ennen seuraavaa tutkakuvausta, mitä avainta Echo-01 käyttää.'),
    stakes: say('The flight team needs to know whether the spacecraft can accept its next instruction. Follow the command link from the ground to the receiver.',
      'Lennonjohdon täytyy tietää, voiko satelliitti ottaa vastaan seuraavan komennon. Seuraa komentolinkkiä maa-asemalta vastaanottimeen.'),
    shots: ['ground', 'ground', 'antenna', 'receiver', 'receiver', 'ground'],
    readings: ['DEMO-B', 'DEMO-A'],
    contrast: say('The two key IDs differ. When was each state recorded, and which contact does it describe?',
      'Avaintunnisteet eroavat. Milloin tilat kirjattiin ja mitä yhteysikkunaa ne koskevat?'),
    debrief: say('The team held the affected commands. The receiver test and the next contact establish recovery in this simulation. The mismatch alone leaves the cause open.',
      'Lennonjohto keskeytti kyseisen komentovirran. Vastaanottimen testi ja seuraava yhteys osoittavat palautumisen simulaatiossa. Ristiriidan syy jää avoimeksi.'),
    evidence: { 'SAT-20': ['H2-2', 'H2-3'], 'SAT-21': ['H2-5', 'H2-6'], 'SAT-04': [], 'SAT-19': [] },
    criteria: {
      'SAT-20': say('Compare the two key IDs after the transition.', 'Vertaa avaintunnisteita siirtymän jälkeen.'),
      'SAT-21': say('Check the new ID, the retired ID and link continuity.', 'Tarkista uusi ja poistettu tunniste sekä yhteyden jatkuvuus.'),
      'SAT-04': say('Command freshness needs its own test.', 'Komennon tuoreus vaatii oman testinsä.'),
      'SAT-19': say('Key purpose is a separate access decision.', 'Avaimen käyttötarkoitus arvioidaan erikseen.'),
    },
  },
  H1: {
    title: say('The Missing Signal', 'Kadonnut signaali'),
    hook: say('Why did Echo-01 go silent?', 'Miksi Echo-01 vaikeni?'),
    premise: say('Two gaps appear in the telemetry record. Check the contact plan before opening an incident.',
      'Telemetriassa on kaksi katkosta. Tarkista yhteyssuunnitelma ennen tapauksen avaamista.'),
    stakes: say('A missing report could leave the flight team working from an old spacecraft state.',
      'Puuttuva tilatieto voi jättää lennonjohdon vanhentuneen tilannekuvan varaan.'),
    shots: ['mcc', 'antenna', 'ground', 'ground', 'backup'],
    readings: [say('Planned gap', 'Suunniteltu katve'), say('Booked contact', 'Varattu yhteys')],
    contrast: say('Which interval should have delivered telemetry? Check whether reception could still be delayed.',
      'Kummalta aikaväliltä odotettiin telemetriaa? Tarkista myös mahdollinen vastaanottoviive.'),
    debrief: say('Only the booked contact needed investigation. The backup handover accounts for the two pending commands. The cause of the gap remains open.',
      'Varatun yhteyden katkos vaati selvityksen. Vara-aseman vastuunvaihdossa täsmäytettiin kaksi avointa komentoa. Katkoksen syy jää avoimeksi.'),
    evidence: { 'SAT-05': ['H1-2', 'H1-3'], 'SAT-06': ['H1-5'], 'SAT-26': ['H1-3'], 'SAT-27': ['H1-5'] },
    criteria: {
      'SAT-26': say('Check the station report against the reservation.', 'Täsmäytä asemaraportti varaukseen.'),
      'SAT-27': say('Reconcile pending commands at handover.', 'Täsmäytä avoimet komennot vastuunvaihdossa.'),
      'SAT-05': say('Compare reception with the booking.', 'Vertaa vastaanottoa varaukseen.'),
      'SAT-06': say('Confirm responsibility before switching stations.', 'Vahvista vastuu ennen aseman vaihtoa.'),
    },
  },
  H3: {
    title: say('A Matter of Seconds', 'Sekunneista kiinni'),
    hook: say('Can the mission trust its clock?', 'Voiko mission kelloon luottaa?'),
    premise: say('A radar observation is queued. Two time sources disagree about when it should start.',
      'Tutkahavainto odottaa jonossa. Kaksi aikalähdettä antaa eri tiedon sen aloitushetkestä.'),
    stakes: say('Pointing and acquisition share a clock. A timing error can affect where the radar looks.',
      'Suuntaus ja kuvaus käyttävät samaa kelloa. Aikavirhe voi vaikuttaa siihen, mihin tutka katsoo.'),
    shots: ['optics', 'clock', 'flight', 'clock', 'optics'],
    readings: [say('3.8 s apart', 'Ero 3,8 s'), say('0.3 s uncertainty', 'Epävarmuus 0,3 s')],
    contrast: say('The exercise limit is 2.0 s. Are the observations comparable at the same instant?',
      'Harjoituksen aikaraja on 2,0 s. Ovatko havainnot samalta ajanhetkeltä?'),
    debrief: say('The team checked the queue after the time sources agreed again. A restored clock still leaves an old task to review.',
      'Ryhmä tarkisti jonon aikalähteiden täsmättyä. Kellon palautumisen jälkeen myös vanhentunut tehtävä oli arvioitava.'),
    evidence: { 'SAT-22': ['H3-2', 'H3-3'], 'SAT-23': ['H3-2', 'H3-3'], 'SAT-24': ['H3-5'], 'SAT-08': [] },
    criteria: {
      'SAT-08': say('Check flight mode against command history separately.', 'Vertaa lentotilaa erikseen komentohistoriaan.'),
      'SAT-22': say('Identify the time sources.', 'Tunnista aikalähteet.'),
      'SAT-23': say('Review the offset and its uncertainty.', 'Arvioi poikkeama ja sen epävarmuus.'),
      'SAT-24': say('Reassess the queued task.', 'Arvioi jonossa oleva tehtävä uudelleen.'),
    },
  },
  H4: {
    title: say('The Untrusted Image', 'Kuva vailla varmistusta'),
    hook: say('Can anyone trust this image?', 'Voiko tähän kuvaan luottaa?'),
    premise: say('A radar product fails its integrity check. Two customers already have a copy.',
      'Tutkakuvan eheystarkistus epäonnistuu. Kahdella asiakkaalla on jo kopio.'),
    stakes: say('Decisions made from the earlier image may need review. Trace its journey from the recorder to the recipients.',
      'Aiemman kuvan perusteella tehdyt päätökset voivat vaatia tarkistusta. Seuraa kuvan matkaa muistista vastaanottajille.'),
    shots: ['optics', 'payload', 'customer', 'processor', 'customer'],
    readings: [say('Mismatch', 'Ristiriita'), say('2 recipients', '2 vastaanottajaa')],
    contrast: say('Which version did each recipient receive? Check that the comparison used the matching processing version.',
      'Minkä version kumpikin vastaanottaja sai? Tarkista vertailussa käytetty prosessointiversio.'),
    debrief: say('The team withdrew the earlier version and checked the replacement. Both recipients can now identify which copy to use.',
      'Ryhmä perui aiemman version ja tarkasti korvaavan tuotteen. Kumpikin vastaanottaja voi tunnistaa käytettävän version.'),
    evidence: { 'SAT-16': ['H4-3'], 'SAT-17': ['H4-2', 'H4-5'], 'SAT-18': ['H4-3', 'H4-5'] },
    criteria: {
      'SAT-16': say('Trace the processing version.', 'Jäljitä prosessointiversio.'),
      'SAT-17': say('Check the reference value.', 'Tarkista vertailuarvo.'),
      'SAT-18': say('Identify the withdrawn copy and its replacement.', 'Yksilöi peruttu ja korvaava versio.'),
    },
  },
}

export function selectedEvidence(story: MissionStory, ids: string[]) {
  return Object.fromEntries(Object.entries(story.evidence).map(([id, items]) => [id, items.filter(item => ids.includes(item))]))
}

export function storyFor(mission: Mission, exercise?: Exercise) {
  if (!exercise || mission.id !== demoMission.id) return
  const story = stories[exercise.id]
  const original = demoMission.exercises.find(item => item.id === exercise.id)
  if (!original || !story || exercise.title !== original.title || exercise.setup !== original.setup
    || exercise.requiredEvidence !== original.requiredEvidence || exercise.decision !== original.decision
    || exercise.controls.join() !== original.controls.join()
    || !story.shots.every(id => mission.assets.some(asset => asset.id === id))
    || !original.controls.every(id => mission.controls.some(control => control.id === id &&
      control.acceptance === demoMission.controls.find(builtin => builtin.id === id)?.acceptance))) return
  return story
}
