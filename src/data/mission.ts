import raw from './v0.2.json' with { type: 'json' }
import { assets, interfaces, orbitalRiskScenarios, scenarios } from './profile.ts'
import { referenceKeys } from '../domain/mission.ts'
import type { Control, ExternalReference, Mapping, Mission, ThreatScenario } from '../domain/mission.ts'

export function isBuiltInOrbitalRisk(mission: Mission, scenario: ThreatScenario): boolean {
  if (mission.id !== demoMission.id) return false
  const original = orbitalRiskScenarios.find(item => item.id === scenario.id)
  if (!original) return false
  const fields = ['title', 'precondition', 'impact', 'observation', 'alternative'] as const
  const links = ['assetIds', 'controlIds'] as const
  return fields.every(field => scenario[field] === original[field])
    && links.every(field => original[field].length === scenario[field].length
      && original[field].every(id => scenario[field].includes(id)))
}

const checked = '2026-12-09'
const sparta = 'SPARTA'
const mitre = 'MITRE ATT&CK'
const metadata: Record<string, Partial<ExternalReference>> = {
  SPARTA: { kind: 'Lähdekehys', framework: sparta, checked, terms: 'The Aerospace Corporationin sivuston käyttöehdot.' },
  'SPACE-SHIELD': { kind: 'Lähdekehys', framework: 'ESA SPACE-SHIELD', checked, terms: 'ESA:n sivuston käyttöehdot.' },
  'NIST IR 8401': { title: 'Satellite Ground Segment', kind: 'Ohje', version: 'IR 8401', checked },
  'EX-0001': {
    title: 'Replay', kind: 'Tekniikka', framework: sparta, tactics: ['Execution'], checked,
    verificationUrl: 'https://sparta.aerospace.org/resources/OTR-2024-00993_SPARTA_DefCon2024.pdf#page=17',
  },
  'DE-0002': { title: 'Disrupt or Deceive Downlink', kind: 'Tekniikka', framework: sparta, tactics: ['Defense Evasion'], checked },
  CM0034: {
    title: 'Monitor Critical Telemetry Points', kind: 'Vastatoimi', framework: sparta, checked,
    verificationUrl: 'https://sparta.aerospace.org/countermeasures/iso/A_8_20',
  },
  CM0044: { title: 'Cyber-safe Mode', kind: 'Vastatoimi', framework: sparta, checked },
  'IA-0006': { title: 'Compromise Hosted Payload', kind: 'Tekniikka', framework: sparta, tactics: ['Initial Access'], checked },
  'IA-0001': { title: 'Compromise Supply Chain', kind: 'Tekniikka', framework: sparta, tactics: ['Initial Access'], checked },
  T1078: {
    title: 'Valid Accounts', kind: 'Tekniikka', framework: mitre, version: '3.0', checked,
    tactics: ['Initial Access', 'Persistence', 'Privilege Escalation', 'Stealth'],
  },
  'T1195.002': { title: 'Compromise Software Supply Chain', kind: 'Tekniikka', framework: mitre, version: '1.1', checked, tactics: ['Initial Access'] },
  'T1565.001': { title: 'Stored Data Manipulation', kind: 'Tekniikka', framework: mitre, version: '1.1', checked, tactics: ['Impact'] },
  'SP 800-57 Pt. 1 Rev. 5': { title: 'Recommendation for Key Management', kind: 'Ohje', version: 'Rev. 5', checked: '2026-12-12', verificationUrl: 'https://nvlpubs.nist.gov/nistpubs/specialpublications/nist.sp.800-57pt1r5.pdf#page=120' },
  'IR 8323 Rev. 1': { title: 'Foundational PNT Profile', kind: 'Ohje', version: 'Rev. 1', checked, verificationUrl: 'https://doi.org/10.6028/NIST.IR.8323r1' },
}

const reviewed: Record<string, Record<string, string>> = {
  'command-role': { T1078: 'Sovitus koskee lennonjohdon tietojärjestelmän käyttötiliä ja sen valtuuksia.' },
  'command-repeat': { 'EX-0001': 'Sovitus koskee toistuneen komennon hyväksyntähavaintoa ja sen vaikutusta lentotilaan.' },
  'telemetry-gap': { 'DE-0002': 'Kattaa saatavuushavainnon. Harjoitus erottaa suunnitellun katveen ja avoimen poikkeaman.' },
  'release-gap': {
    'IA-0001': 'Sovitus koskee lento-ohjelmiston toimitusketjun luottamusta ennen satelliitin asennusvalintaa.',
    'T1195.002': 'Sovitus koskee hyväksytyn ohjelmistojulkaisun alkuperäketjua maasegmentissä.',
  },
  'product-integrity': { 'T1565.001': 'Sovitus rajautuu maassa tallennetun, jakelua odottavan datatuotteen eheyteen.' },
}

