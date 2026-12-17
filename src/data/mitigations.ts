import type { Mission, ThreatScenario } from '../domain/mission.ts'
import { demoMission } from './mission.ts'

type Guidance = readonly [decision: string, recovery: string, residual: string]

// Local exercise guidance. These decisions are not attributed to external frameworks.
const plans = new Map<string, { en: Guidance; fi: Guidance }>([
  ['command-role', {
    en: ['Hold affected approvals. Ask the shift lead to reconcile the duty roster with the signed-in role.',
      'Resume after an authorised replacement accepts responsibility and the approval record identifies the correct operator.',
      'Could another open session still carry the previous shift’s privileges?'],
    fi: ['Keskeytä kyseiset hyväksynnät. Pyydä vuorovastaavaa vertaamaan vuorolistaa kirjautuneen käyttäjän rooliin.',
      'Jatka, kun valtuutettu sijainen on ottanut vastuun ja hyväksyntätieto osoittaa oikean käyttäjän.',
      'Voiko toisessa istunnossa olla yhä edellisen vuoron oikeuksia?'],
  }],
  ['command-repeat', {
    en: ['Hold the disputed command. Compare its identifier in the approval log with the spacecraft execution record before any retry.',
      'Account for each execution and document the expected spacecraft state. Have a second reviewer confirm the result.',
      'Could an incomplete execution log still hide a duplicate?'],
    fi: ['Pidätä epäselvä komento. Vertaa hyväksyntälokin tunnistetta satelliitin toteumatietoon ennen uutta yritystä.',
      'Selvitä jokainen toteutuskerta ja kirjaa satelliitin odotettu tila. Pyydä toiselta arvioijalta vahvistus.',
      'Voiko puutteellinen toteumaloki yhä peittää kaksoissuorituksen?'],
  }],
  ['telemetry-gap', {
    en: ['Mark the affected state as unknown. Compare the planned contact with station logs and request an independent reception report.',
      'Reconcile the missing interval and confirm a fresh, continuous sequence before relying on that state.',
      'Which decisions still depend on measurements from the gap?'],
    fi: ['Merkitse kyseinen tila tuntemattomaksi. Vertaa suunniteltua yhteysikkunaa asemalokiin ja pyydä riippumaton vastaanottoraportti.',
      'Selvitä katkos ja varmista tuore, yhtenäinen mittaussarja ennen tilatiedon käyttöä.',
      'Mitkä päätökset riippuvat yhä katkoksen aikaisista mittauksista?'],
  }],
  ['state-conflict', {
    en: ['Defer changes that depend on the disputed state. Compare independent measurements at the same timestamp.',
      'Have the platform owner confirm a consistent state and document why the readings disagreed.',
      'Do both measurement paths depend on the same clock or sensor?'],
    fi: ['Siirrä ristiriitaisesta tilatiedosta riippuvia muutoksia. Vertaa saman ajanhetken riippumattomia mittauksia.',
      'Pyydä alustan omistajaa vahvistamaan yhtenäinen tila ja kirjaamaan ristiriidan syy.',
      'Käyttävätkö molemmat mittausketjut samaa kelloa tai anturia?'],
  }],
  ['unapproved-boot', {
    en: ['Pause the release. Preserve the boot record and compare the selected image with the approved inventory.',
      'Require a reviewed boot record that matches an approved image and a documented recovery test.',
      'Could an unreviewed fallback image still be selected?'],
    fi: ['Keskeytä julkaisu. Säilytä käynnistystieto ja vertaa valittua ohjelmistokuvaa hyväksyttyyn luetteloon.',
      'Edellytä tarkistettua käynnistystietoa, joka vastaa hyväksyttyä ohjelmistokuvaa, sekä dokumentoitua palautustestiä.',
      'Voiko tarkistamaton varakuva yhä valikoitua käyttöön?'],
  }],
  ['payload-boundary', {
    en: ['Suspend the out-of-scope request. Ask the payload owner to verify its purpose and granted permissions.',
      'Confirm in a test environment that legitimate work succeeds and the out-of-scope request remains blocked.',
      'Does a shared service grant the same capability through another role?'],
    fi: ['Pysäytä valtuuden ylittävä pyyntö. Pyydä hyötykuorman omistajaa tarkistamaan tarkoitus ja myönnetyt oikeudet.',
      'Varmista testiympäristössä, että sallittu tehtävä onnistuu ja valtuuden ylittävä pyyntö estyy.',
      'Antaako yhteinen palvelu saman oikeuden jonkin muun roolin kautta?'],
  }],
  ['release-gap', {
    en: ['Quarantine the release and record which environments received it. Retain the last independently approved build.',
      'Match the signed release record to the installed version and verify recovery in a representative test.',
      'Are any downstream copies missing from the release inventory?'],
    fi: ['Eristä julkaisu ja kirjaa sen vastaanottaneet ympäristöt. Säilytä viimeisin riippumattomasti hyväksytty versio.',
      'Vertaa allekirjoitettua julkaisutietoa asennettuun versioon ja varmista palautuminen edustavassa testissä.',
      'Puuttuuko julkaisuluettelosta edelleen jaeltuja kopioita?'],
  }],
  ['product-integrity', {
    en: ['Pause distribution of the affected product and identify recipients using the delivery ledger.',
      'Verify a replacement against the source record and collect correction acknowledgments from recipients.',
      'Could cached or derived products still carry the original error?'],
    fi: ['Keskeytä kyseisen tuotteen jakelu ja selvitä vastaanottajat toimituslokista.',
      'Vertaa korvaavaa tuotetta alkuperätietoon ja kerää vastaanottajien kuittaukset korjauksesta.',
      'Voiko alkuperäinen virhe säilyä välimuistissa tai johdetuissa tuotteissa?'],
  }],
  ['key-mismatch', {
    en: ['Suspend the disputed transition. Reconcile authorised key version identifiers across both segments without recording key material.',
      'Require independent confirmation that both sides report the approved version and that the recovery check passed.',
      'Does a backup station still reference an earlier version?'],
    fi: ['Keskeytä epäselvä siirtymä. Vertaa hyväksyttyjen avainversioiden tunnisteita molemmissa segmenteissä kirjaamatta avainmateriaalia.',
      'Varmista riippumattomasti, että molemmat osapuolet ilmoittavat hyväksytyn version ja palautustesti onnistui.',
      'Viittaako vara-asema yhä aiempaan versioon?'],
  }],
  ['clock-conflict', {
    en: ['Flag affected timestamps and defer decisions that require precise event ordering. Compare an independent time reference.',
      'Document the offset and its uncertainty. Reconcile the event timeline before releasing time-dependent work.',
      'Which earlier events still have an ambiguous order?'],
    fi: ['Merkitse epävarmat aikaleimat ja siirrä tarkasta tapahtumajärjestyksestä riippuvia päätöksiä. Käytä riippumatonta aikavertailua.',
      'Kirjaa poikkeama ja sen epävarmuus. Täsmäytä aikajana ennen ajasta riippuvien tehtävien jatkamista.',
      'Minkä aiempien tapahtumien järjestys jää epäselväksi?'],
  }],
  ['station-report', {
    en: ['Hold acceptance of the contact. Match the booking, station identity and provider report to the mission log.',
      'Obtain a corrected report or an independently confirmed explanation with matching contact identifiers.',
      'Could another booking be affected by the same reporting issue?'],
    fi: ['Keskeytä yhteystapahtuman hyväksyntä. Vertaa varausta, aseman tunnistetta ja palveluntarjoajan raporttia missiolokiin.',
      'Hanki korjattu raportti tai riippumattomasti vahvistettu selitys, jossa yhteystunnisteet täsmäävät.',
      'Voiko sama raportointivirhe koskea toista varausta?'],
  }],
  ['handover-gap', {
    en: ['Pause the handover. Record the current authority and ask both stations to acknowledge the same transfer record.',
      'Confirm one accountable station, an explicit release by the previous owner and a timestamped acceptance.',
      'Could a delayed acknowledgment leave a second contact ambiguous?'],
    fi: ['Keskeytä vastuunvaihto. Kirjaa nykyinen vastuu ja pyydä molempia asemia kuittaamaan sama siirtotieto.',
      'Varmista yksi vastuuasema, aiemman vastuullisen luovutus ja aikaleimattu vastaanottokuittaus.',
      'Voiko viivästynyt kuittaus jättää toisen yhteyden vastuun epäselväksi?'],
  }],
  ['space-interference', {
    en: ['Protect service continuity and record the affected interval. Seek independent observations before attributing the disruption.',
      'Verify normal service through a separate observation path and record the recovery decision.',
      'Could a shared provider fault affect both the primary and backup services?'],
    fi: ['Turvaa palvelun jatkuvuus ja kirjaa häiriöjakso. Hanki riippumattomia havaintoja ennen häiriön syyn nimeämistä.',
      'Varmista normaali palvelu erillisellä havaintokanavalla ja kirjaa palautuspäätös.',
      'Voiko yhteisen toimittajan vika vaikuttaa sekä pää- että varapalveluun?'],
  }],
  ['debris-conjunction', {
    en: ['Refer the alert and its latest revision to the flight safety lead. Keep the decision open while the assessment is uncertain.',
      'Record the authorised disposition and an updated independent screening result. This public globe cannot validate a conjunction.',
      'Has a newer alert changed the uncertainty or the assumptions behind the decision?'],
    fi: ['Toimita varoitus ja sen uusin versio lentoturvallisuudesta vastaavalle. Pidä päätös avoimena arvion ollessa epävarma.',
      'Kirjaa valtuutettu päätös ja riippumattoman uusintaseulonnan tulos. Julkisella kartalla ei voi vahvistaa lähiohitusta.',
      'Onko uudempi varoitus muuttanut epävarmuutta tai päätöksen lähtöoletuksia?'],
  }],
])

export function mitigationPlan(mission: Mission, scenario: ThreatScenario, lang: 'en' | 'fi') {
  if (mission.id !== demoMission.id) return
  const original = demoMission.scenarios.find(s => s.id === scenario.id)
  if (!original || original.title !== scenario.title || original.impact !== scenario.impact
    || original.precondition !== scenario.precondition || original.observation !== scenario.observation
    || original.alternative !== scenario.alternative
    || !(['controlIds', 'assetIds'] as const).every(k => original[k].length === scenario[k].length && original[k].every(id => scenario[k].includes(id)))) return
  return plans.get(scenario.id)?.[lang]
}
