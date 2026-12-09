import type { ExerciseEvent } from '../domain/schema.ts'

export interface Step {
  phase: ExerciseEvent['phase']
  after: number
  source: string
  text: string
  quality: ExerciseEvent['quality']
  assetIds: string[]
  uncertainty?: string
}

export interface Decision {
  id: string
  label: string
  accepted: boolean
  feedback: string
}

export interface ExerciseScript { question: string; steps: Step[]; decisions: Decision[] }

export const scripts: Record<string, ExerciseScript> = {
  H1: {
    question: 'Miten erotat suunnitellun katveen tutkintaa vaativasta katkoksesta?',
    steps: [
      { phase: 'Alkutila', after: 0, source: 'Yhteyskalenteri', text: 'TESTI-A on suunniteltu katve. TESTI-B on varattu kontakti ensisijaiselle asemalle.', quality: 'Odotettu', assetIds: ['mcc', 'ground'] },
      { phase: 'Havainto', after: 24, source: 'Yhteyskalenteri / TESTI-A', text: 'Telemetriaa ei odoteta katveessa. Yhteyssuunnitelma ja vastaanotto vastaavat toisiaan.', quality: 'Odotettu', assetIds: ['ground'] },
      { phase: 'Poikkeama', after: 76, source: 'Maa-asema / TESTI-B', text: 'Varattu kontakti alkaa. Odotettu eheä tilakehys puuttuu yhteysikkunan sisältä.', quality: 'Poikkeava', assetIds: ['ground', 'antenna'], uncertainty: 'Vastaanottotiedon viive on vielä mahdollinen.' },
      { phase: 'Päätöspiste', after: 92, source: 'Lennonjohto', text: 'Yhdistä kaksi havaintoa kalenteriin ja määritä, kumpi edellyttää tapausta ja varayhteyden arviointia.', quality: 'Epävarma', assetIds: ['mcc', 'backup'] },
      { phase: 'Tuloksen tarkistus', after: 141, source: 'Varayhteyden muistio', text: 'Vara-aseman vastuunvaihto kirjattu. Avoimet komennot TESTI-T1 ja TESTI-T2 on täsmäytetty ennen jatkoa.', quality: 'Tarkistettu', assetIds: ['backup', 'mcc'] },
    ],
    decisions: [
      { id: 'case-b', label: 'Avaa tapaus vain TESTI-B:stä, arvioi varayhteys', accepted: true, feedback: 'Oikein. Katve on suunniteltu. Varatun kontaktin poikkeama edellyttää tapausta ja täsmäytystä.' },
      { id: 'case-both', label: 'Avaa tapaus kummastakin', accepted: false, feedback: 'Tarkista TESTI-A:n yhteyssuunnitelma. Katveessa telemetriaa ei odoteta.' },
      { id: 'close', label: 'Sulje molemmat suunniteltuina katveina', accepted: false, feedback: 'TESTI-B on voimassa oleva yhteysikkuna. Sen aikana puuttuva havainto jää avoimeksi.' },
    ],
  },
  H2: {
    question: 'Mitä näyttöä tarvitaan ennen komennuksen jatkamista?',
    steps: [
      { phase: 'Alkutila', after: 0, source: 'Avainhallinnan vaihtosuunnitelma', text: 'Kuvitteelliset avaintilat DEMO-A ja DEMO-B ovat rinnakkain suunnitellun siirtymäajan loppuun asti.', quality: 'Odotettu', assetIds: ['keys', 'receiver'] },
      { phase: 'Poikkeama', after: 44, source: 'Maa-aseman vaihtoloki', text: 'Siirtymäaika päättyi. Maa-asema raportoi tilan DEMO-B.', quality: 'Poikkeava', assetIds: ['ground', 'keys'] },
      { phase: 'Havainto', after: 57, source: 'Komentovastaanottimen tilaloki', text: 'Avaruussegmentin vastaanotin raportoi edelleen DEMO-A. Havainto koskee siirtymäajan jälkeistä kontaktia.', quality: 'Epävarma', assetIds: ['receiver', 'antenna'], uncertainty: 'Tarkista vastaanottoaika ja se, onko tilatieto peräisin nykyisestä kontaktista.' },
      { phase: 'Päätöspiste', after: 72, source: 'Lennonjohto', text: 'Kahden segmentin tunnisteet eroavat. Päätä, millä ehdoilla kyseisen komentovirran jatkaminen voidaan hyväksyä.', quality: 'Epävarma', assetIds: ['receiver', 'mcc'] },
      { phase: 'Tuloksen tarkistus', after: 126, source: 'Komentovastaanottimen testiloki', text: 'Uusi testitunniste DEMO-B hyväksytty. Vanha testitunniste DEMO-A hylätty siirtymäajan jälkeen.', quality: 'Tarkistettu', assetIds: ['receiver'] },
      { phase: 'Tuloksen tarkistus', after: 151, source: 'Yhteyden jatkuvuuden testiloki', text: 'Seuraavan simuloidun kontaktin kuittaukset ja tilahavainnot vastaavat toisiaan. Yhteyden jatkuvuus kirjattu.', quality: 'Tarkistettu', assetIds: ['ground', 'antenna'] },
    ],
    decisions: [
      { id: 'hold-verify', label: 'Keskeytä kyseinen komentovirta ja varmista palautusnäyttö', accepted: true, feedback: 'Tarkista uuden tunnisteen hyväksyntä, aiemman hylkäys ja yhteyden jatkuvuus. Kirjaa seuraavat testihavainnot.' },
      { id: 'trust-ground', label: 'Jatka maa-aseman vaihtolokin perusteella', accepted: false, feedback: 'Maa-aseman kuittaus yksin jättää avaruussegmentin vaihtotilan ja yhteyden jatkuvuuden avoimiksi.' },
      { id: 'ignore', label: 'Jatka aiemmin hyväksytyn kontaktin perusteella', accepted: false, feedback: 'Aiempi kontakti ei osoita siirtymäajan jälkeistä tilaa. Vertaa molempien päiden havaintoja.' },
    ],
  },
  H3: {
    question: 'Millä ehdolla ajoitettu tehtävä voidaan vapauttaa jonosta?',
    steps: [
      { phase: 'Alkutila', after: 0, source: 'Ajoitettu mittausjono', text: 'Optinen havainto TESTI-KUVA käyttää vahvistettua aikaviitettä. Vertailulähteet ovat käytettävissä.', quality: 'Odotettu', assetIds: ['clock', 'optics'] },
      { phase: 'Poikkeama', after: 31, source: 'Aikalähteiden vertailu', text: 'Kuvitteellinen mission hyväksymisraja on 2,0 s. Lähteiden havaittu ero on 3,8 s.', quality: 'Poikkeava', assetIds: ['clock'] },
      { phase: 'Havainto', after: 46, source: 'Aikapalvelun laatumerkintä', text: 'Aikavertailun ilmoitettu epävarmuus on 0,3 s. TESTI-KUVA ja sen suuntaus käyttävät samaa aikaviitettä.', quality: 'Epävarma', assetIds: ['clock', 'flight'], uncertainty: 'Varmista, että vertailuhavainnot edustavat samaa ajanhetkeä.' },
      { phase: 'Päätöspiste', after: 61, source: 'Lennonjohto', text: 'Arvioi kellopoikkeaman vaikutus jonossa olevaan mittaukseen ennen jatkolupaa.', quality: 'Epävarma', assetIds: ['mcc', 'clock'] },
      { phase: 'Tuloksen tarkistus', after: 133, source: 'Palautuksen testiloki', text: 'Vertailu on sallitulla alueella. Vanhentunut tehtävä on tarkistettu ja jatkolupa dokumentoitu.', quality: 'Tarkistettu', assetIds: ['clock', 'mcc'] },
    ],
    decisions: [
      { id: 'hold-clock', label: 'Merkitse aika epävarmaksi ja arvioi riippuvat tehtävät', accepted: true, feedback: 'Oikein. Tarkista lähteiden laatu ja tehtäväjono ennen jatkolupaa.' },
      { id: 'run-clock', label: 'Jatka tehtävää, koska kumpikin lähde raportoi ajan', accepted: false, feedback: 'Molempien lähteiden saatavuus ei ratkaise rajan ylittävää ristiriitaa.' },
    ],
  },
  H4: {
    question: 'Miten estät poikkeavan datatuotteen jatkokäytön?',
    steps: [
      { phase: 'Alkutila', after: 0, source: 'Maaprosessointi', text: 'Kuvitteellisen erän ERÄ-07 aiempi versio on jaettu testivastaanottajille A ja B.', quality: 'Odotettu', assetIds: ['processor', 'customer'] },
      { phase: 'Poikkeama', after: 23, source: 'Tuotteen eheyden tarkistus', text: 'ERÄ-07:n yhden tuotteen tarkistustulos ei vastaa suojattua vertailutietoa.', quality: 'Poikkeava', assetIds: ['processor', 'payload'] },
      { phase: 'Havainto', after: 49, source: 'Jakelurekisteri', text: 'Vastaanottajat A ja B löytyvät julkaisuversiolla. Raakadataerä ja prosessointiversio ovat jäljitettävissä.', quality: 'Epävarma', assetIds: ['processor', 'customer'], uncertainty: 'Vertailun oikea prosessointiversio on vielä vahvistettava.' },
      { phase: 'Päätöspiste', after: 66, source: 'Datatuotanto', text: 'Päätä, mitä erälle, jo jaetulle versiolle ja asiakasjakelulle tehdään.', quality: 'Epävarma', assetIds: ['processor'] },
      { phase: 'Tuloksen tarkistus', after: 116, source: 'Korvatun tuotteen muistio', text: 'Jakelu pysäytetty, vastaanottajat A ja B jäljitetty. Korvaava versio läpäisi tarkistuksen ja aiempi versio näkyy peruttuna.', quality: 'Tarkistettu', assetIds: ['processor', 'customer'] },
    ],
    decisions: [
      { id: 'withdraw', label: 'Pysäytä jakelu ja jäljitä sekä korvaa jaettu versio', accepted: true, feedback: 'Oikein. Tarkista korvaava versio varmennetusta lähde-erästä ja kirjaa vanhan version peruutus.' },
      { id: 'quiet-fix', label: 'Korvaa tiedosto ilmoittamatta aiemmille vastaanottajille', accepted: false, feedback: 'Vastaanottajilla A ja B on edelleen aiempi tuote. Peruutus ja uuden version tarkistus kuuluvat päätökseen.' },
    ],
  },
}