const interferenceArea = 'Avaruuslinkin häiriönsieto'
const debrisArea = 'Ratalentoturvallisuus'
const interferenceGuide = 'ITU SIRRS'
const debrisGuide = 'NASA CARA'
const unassessed = { status: 'Arvioimatta', evidence: null, date: null } as const

const orbitalRiskControls: Control[] = [
  {
    ...unassessed, id: 'SAT-28', title: 'Varmennettu varayhteys', segment: interferenceArea, function: 'Ehkäise',
    referenceRaw: interferenceGuide,
    design: 'Varaa riippumaton varayhteys ja nimeä sen valtuutettu komentovastuullinen. Harjoittele yhteyden menetys hyväksytyllä testiaineistolla.',
    observations: 'Yhteysvaraus, varmennettu telemetria, valtuutuksen aikaleima ja luovutuskuittaus.',
    acceptance: 'Ensisijaisen yhteyden testikatkossa varayhteydeltä saadaan eheä tilatieto. Lokista käy ilmi, kenellä oli yksin komentovastuu siirtymän kussakin vaiheessa.',
    role: 'Yhteyksistä vastaava',
  },
  {
    ...unassessed, id: 'SAT-29', title: 'Häiriön riippumaton varmistus', segment: interferenceArea, function: 'Havaitse',
    referenceRaw: interferenceGuide,
    design: 'Vertaa saman UTC-ajanjakson linkkihavaintoja riippumattoman aseman tai valvontapalvelun aineistoon. Tarkista katve, avaruussää, laitetila ja huoltotiedot.',
    observations: 'Aikaleimat, kummankin lähteen raakahavaintojen viitteet, laitetila ja kirjatut vaihtoehtoiset selitykset.',
    acceptance: 'Arvioija voi yhdistää havainnot samaan yhteysikkunaan, toistaa lähdevertailun ja jäljittää kirjauksen siitä, mikä jäi epävarmaksi.',
    role: 'Häiriöiden arvioija',
  },
  {
    ...unassessed, id: 'SAT-30', title: 'Turvatila ja hallittu palvelun palautus', segment: interferenceArea, function: 'Rajoita ja palauta',
    referenceRaw: interferenceGuide,
    design: 'Käytä hyväksyttyä turvatilaa, kun tilatieto jää epävarmaksi. Säilytä sähkö- ja lämpömarginaali, keskeytä tarvittaessa kuvantaminen ja säilytä häiriön näyttö jatkoarviointiin.',
    observations: 'Turvatilan päätösloki, varmistettu telemetria, talletettu näyttö ja lennonjohdon paluuhyväksyntä.',
    acceptance: 'Testissä alusta pysyy mission rajoissa. Palvelun palautus kirjataan vasta varmennetun tilatiedon ja lennonjohdon hyväksynnän jälkeen.',
    role: 'Lennonjohdon päällikkö',
  },
  {
    ...unassessed, id: 'SAT-31', title: 'Ajantasainen rataseulonta', segment: debrisArea, function: 'Ehkäise',
    referenceRaw: debrisGuide,
    design: 'Pidä Echo-01:n ennustettu rata ja sen epävarmuus ajantasaisina seurantapalvelussa. Seulo myös hyväksyttäviksi esitetyt ratamuutokset ennen päätöstä.',
    observations: 'Rataversio, laskenta-aika UTC-ajassa, epävarmuustiedot ja seulonnan kuittaus.',
    acceptance: 'Seulontaraportti viittaa käytettyyn uusimpaan rataversioon ja sen epävarmuustietoihin. Päätöstä odottava ehdotus seulotaan omalla versiollaan.',
    role: 'Ratadynamiikan asiantuntija',
  },
  {
    ...unassessed, id: 'SAT-32', title: 'Lähiohituksen epävarmuusarvio', segment: debrisArea, function: 'Havaitse',
    referenceRaw: debrisGuide,
    design: 'Varmista ilmoituksen kohdetunniste ja lähde. Vertaa lähimmän hetken ja ohitusetäisyyden ennustetta sekä epävarmuutta uuteen päivitykseen.',
    observations: 'Peräkkäiset lähiohitusilmoitukset, ennusteiden ajankohdat, lähteet ja arvioinnin avoimet kohdat.',
    acceptance: 'Arvio erottaa lähiohitusvaroituksen törmäystodennäköisyyden arviosta. Jos lähtötiedot eivät riitä todennäköisyydelle, kirjataan arvioimisen este ja seuraava päivitysaika.',
    role: 'Ratadynamiikan asiantuntija',
  },
  {
    ...unassessed, id: 'SAT-33', title: 'Lentoturvallisuuspäätös ja seuranta', segment: debrisArea, function: 'Rajoita ja palauta',
    referenceRaw: debrisGuide,
    design: 'Lennonjohto valitsee seurannan tai hyväksytyn riskin pienennystoimen viimeisimmän arvion ja aluksen suorituskyvyn mukaan. Jos osumaa epäillään, tarkista alustan tila, aurinkopaneelien teho ja suuntauksen poikkeamat riippumattomista havainnoista ennen syypäätelmää. Päivitä rata.',
    observations: 'Päätösloki, käytetty rataversio, perustelut, hyväksyjä, seuraava tarkistus ja lähiohituksen jälkeen varmennettu telemetria.',
    acceptance: 'Päätös perusteluineen on jäljitettävissä. Mahdolliselle ratamuutokselle löytyy seulonnan tulos ja hyväksyntä. Lähiohituksen jälkeinen aluksen tila on varmennettu ennen normaalipalveluun paluuta.',
    role: 'Lennonjohdon päällikkö',
  },
]

