import type { Asset, Interface, Point, ThreatScenario } from '../domain/mission.ts'

function part(
  id: string, name: string, short: string, group: string, description: string,
  position: Point, offset: Point, explosion: Point, pickSize: Point, options: { interior?: boolean; defaultPin?: boolean } = {},
): Asset {
  return {
    id, name, short, group, description, kind: 'Satelliitin osa', defaultPin: options.defaultPin,
    anchor: { node: `sat-${id}`, position, offset, explosion, pickSize, interior: options.interior },
  }
}

function service(id: string, name: string, description: string, position: Point, physical = false): Asset {
  const kind = physical ? 'Maa-asema' : 'Looginen palvelu'
  return {
    id, name, short: name, description, group: 'Maasegmentti', kind,
    anchor: { node: `ground-${id}`, position, offset: [0, 0.28, 0], explosion: [0, 0, 0], pickSize: [0.8, 0.8, 0.8] },
  }
}

export const assets = [
  part('bus', 'Satelliittialusta', 'Satelliittialusta', 'Kantava runko ja huoltopaneelit',
    'Kehikko, kantavat paneelit ja lämpöeriste suojaavat lentoelektroniikkaa. Alusta yhdistää sähkön, lämmönhallinnan ja lennon tilan.',
    [0, 0, 0], [1.01, -0.5, 0.73], [0, 0, 0], [1.88, 1.65, 1.52], { defaultPin: true }),
  part('wings', 'Aurinkopaneelit', 'Aurinkopaneelit', 'Aurinkopaneelit ja nivelet',
    'Viisiosainen aurinkopaneelirivistö tuottaa sähköä. Pitkittynyt suuntausvirhe pienentää energiamarginaalia ja voi rajoittaa mittauksia.',
    [0, 0.94, -0.44], [-2.73, 0.11, 0.031], [0, 0.8, -1.12], [1, 1, 1]),
  part('power', 'Sähkönjakelu ja akku', 'Sähkönjakelu', 'Sähkönjakelu ja akku',
    'Akku ylläpitää kriittisiä toimintoja varjossa. Sähkönjakelu priorisoi lennonjohdon yhteyden ja alustan toiminnot.',
    [-0.43, -0.39, 0.06], [0, 0.08, 0.45], [-1.6, -0.95, 0.75], [0.71, 0.48, 0.87], { interior: true }),
  part('flight', 'Lennon tietokone', 'Lennon tietokone', 'Lennon tietokone ja komentojen käsittely',
    'Käsittelee varmennetut komennot, hallitsee tilasiirtymät ja raportoi lentotilan. Käynnistyksellä on hyväksytty ohjelmistoversio.',
    [-0.41, 0.32, 0.03], [0, 0.14, 0.34], [-1.35, 1.0, 0.87], [0.64, 0.45, 0.66], { interior: true }),
  part('antenna', 'Komentolinkin antenni', 'Komentolinkki', 'Komento- ja telemetriayhteys',
    'Antennin kautta maa-aseman radiolinkki liittyy satelliittiin. Vastaanottava komentojärjestelmä tarkistaa komennon aitouden ja tuoreuden.',
    [-0.47, -0.77, 0.18], [0.125, -1.11, 0.35], [-0.57, -1.15, 0.41], [0.28, 1.3, 0.48], { defaultPin: true }),
  part('receiver', 'Komentovastaanotin', 'Vastaanotin', 'Komento- ja telemetriayhteys',
    'Vastaanotin välittää komennon tarkistettavaksi. Hyväksytty komento voi muuttaa lentotilaa, joten tulos ja käsittelylaskuri ovat mission havaintoja.',
    [0.47, 0.35, 0.29], [0.09, 0.18, 0.3], [1.4, 1.23, 1.02], [0.6, 0.43, 0.57], { interior: true }),
  part('optics', 'SAR-tutka-antenni', 'SAR-tutka', 'SAR-kuvantamisen hyötykuorma',
    'Vaiheistettu tutka-antenni lähettää tutkakuvantamisen pulsseja ja vastaanottaa heijastukset. Kuvan käyttökelpoisuus riippuu suuntauksesta, ajasta ja mittauksen jäljitettävyydestä.',
    [0, -0.39, 1.09], [1.43, -0.07, 0.23], [0.35, -0.62, 1.16], [7.17, 0.64, 0.78], { defaultPin: true }),
  part('payload', 'Hyötykuormatietokone ja massamuisti', 'Massamuisti', 'Hyötykuormatietokone ja massamuisti',
    'Mittausdata tallennetaan erätunnisteilla ennen siirtoa. Rajattu rajapinta tukee hyötykuorman erottamista alustan kriittisistä toiminnoista.',
    [0.44, -0.39, 0.06], [0.05, 0.08, 0.37], [1.3, -1.02, 0.75], [0.63, 0.51, 0.77], { interior: true }),
  part('attitude', 'Asennonmääritys ja -hallinta', 'Suuntauksen hallinta', 'Asennonmääritys ja -hallinta',
    'Tähtikamera ja aurinkoanturi auttavat määrittämään suunnan. Reaktiopyörät vakauttavat havainnon ja suuntaavat aurinkopaneelit valoon.',
    [0.79, 0.68, -0.47], [0.12, 0.26, 0.03], [1.3, 0.95, -0.62], [0.6, 0.65, 0.61]),
  part('clock', 'Paikannus ja aika', 'Paikannus ja aika', 'Paikannus ja aika',
    'GNSS-vastaanotin ja kellomoduuli liittävät havaintoihin aikaviitteen. Vertailulähde auttaa arvioimaan ajoitettujen tehtävien luotettavuutta.',
    [-0.2, 0.84, -0.56], [-0.07, 0.25, 0], [-0.21, 1.38, -0.9], [0.62, 0.5, 0.59]),
  part('thermal', 'Lämmönhallinta', 'Lämmönhallinta', 'Lämmönhallinta',
    'Jäähdytinpinta ja sisäinen lämpöanturi auttavat pitämään elektroniikan käyttölämpötilassa. Turvatilan on säilytettävä tälle riittävä marginaali.',
    [0.96, -0.12, 0], [0.17, 0.02, 0.46], [1.28, 0.04, -0.32], [0.35, 1.45, 1.34]),
  service('ground', 'Ensisijainen maa-asema', 'Kuvitteellinen fyysinen asema. Vastaanoton odotus perustuu varattuun yhteysikkunaan.', [-4.3, -2.05, 1.4], true),
  service('backup', 'Vara-asema', 'Kuvitteellinen fyysinen asema, jolle komentovastuu voidaan luovuttaa vahvistetusti.', [4.1, -2.3, 0.95], true),
  service('mcc', 'Lennonjohto', 'Hyväksyy komentojonon ja tekee päätökset yhteyden tai lentotilan epävarmuudessa.', [-3.6, -2.05, 3.2]),
  service('soc', 'SOC', 'Arvioi istunto-, telemetria- ja käyttöoikeushavainnot suhteessa mission odotettuun tilaan.', [-1.8, -2.05, 3.65]),
  service('supplier', 'Ohjelmistotoimittaja', 'Toimittaa lento-ohjelmiston version ja siihen liittyvät alkuperätiedot.', [-4.2, -2.15, -1.3]),
  service('release', 'Julkaisupalvelu', 'Sitoo toimitetun version hyväksyntään ja koontitodisteeseen.', [-2.6, -2.1, -2.35]),
  service('keys', 'Avainhallinta', 'Ylläpitää käyttötarkoituksia ja vaihtotilaa kuvaavia avaintunnisteita. Demon tunnisteet ovat kuvitteellisia.', [0.5, -2.1, -3.1]),
  service('processor', 'Maaprosessointi', 'Tuottaa mittauseristä tarkistettuja datatuotteita ja säilyttää niiden alkuperätiedot.', [2.85, -2.1, 2.85]),
  service('customer', 'Datan vastaanottaja', 'Vastaanottaa varmennetut datatuotteet ja ilmoitukset korvaavista versioista.', [4.3, -2.1, 3.5]),
]

