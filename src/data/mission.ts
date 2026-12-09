import raw from './v0.2.json' with { type: 'json' }
import { assets, interfaces, scenarios } from './profile.ts'
import { referenceKeys } from '../domain/mission.ts'
import type { Control, ExternalReference, Mapping, Mission } from '../domain/mission.ts'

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
  'SP 800-57 Pt. 1 Rev. 5': { title: 'Recommendation for Key Management', kind: 'Ohje', version: 'Rev. 5', checked },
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

const mappings: Mapping[] = scenarios.flatMap(scenario => {
  const keys = new Set(raw.controls.filter(control => scenario.controlIds.includes(control.id)).flatMap(control => referenceKeys(control.referenceRaw)))
  return [...keys].map(referenceId => {
    const rationale = reviewed[scenario.id]?.[referenceId]
    return {
      scenarioId: scenario.id,
      referenceId,
      state: rationale ? 'Tarkistettu' : 'Luonnos',
      rationale: rationale ?? (referenceId === 'IA-0006'
        ? 'Viite koskee erillistä isännöityä hyötykuormaa. Integroidun hyötykuorman soveltuvuus vaatii paikallisen perustelun.'
        : 'Yhteys on johdettu v0.2-suojauksen lähdeviitteestä. Tarkista soveltuvuus tähän uhkatilanteeseen.'),
      checked: rationale ? checked : undefined,
    }
  })
})

export const demoMission: Mission = {
  id: 'kiertorata-01',
  name: 'Kiertorata-01',
  description: 'Kuvitteellinen kaukokartoitusmissio, jossa optinen satelliitti kuvaa maapallon pintaa ja toimittaa varmennettuja havaintoja maasegmentille.',
  orbit: 'Matala Maan kiertorata',
  payload: 'Optinen kaukokartoitus',
  datasetVersion: raw.datasetVersion,
  assets,
  interfaces,
  scenarios,
  controls: raw.controls as Control[],
  references: raw.references.map(reference => ({ ...reference, ...metadata[reference.id] })),
  mappings,
  exercises: raw.exercises,
}