const orbitalRiskReferences: ExternalReference[] = [
  {
    id: interferenceGuide, publisher: 'International Telecommunication Union', kind: 'Ohje',
    title: 'Satellite Interference Reporting and Resolution System',
    scope: 'Riippumattomat havainnot, häiriöilmoitus ja toimijoiden välinen tiedonvaihto.',
    url: 'https://www.itu.int/en/ITU-R/space/SIRRS/Pages/default.aspx', checked: '2026-12-11',
  },
  {
    id: debrisGuide, publisher: 'NASA', kind: 'Ohje',
    title: 'Spacecraft Conjunction Assessment and Collision Avoidance Best Practices Handbook',
    scope: 'Rataseulonta, lähiohituksen epävarmuus, riskiarvio ja lentoturvallisuuspäätös.',
    url: 'https://www.nasa.gov/cara/', checked: '2026-12-11',
  },
]

const orbitalRiskMappings: Mapping[] = [
  {
    scenarioId: 'space-interference', referenceId: interferenceGuide, state: 'Tarkistettu', checked: '2026-12-11',
    rationale: 'ITU:n ohje tukee häiriöhavaintojen ilmoittamista ja tiedonvaihtoa. Varayhteys ja turvatila ovat mission omia suojauksia.',
  },
  {
    scenarioId: 'debris-conjunction', referenceId: debrisGuide, state: 'Tarkistettu', checked: '2026-12-11',
    rationale: 'NASA:n ohje tukee rataseulontaa, epävarmuuden arviointia ja perusteltua lentoturvallisuuspäätöstä.',
  },
]