export const interfaces: Interface[] = [
  { id: 'ops-passes', from: 'mcc', to: 'ground', kind: 'Komento', purpose: 'Lennonjohto varaa kontaktin ja hyväksyy lähetettävän komentojonon.' },
  { id: 'radio-up', from: 'ground', to: 'antenna', kind: 'Komento', purpose: 'Kuvitteellinen komentolinkki varatun kontaktin aikana.' },
  { id: 'radio-backup', from: 'backup', to: 'antenna', kind: 'Komento', purpose: 'Varayhteys, kun komentovastuu on siirretty.' },
  { id: 'receive', from: 'antenna', to: 'receiver', kind: 'Komento', purpose: 'Antenni on fyysinen kiinnekohta. Vastaanotin välittää komennon käsiteltäväksi.' },
  { id: 'verify', from: 'receiver', to: 'flight', kind: 'Komento', purpose: 'Tarkistettu komento ja käsittelypäätös.' },
  { id: 'radio-down', from: 'antenna', to: 'ground', kind: 'Telemetria', purpose: 'Tilatieto, kuittaukset ja havaintojen vastaanottoaika.' },
  { id: 'trends', from: 'ground', to: 'soc', kind: 'Telemetria', purpose: 'Havaitun linkkitilan vertailu varaukseen ja laatutietoon.' },
  { id: 'capture', from: 'optics', to: 'payload', kind: 'Data', purpose: 'Mittauksen raakadata tallennetaan kuvitteelliseen erään.' },
  { id: 'downlink-data', from: 'payload', to: 'processor', kind: 'Data', purpose: 'Datatuotteen alkuperä säilytetään siirron ja käsittelyn läpi.' },
  { id: 'delivery', from: 'processor', to: 'customer', kind: 'Data', purpose: 'Tarkistettu versio ja tieto mahdollisesta peruutuksesta.' },
  { id: 'supply', from: 'supplier', to: 'release', kind: 'Luottamus', purpose: 'Toimitettu versio kytketään todisteisiin ja hyväksyntään.' },
  { id: 'release-trust', from: 'release', to: 'flight', kind: 'Luottamus', purpose: 'Varmennetun käynnistysversion hyväksyntäketju.' },
  { id: 'key-ids', from: 'keys', to: 'receiver', kind: 'Luottamus', purpose: 'Vertailtavat käyttötilat suunnitellun vaihdon jälkeen.' },
  { id: 'time', from: 'flight', to: 'clock', kind: 'Riippuvuus', purpose: 'Ajoitettujen tehtävien ehto on varmennettu aikatieto.' },
  { id: 'power-from-sun', from: 'power', to: 'wings', kind: 'Riippuvuus', purpose: 'Sähköntuotanto määrää alustan ja hyötykuorman energiamarginaalin.' },
  { id: 'pointing', from: 'optics', to: 'attitude', kind: 'Riippuvuus', purpose: 'Suuntauksen virhe voi heikentää tai estää havaintoa.' },
  { id: 'sunpoint', from: 'wings', to: 'attitude', kind: 'Riippuvuus', purpose: 'Siipien suuntaus määrää käytettävissä olevan valon.' },
  { id: 'thermal-budget', from: 'bus', to: 'thermal', kind: 'Riippuvuus', purpose: 'Turvatilan on mahduttava lämpörajoihin.' },
  { id: 'bus-power', from: 'bus', to: 'power', kind: 'Riippuvuus', purpose: 'Turvatilan yhteys ja lentoelektroniikka tarvitsevat sähköä.' },
]

