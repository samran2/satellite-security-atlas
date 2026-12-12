import { GROUND_OBSERVER_LATITUDE_DEG, GROUND_CROSSING_OFFSET_DEG } from '../scene/circularOrbit.ts'
import type { StationId, StationPart } from '../domain/navigation.ts'
import type { Language } from '../i18n.ts'

const copy = (en: string, fi: string) => ({ en, fi })
type Text = Record<Language, string>

export const stations = {
  north: {
    code: 'GS-01', name: 'Frost Valley', terrain: copy('Northern highlands', 'Pohjoinen ylänkö'),
    latitude: GROUND_OBSERVER_LATITUDE_DEG, offset: GROUND_CROSSING_OFFSET_DEG, start: -34,
    issue: copy('Ice on the reflector', 'Jäätä heijastimella'),
    finding: copy('The station reports freezing fog. Reception weakens even as Echo-01 climbs above the local horizon.',
      'Asema ilmoittaa jäätävästä sumusta. Vastaanotto heikkenee, vaikka Echo-01 nousee paikallisen horisontin yläpuolelle.'),
    check: copy('Compare the weather log and signal trend with the planned contact and a second receiving site.',
      'Vertaa säätietoja ja signaalin kehitystä suunniteltuun yhteysikkunaan ja toisen aseman havaintoihin.'),
  },
  coast: {
    code: 'GS-02', name: 'Atlantic Cape', terrain: copy('Atlantic coast', 'Atlantin rannikko'),
    latitude: 48, offset: 2.85, start: -51,
    issue: copy('Wind interrupts tracking', 'Tuuli keskeyttää seurannan'),
    finding: copy('Gusts coincide with brief gaps in reception. The pass is still in progress.',
      'Vastaanotossa on lyhyitä katkoksia tuulenpuuskien aikana. Ylilento on vielä käynnissä.'),
    check: copy('Compare wind records with tracking status and the time of the last complete telemetry frame.',
      'Vertaa tuulitietoja seurannan tilaan ja viimeisen kokonaisen telemetriakehyksen aikaan.'),
  },
  ridge: {
    code: 'GS-03', name: 'Copper Ridge', terrain: copy('Desert plateau', 'Aavikkoylänkö'),
    latitude: 31, offset: 5.2, start: -24,
    issue: copy('Receiver overheating', 'Vastaanottimen ylikuumeneminen'),
    finding: copy('The receiver temperature rises during a hot afternoon. The station reports fewer complete frames than expected.',
      'Vastaanottimen lämpötila nousee kuumana iltapäivänä. Asema raportoi odotettua vähemmän kokonaisia kehyksiä.'),
    check: copy('Check the equipment temperature history against reception on a separate station before attributing the gap to Echo-01.',
      'Vertaa laitteen lämpöhistoriaa toisen aseman vastaanottoon ennen kuin tulkitset katkon Echo-01:n viaksi.'),
  },
} satisfies Record<StationId, { code: string; name: string; terrain: Text; latitude: number; offset: number; start: number; issue: Text; finding: Text; check: Text }>

export function stationRisks(site: StationId) {
  const local = stations[site]
  return {
    tracking: {
      part: copy('Tracking antenna', 'Seuranta-antenni'), title: local.issue,
      finding: local.finding, check: local.check,
      impact: copy('A missed contact can leave the flight team with stale spacecraft status.', 'Yhteyskatko voi jättää lennonjohdolle vanhentuneen tilannekuvan.'),
      control: 'SAT-05', scenario: 'telemetry-gap',
    },
    radome: {
      part: copy('Radome', 'Antennikupu'), title: copy('Conflicting contact records', 'Ristiriitaiset yhteystiedot'),
      finding: copy('The provider reports a successful pass at the enclosed antenna. The mission archive has no matching data for this booking.',
        'Palveluntarjoaja ilmoittaa kuvun suojassa olevan antennin yhteyden onnistuneen. Mission arkistosta puuttuvat varausta vastaavat tiedot.'),
      impact: copy('The team could treat a missing data delivery as complete.', 'Puuttuva aineistotoimitus voidaan tulkita valmiiksi.'),
      check: copy('Match station, booking, UTC interval and delivery receipt across the two records.',
        'Vertaa kummankin kirjauksen asemaa, varausta, UTC-aikaväliä ja vastaanottokuittausta.'),
      control: 'SAT-26', scenario: 'station-report',
    },
    operations: {
      part: copy('Operations building', 'Valvomo'), title: copy('Unconfirmed operator access', 'Vahvistamaton käyttöoikeus'),
      finding: copy('A console session remains active after the recorded duty shift ends. A late handover might explain the discrepancy.',
        'Työaseman istunto on avoinna kirjatun työvuoron jälkeen. Viivästynyt vuoronvaihto voi selittää eron.'),
      impact: copy('An action could be attributed to the wrong operator.', 'Toimi voidaan kirjata väärän operaattorin vastuulle.'),
      check: copy('Compare the session record with the approved duty roster and handover acknowledgement.',
        'Vertaa istuntokirjausta hyväksyttyyn työvuorolistaan ja vuoronvaihdon kuittaukseen.'),
      control: 'SAT-02', scenario: 'command-role',
    },
    power: {
      part: copy('Backup power', 'Varavoima'), title: copy('Power transfer gap', 'Katko varavoimaan siirryttäessä'),
      finding: copy('The station recorded a power transfer during a scheduled pass. Telemetry stopped before the backup path was confirmed.',
        'Asema kirjasi siirtymisen varavoimaan yhteysikkunan aikana. Telemetria katkesi ennen varayhteyden vahvistamista.'),
      impact: copy('The team can lose the remaining contact window.', 'Loppuosa yhteysikkunasta voi jäädä hyödyntämättä.'),
      check: copy('Compare power events with the last telemetry receipt and independent confirmation of the backup link.',
        'Vertaa virransyötön tapahtumia viimeiseen telemetriakuittaukseen ja varayhteyden riippumattomaan vahvistukseen.'),
      control: 'SAT-06', scenario: 'telemetry-gap',
    },
    standby: {
      part: copy('Standby antenna', 'Vara-antenni'), title: copy('Ambiguous handover', 'Epäselvä vastuunvaihto'),
      finding: copy('The alternate site has accepted a booking. The outgoing site has not yet acknowledged the handover.',
        'Vara-asema hyväksyi varauksen. Luovuttava asema ei ole vielä kuitannut vastuunvaihtoa.'),
      impact: copy('Two teams may disagree about who is responsible for the contact.', 'Asemille voi syntyä eri käsitys yhteydestä vastaavasta tahosta.'),
      check: copy('Confirm a single responsible team and compare both acknowledgements with the same pass identifier.',
        'Vahvista yksi vastuullinen ryhmä ja vertaa molempia kuittauksia saman ylilennon tunnisteeseen.'),
      control: 'SAT-03', scenario: 'handover-gap',
    },
  } satisfies Record<StationPart, { part: Text; title: Text; finding: Text; impact: Text; check: Text; control: string; scenario: string }>
}
