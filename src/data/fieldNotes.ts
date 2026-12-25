import type { Mission, ThreatScenario } from '../domain/mission.ts'
import type { Language } from '../i18n.ts'
import { matchesDemoScenario } from './mitigations.ts'

// Only the observation is attributed to the publication. Each question is an Atlas exercise.
type Note = {
  source: string
  url: string
  kind: 'case' | 'guidance' | 'operations'
  en: [observation: string, question: string]
  fi: [observation: string, question: string]
}

export const notesReviewed = '2026-12-25'

const notes = new Map<string, Note>([
  ['command-role', {
    source: 'NIST IR 8401 · PR.AC-4',
    url: 'https://csrc.nist.gov/pubs/ir/8401/final',
    kind: 'guidance',
    en: ['NIST’s satellite ground profile pairs minimum access rights with separation of duties. A person’s permission to issue a command is only one part of the approval process.',
      'Can the shift roster and approval log show both who could issue the command and who independently approved it?'],
    fi: ['NISTin maa-asemia koskeva ohje käsittelee sekä oikeuksien rajaamista työtehtävään että tehtävien eriyttämistä.',
      'Näkyykö työvuorolistasta ja lokista, kenellä oli oikeus antaa komento ja kuka hyväksyi sen erikseen?'],
  }],
  ['command-repeat', {
    source: 'CCSDS 355.0-B-2 · § 2.3.2.3',
    url: 'https://ccsds.org/Pubs/355x0b2.pdf#page=22',
    kind: 'guidance',
    en: ['The CCSDS space link standard uses frame sequence numbers to detect replays when authentication is in use. The count of frames alone cannot establish how many times a command ran.',
      'For one command ID, how many approvals, received frames and actual executions can you document?'],
    fi: ['CCSDS-standardissa siirtokehysten järjestysnumerot auttavat tunnistamaan jo vastaanotetun kehyksen. Pelkästä kehysten määrästä ei selviä, montako kertaa komento suoritettiin.',
      'Montako hyväksyntää, vastaanotettua kehystä ja suoritusta löydät samalla komentotunnisteella?'],
  }],
  ['telemetry-gap', {
    source: 'NASA · Voyager 2 · 2023',
    url: 'https://www.nasa.gov/missions/voyager-program/voyager-2/nasa-mission-update-voyager-2-communications-pause/',
    kind: 'case',
    en: ['On 1 August 2023 NASA reported detecting Voyager 2’s carrier, too weak to decode. Science and telemetry data returned on 4 August.',
      'Do the station records distinguish first signal detection from the first valid telemetry frame?'],
    fi: ['NASA kertoi 1.8.2023 havainneensa Voyager 2:n kantoaallon. Signaali oli liian heikko datan lukemiseen. Mittaus- ja tiededata palasivat 4.8.',
      'Erottaako aseman loki ensimmäisen signaalihavainnon ensimmäisestä kelvollisesta telemetriakehyksestä?'],
  }],
  ['state-conflict', {
    source: 'NASA JPL · Voyager 1 · 2022',
    url: 'https://www.jpl.nasa.gov/news/engineers-solve-data-glitch-on-nasas-voyager-1/',
    kind: 'case',
    en: ['Voyager 1’s attitude control kept working while its status reports were unreadable. A faulty onboard computer was corrupting the telemetry on its way out.',
      'Which independent measurement confirms the spacecraft’s attitude without relying on the same reporting path?'],
    fi: ['Voyager 1:n asennonsäätö toimi, vaikka sen tilatiedot olivat lukukelvottomia. Viallinen tietokone vääristi lähtevää telemetriaa.',
      'Mikä riippumaton mittaus vahvistaa satelliitin asennon käyttämättä samaa tiedonsiirtoreittiä?'],
  }],
  ['unapproved-boot', {
    source: 'NIST SP 800-193 · § 3',
    url: 'https://csrc.nist.gov/pubs/sp/800/193/final',
    kind: 'guidance',
    en: ['NIST breaks firmware resilience into three tasks. Protect against unauthorised change, detect a change that gets through and recover a trusted version.',
      'Which boot record identifies the version that actually started, and where is the last successful recovery test?'],
    fi: ['NIST jakaa laiteohjelmiston suojauksen kolmeen tehtävään. Estä luvaton muutos, havaitse läpi päässyt muutos ja palauta luotettu versio.',
      'Mistä lokista näet käynnistyneen version ja mistä löydät viimeksi onnistuneen palautustestin?'],
  }],
  ['payload-boundary', {
    source: 'NIST IR 8441 · 2023',
    url: 'https://csrc.nist.gov/pubs/ir/8441/final',
    kind: 'guidance',
    en: ['In the hybrid networks described by NIST, different organisations can own and operate the satellite, its payload and the terminals.',
      'For this mission, who approves a payload request that also uses a spacecraft service? Check the interface agreement.'],
    fi: ['NISTin kuvaamissa hybridiverkoissa satelliitti, hyötykuorma ja päätelaitteet voivat kuulua eri organisaatioille ja olla eri tahojen hallinnassa.',
      'Kuka hyväksyy tässä missiossa hyötykuorman pyynnön, joka käyttää myös satelliitin palvelua? Tarkista rajapintasopimus.'],
  }],
  ['release-gap', {
    source: 'NIST SP 800-218 · PS.3.2',
    url: 'https://csrc.nist.gov/pubs/sp/800/218/final',
    kind: 'guidance',
    en: ['NIST’s software development framework calls for keeping and protecting origin records for every component in each release. A software bill of materials is one example.',
      'Can you trace the installed build to its approved component list and the release record that went with it?'],
    fi: ['NISTin ohjelmistokehitysohje suosittelee säilyttämään ja suojaamaan kunkin julkaisun kaikkien osien alkuperätiedot. Yksi esimerkki on ohjelmiston osaluettelo.',
      'Pystytkö jäljittämään asennetusta versiosta hyväksytyn osaluettelon ja siihen liittyvän julkaisumerkinnän?'],
  }],
  ['product-integrity', {
    source: 'USGS · Landsat 8 · 2023',
    url: 'https://www.usgs.gov/landsat-missions/news/recently-processed-landsat-8-products-removed-usgs-inventory',
    kind: 'case',
    en: ['USGS withdrew both Level-1 and Level-2 products from Landsat 8 path 96 acquired on 17–18 October 2023 for quality review.',
      'Starting from one scene ID, can you list every derived product, its version and the recipients of each copy?'],
    fi: ['USGS poisti laaduntarkistusta varten jakelusta sekä tason 1 että tason 2 tuotteita. Ne perustuivat Landsat 8:n kuvauslinjan 96 havaintoihin 17.–18.10.2023.',
      'Pystytkö listaamaan yhden kuvatunnisteen perusteella kaikki siitä johdetut tuotteet, versiot ja vastaanottajat?'],
  }],
  ['key-mismatch', {
    source: 'NIST SP 800-57 Pt. 1 Rev. 5 · § 7',
    url: 'https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final',
    kind: 'guidance',
    en: ['NIST describes six key states. A key can be present in a system before activation, or remain on record after deactivation.',
      'Do the version IDs, lifecycle states and activation times match on both sides? Record only metadata.'],
    fi: ['NIST kuvaa avaimelle kuusi tilaa. Avain voi olla järjestelmässä jo ennen aktivointia tai näkyä tiedoissa käytöstä poistamisen jälkeen.',
      'Täsmäävätkö versiotunnisteet, tilat ja aktivointiajat molemmissa päissä? Kirjaa vain metatiedot.'],
  }],
  ['clock-conflict', {
    source: 'EUSPA · Galileo · 2019',
    url: 'https://www.euspa.europa.eu/newsroom-events/news-archive/galileo-initial-service-recovery-actions-underway',
    kind: 'case',
    en: ['In July 2019 a Galileo ground infrastructure incident interrupted navigation and timing. Search and rescue continued to operate.',
      'Which event times depend on the affected source, and what independent clock can establish their order?'],
    fi: ['Heinäkuussa 2019 Galileon maajärjestelmän häiriö katkaisi navigointi- ja aikapalvelun. Etsintä- ja pelastuspalvelu jatkoi toimintaansa.',
      'Mitkä aikaleimat riippuvat häiriintyneestä lähteestä ja millä riippumattomalla kellolla tapahtumajärjestyksen voi varmistaa?'],
  }],
  ['station-report', {
    source: 'ESA · Network Operations Centre',
    url: 'https://www.esa.int/articles/about-us/directorates/operations/esa-ground-stations/network-operations-centre',
    kind: 'operations',
    en: ['ESA describes its operators checking the configuration of ESA and partner stations before each scheduled pass.',
      'Does the station configuration log match the antenna, time window and pass ID on the booking?'],
    fi: ['ESA kertoo, että sen operaattorit tarkistavat omien ja kumppaniasemien asetukset ennen jokaista sovittua ylilentoa.',
      'Vastaavatko aseman asetuslokin antenni, yhteysaika ja ylilennon tunniste varausta?'],
  }],
  ['handover-gap', {
    source: 'ESA · Estrack',
    url: 'https://www.esa.int/articles/about-us/directorates/operations/esa-ground-stations/estrack-esa-s-global-ground-station-network',
    kind: 'operations',
    en: ['ESA operates its distributed Estrack stations centrally from the Network Operations Centre at ESOC. Several antennas can depend on the same operations centre.',
      'Can both station logs and the mission log identify exactly one command owner at the handover time?'],
    fi: ['ESA ohjaa eri puolilla maailmaa sijaitsevia Estrack-asemia keskitetysti ESOCin verkkokeskuksesta. Usea antenni voi siis olla saman keskuksen varassa.',
      'Osoittavatko kummankin aseman lokit ja lennonjohdon loki saman ainoan komentovastuullisen vaihdon hetkellä?'],
  }],
  ['space-interference', {
    source: 'Viasat · KA-SAT · 2022',
    url: 'https://www.viasat.com/perspectives/corporate/2022/ka-sat-network-cyber-attack-overview/',
    kind: 'case',
    en: ['Viasat reported that tens of thousands of modems went offline during the KA-SAT network cyberattack on 24 February 2022. It found no evidence that the satellite itself was compromised.',
      'Which independent observations distinguish radio interference from a terminal outage or a provider incident?'],
    fi: ['Viasatin mukaan kymmenettuhannet modeemit menettivät yhteyden KA-SAT-verkon kyberhyökkäyksessä 24.2.2022. Yhtiö ei löytänyt näyttöä itse satelliittiin murtautumisesta.',
      'Millä riippumattomilla havainnoilla erotat radiohäiriön päätelaiteviasta tai palveluntarjoajan häiriöstä?'],
  }],
  ['debris-conjunction', {
    source: 'NASA CARA · Step 2',
    url: 'https://www.nasa.gov/cara/step-2-close-approach-risk-assessment/',
    kind: 'operations',
    en: ['NASA CARA flags collision probability above 1 in 10 million for attention and above 1 in 10,000 for mitigation. These thresholds apply to CARA. This exercise cannot compute collision probability.',
      'Do both orbit estimates include uncertainty and a reference time? A miss distance alone cannot establish collision risk.'],
    fi: ['NASA CARA seuraa tilanteita, joissa törmäystodennäköisyys ylittää 1 / 10 000 000. Yli 1 / 10 000 edellyttää toimia CARAn käytännössä. Harjoitus ei laske törmäystodennäköisyyttä.',
      'Sisältävätkö molemmat rata-arviot epävarmuuden ja viiteajan? Pelkkä ohitusetäisyys ei riitä.'],
  }],
])

export function fieldNote(mission: Mission, scenario: ThreatScenario, lang: Language) {
  if (!matchesDemoScenario(mission, scenario)) return
  const note = notes.get(scenario.id)
  if (!note) return
  const { kind, source, url } = note
  const [observation, question] = note[lang]
  return { kind, source, url, observation, question }
}