export const orbitalRiskScenarios: ThreatScenario[] = [
  {
    id: 'space-interference', title: 'Epäilty ulkoinen häiriö satelliittipalvelussa',
    assetIds: ['antenna', 'ground', 'backup', 'mcc'], controlIds: ['SAT-28', 'SAT-29', 'SAT-30'],
    precondition: 'Echo-01:n palvelu heikkenee vahvistetun yhteysikkunan aikana. Toisen satelliitin tahallinen häirintä on yksi tutkittava hypoteesi.',
    impact: 'Komentoyhteyden saatavuus ja satelliitin tila voivat jäädä epävarmoiksi. Lennonjohto voi keskeyttää SAR-kuvantamisen turvatilan ajaksi.',
    observation: 'Tallenna aikaleimat UTC-ajassa, viimeinen eheä telemetria sekä yhteysikkunan ja maa-aseman tila. Vertaa havaintoa riippumattoman aseman tai valvontapalvelun aineistoon. Jätä aiheuttaja ja tahallisuus avoimiksi, kunnes ne voidaan osoittaa erikseen.',
    alternative: 'Luonnollinen radiohäiriö, ennakoitu katve, maa-aseman laitevika tai satelliitin virtahäiriö voi tuottaa vastaavia havaintoja.',
  },
  {
    id: 'debris-conjunction', title: 'Avaruusromun lähiohitusvaroitus',
    assetIds: ['bus', 'wings', 'attitude', 'mcc'], controlIds: ['SAT-31', 'SAT-32', 'SAT-33'],
    precondition: 'Seurantapalvelu ilmoittaa avaruusromun ennustetun lähiohituksen. Törmäys on mahdollinen seuraus, jonka todennäköisyys arvioidaan tuoreista ratatiedoista ja niiden epävarmuudesta.',
    impact: 'Sirpaleen osuma voi vaurioittaa runkoa, vähentää aurinkopaneelien tehoa tai heikentää suuntauksen hallintaa. Vaurio voi keskeyttää SAR-kuvantamisen ja synnyttää lisää romua.',
    observation: 'Kirjaa kohdetunniste, arvioitu lähin hetki UTC-ajassa, ratatietojen alkuperä ja ikä sekä epävarmuus. Vertaa peräkkäisiä päivityksiä ja kirjaa lennonjohdon päätös, perustelu ja seuraava tarkistus.',
    alternative: 'Tarkentunut seuranta voi siirtää ennustettua lähintä hetkeä tai muuttaa arviota ohitusetäisyydestä. Epävarmuuden muutos voi nostaa tai laskea riskiarviota.',
  },
]