// A review date records a scope assessment, including decisions to leave a link in draft.
const scopeReview: Record<string, Pick<Mapping, 'state' | 'rationale'>> = {
  "telemetry-gap/CM0034": {
    "state": "Tarkistettu",
    "rationale": "Kriittisen telemetrian seuranta kattaa viimeisen eheän kehyksen seurannan. Odotettu yhteysikkuna on mission oma vertailutieto."
  },
  "state-conflict/DE-0002": {
    "state": "Luonnos",
    "rationale": "Mittauksen ja tilatunnuksen ero ei paikanna syytä alaslinkkiin. Tarvitaan riippumaton havainto linkiltä."
  },
  "state-conflict/CM0034": {
    "state": "Tarkistettu",
    "rationale": "Sovitus koskee kriittisten tilatietojen seurantaa. Mittauksen ja tilasiirtymän vertailu on paikallinen tarkistus."
  },
  "state-conflict/CM0044": {
    "state": "Luonnos",
    "rationale": "Turvatilan soveltuvuus vaatii laitekohtaiset ehdot. Pelkästä ristiriidasta ei voi päätellä, että ne täyttyvät."
  },
  "unapproved-boot/IA-0001": {
    "state": "Luonnos",
    "rationale": "Poikkeava käynnistysversio voi johtua paikallisesta palautuksesta. Toimitusketjun osuus on vielä osoittamatta."
  },
  "unapproved-boot/T1195.002": {
    "state": "Luonnos",
    "rationale": "Käynnistysloki ei yksilöi ohjelmiston alkuperää. Tarvitaan riippumaton yhteys koontiin tai jakeluun."
  },
  "payload-boundary/CM0034": {
    "state": "Luonnos",
    "rationale": "Rajapinnan hylkäyslaskurin luokittelu kriittiseksi telemetriaksi puuttuu. Tarkista luokitus ja mittauksen kattavuus."
  },
  "key-mismatch/SP 800-57 Pt. 1 Rev. 5": {
    "state": "Tarkistettu",
    "rationale": "Kohta 8.2.3 käsittelee avaimen vaihtoa. Tunnistevertailu SAT-20 ja palautumistesti SAT-21 ovat paikallisia. Komennon tuoreus SAT-04 vaatii oman näytön."
  },
  "clock-conflict/IR 8323 Rev. 1": {
    "state": "Tarkistettu",
    "rationale": "PNT-profiili kattaa riippuvuuden aikapalvelusta. Lähdevertailu ja hyväksyttävä aikaero määritellään missiokohtaisesti."
  },
  "station-report/NIST IR 8401": {
    "state": "Tarkistettu",
    "rationale": "Viite rajautuu maasegmentin telemetriatoimintoihin. Varauksen ja kuittauksen vertailu on harjoituksen oma tarkistus."
  },
  "handover-gap/T1078": {
    "state": "Luonnos",
    "rationale": "Epäselvä vastuunvaihto ei osoita käyttötilin väärinkäyttöä. Vaaditaan erillistä näyttöä tilin käytöstä."
  },
  "handover-gap/DE-0002": {
    "state": "Luonnos",
    "rationale": "Puuttuva kuittaus voi liittyä asemien väliseen kirjaamiseen. Alaslinkin tilasta ei ole riittävästi tietoa."
  },
  "handover-gap/NIST IR 8401": {
    "state": "Tarkistettu",
    "rationale": "Sovitus koskee maa-asemien komentovastuun hallintaa osana maasegmenttiä. Kuittauksen määräaika on paikallinen ehto."
  }
}

const mappings: Mapping[] = scenarios.flatMap(scenario => {
  const keys = new Set(raw.controls.filter(control => scenario.controlIds.includes(control.id)).flatMap(control => referenceKeys(control.referenceRaw)))
  return [...keys].map(referenceId => {
    const assessment = scopeReview[scenario.id + '/' + referenceId]
    if (assessment) return { scenarioId: scenario.id, referenceId, ...assessment, checked: '2026-12-12' }
    const rationale = reviewed[scenario.id]?.[referenceId]
    return {
      scenarioId: scenario.id,
      referenceId,
      state: rationale ? 'Tarkistettu' : 'Luonnos',
      rationale: rationale ?? (referenceId === 'IA-0006'
        ? 'Viite koskee erillistä isännöityä hyötykuormaa. Integroidun hyötykuorman soveltuvuus vaatii paikallisen perustelun.'
        : 'Yhteys on johdettu v0.2-suojauksen lähdeviitteestä. Tarkista soveltuvuus tähän uhkatilanteeseen.'),
      checked: rationale ? checked : referenceId === 'IA-0006' ? '2026-12-12' : undefined,
    }
  })
})

export const demoMission: Mission = {
  id: 'kiertorata-01',
  name: 'Echo-01',
  description: 'Kuvitteellinen tutkakaukokartoitusmissio. Ulkopinta perustuu ICEYE Gen4:n julkisiin kuviin. Sisäosat ja harjoitukset ovat kuvitteellisia.',
  orbit: 'Matala Maan kiertorata',
  payload: 'SAR-kaukokartoitus',
  datasetVersion: raw.datasetVersion,
  assets,
  interfaces,
  scenarios,
  controls: [...raw.controls as Control[], ...orbitalRiskControls],
  references: [...raw.references.map(reference => ({ ...reference, ...metadata[reference.id] })), ...orbitalRiskReferences],
  mappings: [...mappings, ...orbitalRiskMappings],
  exercises: raw.exercises,
}
