import type { Mission, ThreatScenario } from '../domain/mission.ts'
import { demoMission } from './mission.ts'

type Guidance = readonly [decision: string, recovery: string, residual: string]

// Local exercise guidance. These decisions are not attributed to external frameworks.
const plans = new Map<string, { en: Guidance; fi: Guidance }>([
  ['command-role', {
    en: ['Pause approvals for this session. Ask the shift lead to check the operator’s role against the duty roster.',
      'An authorised operator has accepted responsibility and the approval log names that operator.',
      'Does another session still have the previous shift’s permissions?'],
    fi: ['Keskeytä tämän istunnon hyväksynnät. Pyydä vuorovastaavaa vertaamaan käyttäjän roolia työvuorolistaan.',
      'Valtuutettu käyttäjä on ottanut vastuun ja hänen nimensä näkyy hyväksyntälokissa.',
      'Onko jossakin toisessa istunnossa vielä edellisen vuoron oikeudet?'],
  }],
  ['command-repeat', {
    en: ['Do not resend the command. Compare its ID in the approval log with the spacecraft’s execution log.',
      'You know how many times the command ran. A second reviewer has confirmed the resulting spacecraft state.',
      'Could a gap in the log hide a second execution?'],
    fi: ['Älä lähetä komentoa uudelleen. Vertaa komennon tunnistetta hyväksyntälokissa ja satelliitin suorituslokissa.',
      'Komennon suorituskerrat on selvitetty. Toinen tarkistaja on vahvistanut satelliitin tilan.',
      'Voiko lokista puuttua merkintä toisesta suorituskerrasta?'],
  }],
  ['telemetry-gap', {
    en: ['Treat the satellite state as unknown. Compare the contact schedule with the station log and ask for an independent reception report.',
      'The gap is accounted for and new measurements arrive in the expected sequence.',
      'Which decisions still depend on missing measurements?'],
    fi: ['Merkitse satelliitin tila tuntemattomaksi. Vertaa yhteysaikataulua aseman lokiin ja pyydä erillinen vastaanottoraportti.',
      'Katkos on selvitetty ja uudet mittaukset saapuvat oikeassa järjestyksessä.',
      'Mitkä päätökset riippuvat yhä puuttuvista mittauksista?'],
  }],
  ['state-conflict', {
    en: ['Postpone changes that depend on the disputed reading. Compare independent measurements taken at the same time.',
      'The platform owner has confirmed the satellite state and recorded why the readings differed.',
      'Do both readings rely on the same clock or sensor?'],
    fi: ['Lykkää muutoksia, jotka riippuvat epävarmasta lukemasta. Vertaa samaan aikaan tehtyjä riippumattomia mittauksia.',
      'Alustan vastuuhenkilö on vahvistanut satelliitin tilan ja kirjannut eron syyn.',
      'Käyttävätkö molemmat mittaukset samaa kelloa tai anturia?'],
  }],
  ['unapproved-boot', {
    en: ['Pause the release. Save the boot log and compare the selected software version with the approved list.',
      'The boot log shows an approved version and the team has documented a successful recovery test.',
      'Could the system still start an unapproved backup version?'],
    fi: ['Keskeytä julkaisu. Tallenna käynnistysloki ja tarkista, onko valittu ohjelmistoversio hyväksytty.',
      'Käynnistysloki osoittaa version hyväksytyksi ja ryhmä on kirjannut onnistuneen palautustestin.',
      'Voiko järjestelmä vielä käynnistää hyväksymättömän varaversion?'],
  }],
  ['payload-boundary', {
    en: ['Stop the request. Ask the payload owner to check whether the task requires the requested permissions.',
      'A test confirms that authorised tasks work and requests outside the granted permissions are blocked.',
      'Could a shared service grant the same access through a different role?'],
    fi: ['Keskeytä pyynnön käsittely. Tarkista hyötykuorman vastuuhenkilöltä, mitä oikeuksia tehtävä vaatii.',
      'Testi osoittaa, että sallittu tehtävä onnistuu ja oikeudet ylittävä pyyntö estyy.',
      'Voiko samat oikeudet saada yhteisestä palvelusta toisella roolilla?'],
  }],
  ['release-gap', {
    en: ['Pause distribution of this release. List the systems that received it and retain the last independently approved version.',
      'The installed version matches the signed release record and the recovery test has passed.',
      'Could a copy have reached a system missing from the list?'],
    fi: ['Keskeytä jakelu. Listaa version saaneet järjestelmät ja säilytä viimeisin riippumattomasti hyväksytty versio.',
      'Asennettu versio vastaa allekirjoitettua julkaisutietoa ja palautustesti on onnistunut.',
      'Onko versio voinut päätyä järjestelmään, joka puuttuu listalta?'],
  }],
  ['product-integrity', {
    en: ['Stop distributing the affected data. Use the delivery log to identify everyone who received it.',
      'The replacement matches the source record and recipients have acknowledged the correction.',
      'Could cached copies or derived products still contain the error?'],
    fi: ['Keskeytä virheelliseksi epäillyn aineiston jakelu. Selvitä toimituslokista, ketkä ovat saaneet sen.',
      'Korjattu aineisto vastaa lähdetietoa ja vastaanottajat ovat kuitanneet korjauksen.',
      'Voiko virhe olla yhä välimuistissa tai aineistosta tehdyissä tuotteissa?'],
  }],
  ['key-mismatch', {
    en: ['Pause the key change. Compare the approved version IDs on the ground and on the satellite. Keep key material out of the log.',
      'An independent check confirms the approved version on both sides and the recovery test has passed.',
      'Does a backup station still refer to the old version?'],
    fi: ['Keskeytä avaimen vaihto. Vertaa avainversioiden tunnisteita maa-asemalla ja satelliitissa. Älä kirjaa avaimia lokiin.',
      'Riippumaton tarkistus vahvistaa hyväksytyn version molemmissa päissä ja palautustesti on onnistunut.',
      'Viittaako vara-asema vielä vanhaan versioon?'],
  }],
  ['clock-conflict', {
    en: ['Mark the uncertain timestamps. Defer decisions that depend on event order until you can compare an independent clock.',
      'The team has recorded the clock offset and its uncertainty and verified the event order.',
      'Which earlier events could still be out of order?'],
    fi: ['Merkitse epävarmat aikaleimat. Siirrä tapahtumajärjestyksestä riippuvia päätöksiä ja tarkista aika riippumattomasta lähteestä.',
      'Aikaero ja sen epävarmuus on kirjattu ja tapahtumajärjestys tarkistettu.',
      'Minkä aiempien tapahtumien järjestys voi vielä olla väärä?'],
  }],
  ['station-report', {
    en: ['Do not approve the contact report yet. Compare the booking, station ID and provider report with the mission log.',
      'The contact IDs match and you have a corrected report or an independently verified explanation.',
      'Could the same reporting error affect another booking?'],
    fi: ['Älä vielä hyväksy yhteysraporttia. Vertaa varausta, aseman tunnistetta ja palveluntarjoajan raporttia lennonjohdon lokiin.',
      'Yhteyden tunnisteet täsmäävät ja saatavilla on korjattu raportti tai riippumattomasti vahvistettu selitys.',
      'Voiko sama raportointivirhe koskea toistakin varausta?'],
  }],
  ['handover-gap', {
    en: ['Pause the handover. Record who currently has command authority and ask both stations to confirm the same transfer.',
      'The previous station has released control. One station has accepted it and logged the time.',
      'Could a delayed acknowledgment cause confusion during the next contact?'],
    fi: ['Keskeytä vastuunvaihto. Kirjaa, kenellä on nyt komentovastuu. Pyydä molempia asemia vahvistamaan sama siirto.',
      'Edellinen asema on luovuttanut vastuun. Yksi asema on ottanut sen vastaan ja kirjannut ajankohdan.',
      'Voiko myöhästynyt kuittaus sekoittaa vastuut seuraavan yhteyden aikana?'],
  }],
  ['space-interference', {
    en: ['Keep essential services available and record when the disruption occurred. Check independent observations before naming a cause.',
      'A separate monitoring channel confirms normal service and the team has recorded the decision to resume.',
      'Could one provider fault affect both the main service and its backup?'],
    fi: ['Turvaa tärkeimmät palvelut ja kirjaa häiriön ajankohta. Tarkista riippumattomat havainnot ennen kuin nimeät syyn.',
      'Erillinen seurantakanava vahvistaa palvelun toimivan normaalisti ja jatkamispäätös on kirjattu.',
      'Voiko sama vika vaikuttaa sekä pääpalveluun että varapalveluun?'],
  }],
  ['debris-conjunction', {
    en: ['Send the latest alert to the flight safety lead. Request an independent check of both orbits.',
      'The flight safety lead has recorded the decision and the results of the check. This demo cannot confirm a close approach.',
      'Would updated orbit data change the decision?'],
    fi: ['Toimita uusin varoitus lentoturvallisuudesta vastaavalle. Pyydä riippumaton tarkistus kummankin kohteen radasta.',
      'Lentoturvallisuudesta vastaava on kirjannut päätöksen ja tarkistuksen tuloksen. Demo ei voi vahvistaa lähiohitusta.',
      'Voisivatko uudet ratatiedot muuttaa päätöstä?'],
  }],
])

export function matchesDemoScenario(mission: Mission, scenario: ThreatScenario): boolean {
  if (mission.id !== demoMission.id) return false
  const original = demoMission.scenarios.find(s => s.id === scenario.id)
  if (!original || original.title !== scenario.title || original.impact !== scenario.impact
    || original.precondition !== scenario.precondition || original.observation !== scenario.observation
    || original.alternative !== scenario.alternative
    || !(['controlIds', 'assetIds'] as const).every(k => original[k].length === scenario[k].length && original[k].every(id => scenario[k].includes(id)))) return false
  return true
}

export function mitigationPlan(mission: Mission, scenario: ThreatScenario, lang: 'en' | 'fi') {
  if (matchesDemoScenario(mission, scenario)) return plans.get(scenario.id)?.[lang]
}