export const scenarios: ThreatScenario[] = [
  {
    id: 'command-role', title: 'Valtuus ylittää työtehtävän', assetIds: ['mcc', 'soc'], controlIds: ['SAT-01', 'SAT-02', 'SAT-03'],
    precondition: 'Istunnon valtuus ja päivystysvastuu ovat ristiriidassa.', impact: 'Komentojonon hyväksyntäketjua ei voida pitää luotettavana.',
    observation: 'Vertaa saman komentotunnisteen hyväksyntää, istunnon roolia ja päivystysvuoroa.', alternative: 'Vuorolistaa tai roolitietoa ei ole vielä päivitetty.',
  },
  {
    id: 'command-repeat', title: 'Aiemman komennon toistuminen', assetIds: ['receiver', 'antenna', 'flight'], controlIds: ['SAT-04'],
    precondition: 'Aiemmalle komennolle kirjautuu uusi hyväksyntähavainto.', impact: 'Sama lentotilan muutos voi toteutua uudelleen.',
    observation: 'Vertaa kuvitteellista komentotunnistetta tuoreustarkistukseen ja toteutuslaskuriin. SAT-04:n hyväksymisehto kuvaa riittävän hylkäysnäytön.', alternative: 'Maa-aseman näkymässä on kaksinkertainen kuittaus yhdestä toteutuksesta.',
  },
  {
    id: 'telemetry-gap', title: 'Odotettu telemetria puuttuu', assetIds: ['antenna', 'ground', 'soc'], controlIds: ['SAT-05', 'SAT-06'],
    precondition: 'Vahvistettu kontakti on käynnissä ja odotettu havainto puuttuu.', impact: 'Satelliitin tila jää epävarmaksi ennen seuraavaa komentopäätöstä.',
    observation: 'Täsmäytä yhteysikkuna, viimeisin eheä kehys ja linkin laatuhavainto.', alternative: 'Aseman kello on poikkeamassa tai yhteysikkuna on siirtynyt.',
  },
  {
    id: 'state-conflict', title: 'Raportoitu tila poikkeaa mittauksesta', assetIds: ['flight', 'bus', 'thermal'], controlIds: ['SAT-08', 'SAT-09'],
    precondition: 'Lentotilan ilmoitus ja riippumaton havainto koskevat samaa ajanjaksoa.', impact: 'Lennonjohto voi tehdä tilaan sopimattoman päätöksen.',
    observation: 'Vertaa tilatunnusta, mittausta ja viimeisintä hyväksyttyä tilasiirtymää.', alternative: 'Dokumentoitu autonominen tilasiirtymä tai havaintojen saapumisviive.',
  },
  {
    id: 'unapproved-boot', title: 'Hyväksymätön ohjelmisto käynnistysvalinnassa', assetIds: ['flight', 'release'], controlIds: ['SAT-07', 'SAT-13', 'SAT-14', 'SAT-15'],
    precondition: 'Käynnistysvalinnan tunniste ei vastaa hyväksyttyä versiota.', impact: 'Lento-ohjelmiston luotetusta käynnistyksestä ei ole näyttöä.',
    observation: 'Täsmäytä käynnistystapahtuman versio hyväksyttyyn manifestiin.', alternative: 'Inventaarioon jäi edellisen testilaitteen tunniste.',
  },
  {
    id: 'payload-boundary', title: 'Hyötykuorman pyyntö ylittää valtuuden', assetIds: ['payload', 'optics', 'bus'], controlIds: ['SAT-10', 'SAT-11', 'SAT-12'],
    precondition: 'Rajapinnan havainto poikkeaa hyväksytystä käyttötarkoituksesta.', impact: 'Alustan resurssit voivat häiriintyä ja mittaus voi keskeytyä.',
    observation: 'Vertaa hylkäyslaskuria rajapinnan sääntöversioon ja hyötykuormatilan lokiin.', alternative: 'Suunniteltu huoltotila tai rajapinnan versioero.',
  },
  {
    id: 'release-gap', title: 'Julkaisun alkuperäketju katkeaa', assetIds: ['supplier', 'release'], controlIds: ['SAT-13', 'SAT-14', 'SAT-15'],
    precondition: 'Vastaanotettua julkaisua ei voi yhdistää hyväksyttyyn koontiin.', impact: 'Version luotettavuus jää avoimeksi ja jakelu voi pysähtyä.',
    observation: 'Tarkista, löytyvätkö manifesti, hyväksyntä ja sama koontitunniste.', alternative: 'Julkaisuhyväksynnän lokin synkronointi on kesken.',
  },
  {
    id: 'product-integrity', title: 'Datatuotteen eheys jää vahvistamatta', assetIds: ['payload', 'processor', 'customer'], controlIds: ['SAT-16', 'SAT-17', 'SAT-18'],
    precondition: 'Tuotteen tarkistustulos tai alkuperäketju puuttuu ennen jakelua.', impact: 'Asiakas voi tehdä päätöksen virheellisen havaintotuotteen perusteella.',
    observation: 'Täsmäytä raakadataerä, tuotetunniste, tarkistustulos ja jakelupäätös.', alternative: 'Vertailussa käytettiin eri prosessointiversion tarkistustietoa.',
  },
  {
    id: 'key-mismatch', title: 'Maa- ja avaruussegmentin avaintilat eroavat', assetIds: ['receiver', 'keys', 'ground'], controlIds: ['SAT-19', 'SAT-20', 'SAT-21'],
    precondition: 'Suunniteltu siirtymäaika on päättynyt.', impact: 'Komentoyhteyden saatavuus tai käyttöoikeus jää epävarmaksi.',
    observation: 'Vertaa kuvitteellisten avaintunnisteiden havaintoaikaa ja lähdettä kummassakin päässä.', alternative: 'Vastaanotettu tilatieto on siirtymäajalta.',
  },
  {
    id: 'clock-conflict', title: 'Aikalähteet ovat ristiriidassa', assetIds: ['clock', 'flight'], controlIds: ['SAT-22', 'SAT-23', 'SAT-24'],
    precondition: 'Keskenään vertailukelpoisissa havainnoissa on mission rajan ylittävä ero.', impact: 'Ajoitetun komennon tai mittauksen ajankohta jää epävarmaksi.',
    observation: 'Kirjaa lähteet, mitattu ero, epävarmuus ja tehtävät, jotka käyttävät aikaviitettä.', alternative: 'Vertailuhavaintoa viivästytti puuttuva kontakti.',
  },
  {
    id: 'station-report', title: 'Asemaraportti poikkeaa yhteysvarauksesta', assetIds: ['ground', 'mcc'], controlIds: ['SAT-25', 'SAT-26'],
    precondition: 'Raportin varaustunnus, yhteysikkuna tai asema on ristiriidassa tilauksen kanssa.', impact: 'Toteutuneesta kontaktista ja raportin käyttökelpoisuudesta ei ole varmuutta.',
    observation: 'Vertaa varausta, asematunnusta, vastaanottokuittausta ja havaintoaikaa.', alternative: 'Uusi varaus on vahvistettu vain toisessa järjestelmässä.',
  },
  {
    id: 'handover-gap', title: 'Komentovastuu jää epäselväksi asemaa vaihdettaessa', assetIds: ['ground', 'backup', 'mcc'], controlIds: ['SAT-03', 'SAT-06', 'SAT-27'],
    precondition: 'Vara-aseman käyttöä ehdotetaan avoimien komentojen aikana.', impact: 'Jatkamiselle ei ole selvää valtuutettua tahoa.',
    observation: 'Yhdistä luovutuskuittaus, valtuutuksen ajankohta ja avoimien komentojen viimeisin tila.', alternative: 'Luovutus kirjattiin hyväksytysti, mutta kuittaus ei vielä näy.',
  },
  ...orbitalRiskScenarios,
]
