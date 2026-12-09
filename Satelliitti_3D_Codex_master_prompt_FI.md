# Kiertorata — Satelliitin 3D-uhka- ja suojausatlas

## 1. Tehtävä Codexille

Toteuta tässä repositoriossa **Kiertorata**, paikallisesti ajettava suomenkielinen web-sovellus kuvitteellisen optisen matalan kiertoradan (LEO) kaukokartoitusmission puolustavaan kyberturvallisuusarviointiin. Rakenna oma muokattava 3D-satelliittimalli. Anna lennonjohdon, SOC-analyytikon, järjestelmäarkkitehdin ja riskipäättäjän selvittää samassa työtilassa, mihin mission toimintoon poikkeama vaikuttaa, mikä suojaus sitä koskee ja mitä näyttöä on saatavilla.

Aloita lukemalla soveltuvat `AGENTS.md`-ohjeet, tarkastamalla repositorion tila ja validoimalla Liitteen A JSON. Säilytä soveltuva nykyinen tekninen pino ja käyttäjän muutokset. Käytä tyhjässä repositoriossa Reactia, TypeScriptiä, Viteä ja Three.js:ää. Tee alla oleva läpileikkaus ensin ja jatka sitten kaikkiin toimituksiin. Toteuta, aja, testaa ja korjaa. Sovellus käynnistyy riippuvuuksien asennuksen jälkeen yhdellä dokumentoidulla komennolla. Sen käyttöön riittävät paikallinen sovelluspalvelin ja selaimeen toimitetut resurssit.

**Toimintaympäristö.** Rajaa paikallinen harjoitusmoottori ennalta laadittujen synteettisten tapahtumien toistoon, tilasiirtymiin ja puolustajan päätösten arviointiin. Käytä yksinomaan kuvitteellisia tunnisteita, lokirivejä ja mittaustuloksia. Näytä uhista mission vaikutukset, epävarmuudet, havainnot ja puolustavan suojauksen hyväksymisehdot.

## 2. Ensimmäinen toimiva läpileikkaus

1. Avaa sovellus avaruusnäkymään. Näytä satelliitti kolmen neljäsosan kuvakulmasta, maapallon kaareva reuna taustalla ja enintään kolme tunnistettavaa kohdetta. Kennosiivet ja optinen aukko erottuvat myös puhelimella. Tue hiirellä ja kosketuksella kiertoa, lähennystä ja kohteen valintaa. Tarjoa ohitettava ja uudelleen avattava opaste.
2. Valitse komentolinkin antenni. Kamera tarkentaa fyysiseen antenniin ja kortti näyttää radiolinkin yhteyden komentovastaanottimeen. Vastaanottimen valinta kohdistaa sen leikkauskuvassa. Näytä, että aitous ja tuoreus tarkistetaan vastaanottavassa komentojärjestelmässä.
3. Etene polulla **Komentolinkki → Aiemman komennon toistuminen → SAT-04**. Kerro, mikä tilamuutos voisi toistua, miten tuoreustarkistus suojaa ja millainen hyväksyttävä testinäyttö osoittaisi hylkäyksen. Näytä ihmisluettava otsikko ensin ja `SPARTA EX-0001 Replay` lähdeviitteenä. Aloitustila on **Arvioimatta**. Näytä mahdollinen esimerkkihavainto merkittynä simulaatioksi.
4. Valitse **Näytä matriisissa**. SAT-04:n solu avautuu ja valittu 3D-kohde pysyy näkyvissä. **Näytä 3D:ssä** kohdistaa samasta solusta oikeaan osaan. Selaimen paluu palauttaa edellisen valinnan, suodattimet ja kameran. Julkisten demotunnisteiden syvälinkki avaa saman kohdepolun.
5. Testaa koko polku paikallisesti. Ota ruutukaappaus ja tarkasta satelliitin siluetti, kohteen näkyvyys, nimilaput sekä kortin luettavuus työpöydällä ja puhelinkoossa. Korjaa havaitut puutteet ennen laajennusta.

## 3. Satelliittimalli ja kamera

Tavoittele sujuvasti lähennettävän paikkatietonäkymän tuntua omalla visuaalisella ilmeellä. Käytä tummaa sinimustaa avaruutta, hillittyä ilmakehän sirontaa, lämmintä suunnattua auringonvaloa ja viileää täytevaloa. Pidä varjopuolen yksityiskohdat näkyvissä. Satelliitin epäsymmetria, uskottavat kiinnitykset ja materiaalien erot antavat mallille siluetin myös tietokerrosten ollessa suljettuina. Pidä maapallo ja tähtikenttä visuaalisesti taustalla.

| Valittava malliryhmä | Mallin yksityiskohdat | Mission yhteys |
| --- | --- | --- |
| Kantava runko ja huoltopaneelit | Kehikko, paneelisaumat, irrotettavat paneelit ja valikoitu monikerroseriste | Orientaatio ulko- ja sisäkuvan välillä |
| Aurinkopaneelisiivet ja nivelet | Kaksi segmentoitua siipeä, kennokuvio ja saranat | Energian tuotanto ja suuntaus |
| Sähkönjakelu ja akku | Sisäinen akkumoduuli ja sähkönjakoyksikkö | Välttämättömien toimintojen käytettävyys |
| Lennon tietokone ja komentojen käsittely | Elektroniikkamoduulit, korttikehikko ja väyläliittimet | Komennon tarkistus, käynnistys ja ohjelmistoversio |
| Komento- ja telemetriayhteys | Antenni ja erillinen lähetin-vastaanotin | Yhteysikkuna, kuittaus ja havaintojen viive |
| Optinen hyötykuorma | Syvä valosuoja, linssipinta, instrumentin runko ja kiinnityskehys | Kuvauksen tila ja datatuotteen alkuperä |
| Hyötykuormatietokone ja massamuisti | Nimetyt moduulit ja havainnollinen datayhteys | Mittausdatan synty, tallennus ja siirto |
| Asennonmääritys ja -hallinta | Tähtikamera, aurinkoanturi ja reaktiopyörien ryhmä | Havainnon suunta ja tilatiedon luotettavuus |
| Paikannus ja aika | GNSS-antenni, vastaanotin ja kellomoduuli | Aikalähteet ja ajoitettujen tehtävien luotettavuus |
| Lämmönhallinta | Ulkoinen jäähdytinpinta ja sisäinen lämpöanturi | Lämpörajoite turvatilaan siirryttäessä |

- Käytä nimettyä glTF-solmua tai vastaavaa semanttisen 3D-hierarkian solmua, vakaata `assetId`-tunnusta, valintageometriaa ja paikallista ankkuripistettä. Toimita muokattava mallilähde tai generaattori ja paikallisesti toimiva ajonaikainen malli. Dokumentoi yksiköt, akselit, assettien alkuperä ja lisenssit. Merkitse malli, rata ja suhteiden viivat havainnollisiksi.
- Tarjoa koko mission näkymä, ulkopinta, leikkauskuva ja osajärjestelmän lähikuva. Lisää ryhmittäin säädettävä räjäytyskuva ja valitun irrotetun osan viiva alkuperäiseen paikkaan. Ankkurin tulee seurata mallin kiertoa sekä osan siirtymää ja paluuta. Hallitse peittyminen syvyystestillä, törmäävät nimilaput priorisoinnilla ja pienen kohteen valinta riittävällä osuma-alueella. Näytä enintään viisi nimilappua kerralla.
- Tarjoa suuntaosoitin, alkuasento ja **Takaisin satelliittiin**. Esitä kaukainen maa-asema laajennetussa näkymässä tai sisäkuvana ja varmista, että satelliitti säilyy hahmotettavana. Käytä paikallisia PBR-materiaaleja ja tekstuureja. Toteuta toistuvat kennot, ruuvit ja muut pienet yksityiskohdat tekstuureina tai instansseina. Lataa tarkka sisärakenne tarvittaessa.

## 4. Käyttöliittymä ja yhteinen valinta

Pidä 3D-näkymä päätyötilana ja varaa sille normaalissa työpöytänäkymässä vähintään 60 % leveydestä. Sijoita missiovalinta ja haku ylös, kerros- ja kameratyökalut vasemmalle, suljettava kontekstikortti oikealle ja harjoitusaikajana alas harjoituksen ajaksi. Sovita kamera kortin käytettävissä olevaan tilaan. Puhelimessa käytä laajennettavaa alareunan korttia. Sulkemisen jälkeen säilytä kohde ja palauta fokus kortin avanneeseen ohjaimeen. Rajaa matriisin mahdollinen vaakavieritys sen omaan alueeseen.

| Kerros | Käyttäjän toiminto |
| --- | --- |
| Rakenne | Valitsee osan ja näkee sen tehtävän, rajapinnat ja mission riippuvuudet. |
| Yhteydet | Tutkii valitun kohteen komento-, telemetria-, data- ja luottamussuhteita sekä niiden suuntaa. |
| Uhkat ja riskit | Tarkastelee poikkeaman kohdetta, yleistä ennakkoehtoa, mahdollista vaikutusta, havaittavuutta, arvioita ja niiden perusteluja. |
| Suojaukset | Selaa ehkäiseviä, havaitsevia sekä rajoittavia ja palauttavia suojauksia. Avaa hyväksymisehdon, tilan ja siihen liitetyn näytön. |
| Harjoitus | Toistaa tapahtumia, tekee päätöksen ja tallentaa harjoitusmuistion. |
| Matriisi | Vaihtaa mission suojausmatriisin ja taktiikka–tekniikka-näkymän välillä sekä kohdistaa valinnan 3D:hen. |

Mallinna lennonjohto, ulkoinen maa-asema, julkaisupalvelu, avainhallinta, SOC ja datan vastaanottaja satelliittia ympäröivinä valittavina palvelusolmuina. Erota kuvitteellisen fyysisen maa-aseman ja loogisen palvelun merkinnät muodon sekä tekstin avulla. Kytke kumpikin oikeaan satelliitin rajapintaan. Piirrä oletuksena vain valitun kohteen suhteet.

- **Mission suojausmatriisi.** Yhdeksän mission osa-aluetta riveillä ja kolme suojaustehtävää sarakkeissa — *Ehkäise*, *Havaitse* ja *Rajoita ja palauta*. Johda solut samasta tietomallista kuin 3D-kortit ja näytä niiden arviointitila.
- **Taktiikka–tekniikka-näkymä.** Näytä valitun lähdekehyksen taktiikat sarakkeina ja mission mukana olevat tekniikat soluina. Käytä vain lähteessä vahvistettuja taktiikkasuhteita ja näytä päiväys tai versio. Monitaktiikkainen tekniikka käyttää samaa tunnistetta kaikissa sarakkeissa. Sarake tarkoittaa taktiikkaluokkaa. Esitä SPARTA-vastatoimet, NIST-ohjeet ja paikalliset SAT-suojaukset niihin liittyvinä viitteinä. Kehys, jolla ei vielä ole vahvistettuja paikallisia sovituksia, saa tyhjän tilan perusteluineen.
- **Valinta ja navigointi.** Käytä yhtä valintatilaa 3D:lle, HTML-kohdepuulle, haulle, kortille ja matriiseille. Hae suomenkielisillä termeillä, englanninkielisillä virallisilla nimillä, osajärjestelmillä ja tunnisteilla. Tarjoa valintapolku sekä suodattimien nollaus. Päivitä selaimen historia käyttötoimista. Palauta kamera, näkymä ja suodattimet historiasta. Syvälinkki käyttää vakaita julkisia tunnisteita. Virheellinen tunniste ohjaa toimivaan näkymään ja kertoo, mikä kohde puuttui.

## 5. Mission sisältö ja arvioinnit

Käytä Liitteen A v0.2-aineiston 27 suojausta, neljää harjoitusta ja lähdeluetteloa. Poimi aidattu JSON sellaisenaan tiedostoksi ja validoi se. Käytä tietovetoista mission määrittelyä, jotta uusia missioita ja hyötykuormia voi lisätä aineistolla. Toteuta seuraavat 12 erillistä uhkatilannetta. Anna jokaiselle vakaa paikallinen tunniste, löydettävä 3D- tai palvelukohde, mission vaikutus, mahdollinen havainto, epävarmuus tai uskottava vikavaihtoehto sekä vähintään yksi suojaus hyväksymisehtoineen.

| Tilanne | Kohde ja mission seuraus | Suojaukset |
| --- | --- | --- |
| Valtuus ylittää työtehtävän | Lennonjohto, komentojonon luotettavuus | SAT-01–03 |
| Vanha komento hyväksytään uudelleen | Vastaanotin ja komennonkäsittely, tilamuutos voi toistua | SAT-04 |
| Odotettu telemetria puuttuu | Telemetrialinkki, lentotila jää epävarmaksi | SAT-05–06 |
| Raportoitu tila poikkeaa riippumattomasta mittauksesta | Lennon tietokone, virheellisen päätöksen mahdollisuus | SAT-08–09 |
| Hyväksymätön ohjelmisto päätyy käynnistysvalintaan | Lento-ohjelmisto, luotetun käynnistyksen menetys | SAT-07, SAT-13–15 |
| Hyötykuorman rajapinta ylittää valtuuden | Instrumenttitietokone ja alusta, alustan resurssien häiriö | SAT-10–12 |
| Julkaisun alkuperäketju katkeaa | Toimittaja ja julkaisupalvelu, version luotettavuus heikkenee | SAT-13–15 |
| Datatuotteen eheys tai alkuperä jää vahvistamatta | Massamuisti, maaprosessointi ja asiakasjakelu | SAT-16–18 |
| Maa- ja avaruussegmentin avaintilat eroavat | Komentolinkki, käyttökatko tai käyttöoikeuden epävarmuus | SAT-19–21 |
| Aikalähteet ovat ristiriidassa | Kellomoduuli, ajoitettujen tehtävien luotettavuus | SAT-22–24 |
| Aseman raportti ei vastaa tilattua yhteyttä | Ulkoistettu asema ja operaatiokeskus, toteutunut kontakti jää epävarmaksi | SAT-25–26 |
| Komentovastuu jää epäselväksi aseman vaihtuessa | Ensisijainen asema ja varayhteys, jatkamisen valtuus jää epävarmaksi | SAT-03, SAT-06, SAT-27 |

Kuvaa suuntauksen, energian ja lämpötilan riippuvuudet mission vaikutuksina. Merkitse puuttuva suojauskytkentä kattavuusaukoksi. Pidä uhkahypoteesi ja vaihtoehtoinen tekninen vika erillisinä kenttinä. Näytä ”Ei vielä sidottua tekniikkaa”, kun lähdesovitus on auki.

### Tietomallin vastuut

| Käsite | Vähimmäissisältö |
| --- | --- |
| `Mission`, `Asset`, `Interface`, `SceneAnchor` | Vakaat tunnisteet, mission ja osien suhteet, fyysinen 3D-solmu tai looginen ankkuri. |
| `ThreatScenario`, `ExternalReference`, `Relationship` | Käyttökonteksti, lähdetyyppi, julkaisija, tunniste, lähdeversio tai tarkistuspäivä, sovituksen perustelu ja tarkistustila. Käytä tyypitettyjä suhteita kuten *riippuu*, *voi vaikuttaa*, *ehkäisee*, *havaitsee*, *tukee palautusta* ja *todennetaan näytöllä*. |
| `Control`, `Assessment`, `Evidence`, `RiskAssessment` | Suojausvaatimus ja hyväksymisehto, käyttäjän arvio, näyttöviite ja riskiperustelu omilla tunnisteilla ja aikaleimoilla. |
| `Exercise`, `ExerciseRun`, `RemediationAction` | Harjoituksen määrittely, ajokerran tapahtumat ja muistio sekä korjaustoimi, omistaja, määräpäivä ja uusintatestin näyttö. |

- Näytä suojauksen toteutustila, soveltuvuus, arvioinnin näyttö ja riskin vakavuus erillisinä tietoina. Merkitse simuloidut havainnot näkyvästi. Liitteen kaikkien suojausten aloitustila on **Arvioimatta**. **Todennettu** edellyttää hyväksymisehdon täyttävää tulosta, näyttöviitettä, arviointipäivää sekä arvioijan erillistä vahvistusta. Merkitse tuodun vanhan arvion alkuperä. Käyttäjän itse ilmoittama nimi on paikallinen merkintä.
- Salli todennäköisyyden ja vaikutuksen arviointi asteikolla 1–5. Näytä kunkin tason sanallinen merkitys ja perustelu. Jos käytät pistetuloa, dokumentoi luokkarajat mission asetuksissa. Lähtöriskille ja jäännösriskille tallennetaan omat arviot, arvioijat ja ajankohdat. Puuttuva arvio näkyy tilassa **Arvioimatta**. Suojauksen tai harjoitustuloksen muutos säilyttää käyttäjän kirjaaman jäännösriskin.
- Raportoi kattavuus muodossa **todennetut / soveltuviksi arvioidut**. Nimittäjään kuuluvat vain ne suojaukset, joiden soveltuvuus on arvioitu myönteisesti. Näytä vielä arvioimatta ja perustellusti pois rajatut erikseen. Nollanimittäjällä näytä ”Ei vielä laskettavissa”. Kerro laskentasääntö ja käytä värien rinnalla tekstiä tai symboleja.
- Tarjoa puutteiden suodatus ja korjausjono. Säilytä alkuperäinen havainto, linkitä korjaustoimi ja uusintatesti sekä näytä vahvistettu arvio matriisissa. Paikallinen demon nollaus koskee simulaatiota. Käyttäjän arviot, näytöt ja korjaustoimet tallennetaan pysyvään tilaan.

## 6. Harjoitukset H1–H4

Toteuta Liitteen A harjoitukset paikallisella tilakoneella. Jokaisessa on alkutila, poikkeama, havainto, päätöspiste ja tuloksen tarkistus. Tapahtumarivi sisältää `exerciseId`-tunnisteen, simuloidun UTC-tapahtuma-ajan, vastaanottoajan, lähteen, havainnon, laatutiedon, mahdollisen epävarmuuden ja kohdetunnisteet. Aikajana tukee toistoa, taukoa, askellusta, kelausta ja uudelleenaloitusta. Sama siemen ja päätöshistoria tuottavat samassa ajanhetkessä saman tilan. Tallenna harjoitusmuistioon päätös, perustelu ja sitä tukevat simuloidut havainnot.

| Harjoitus | Havainnot ja hyväksytty päätöspolku |
| --- | --- |
| H1 — Katkennut kontakti | Vertaa suunniteltua katvetta puuttuvaan telemetriaan varatun kontaktin aikana. Avaa tapaus vain jälkimmäisestä. Näytä vastuunvaihto ja avoimien komentojen täsmäytys. |
| H2 — Keskeneräinen avainvaihto | Avaa komentovastaanotin ja näytä maa- ja avaruussegmentin kuvitteellisten avaintunnisteiden ristiriita siirtymäajan jälkeen. Näytä molempien havaintojen lähde ja aika. Pysäytä kysymykseen ”Mitä näyttöä tarvitaan ennen komennuksen jatkamista?” Hyväksytyn päätöksen jälkeen näytä synteettiset lokirivit uuden testitunnisteen hyväksynnästä, vanhan hylkäyksestä ja yhteyden jatkuvuudesta. Anna ennenaikaisesta jatkamisesta palautetta. |
| H3 — Ajan epävarmuus | Näytä aikalähteiden ero, hyväksymisraja ja riippuvat ajoitetut tehtävät. Käyttäjä merkitsee tilan epävarmaksi ja arvioi jonon ennen päätöstä. |
| H4 — Virheellinen datatuote | Näytä testituotteen eheyspoikkeama. Käyttäjä pysäyttää jakelun, jäljittää kuvitteelliset vastaanottajat ja tarkistaa korvaavan tuotteen sekä vanhan version peruutuksen. |

Pidä harjoitussuoritus erillään todentamismerkinnästä. Hyväksytty harjoitus tuottaa paikallisen muistion. Pysyvä suojausarvio päivitetään arviointityönkulun kautta.

## 7. XLSX, JSON ja paikallinen tallennus

- Pidä Liitteen A lähtöaineisto, siitä johdetut näkymät ja käyttäjän muokkaukset omissa rooleissaan. Versionoi lähtöaineisto, paikallinen tallennusskeema ja siirtomuoto. Käytä IndexedDB:tä tai vastaavaa pysyvää paikallista tallennusta, jossa sovellettavat tietueet voidaan kirjoittaa yhtenä transaktiona. Toteuta skeemamigraatio ja testaa sen epäonnistumisen vaikutus nykytilaan.
- Lue v0.2-työkirjan **Arviointi**-välilehti sarakeotsikoiden perusteella. Rivi 7 ja sarakkeet B–M kuvaavat lähtöversion rakennetta. N on johdettu näyttökenttä. Kokoa **Matriisi** sovelluksen tiedoista. Yhdistä **Lähteet**, **Harjoitukset** ja **Korjausjonon** manuaaliset kentät tunnisteilla. Jos alkuperäistä XLSX:ää ei ole, rakenna vastaava testityökirja ja dokumentoi käytetyt otsikot sekä hyväksytyt aliasnimet.
- Tunnista lyhennetty `SAT-04, 19, 20, 21`. Säilytä `IA-0006¹` sellaisenaan ja käytä `IA-0006`-hakuavainta alaviitteen kanssa. Säilytä suomenkieliset tilat ja Excelin kalenteripäivämäärät ilman aikavyöhykesiirtymää. Tunnista duplikaatit, hyperlinkit ja rikkoutuneet viitteet. Erottele tiedoston hylkäävä virhe sallitusta puutteesta. Säilytä tuntemattomat viitteet tarkistettavina. Hyväksy vain tarkistetut verkkolinkit. Käsittele kaavat ja makrot suorittamatta niitä.
- Validoi paketti muistissa. Rajaa tiedostokoko ja purettu koko. Näytä esikatselussa uudet tiedot, kenttäkohtaiset muutokset, puutteet ja ristiriidat. Kirjoita hyväksytty tuonti yhtenä transaktiona. Saman aineiston uudelleentuonti saa olla vaikutukseton. Ristiriitainen paikallinen muutos säilyy, kunnes käyttäjä ratkaisee ristiriidan. Keskeytynyt tai hylätty tuonti säilyttää edeltävän tilan.
- Toteuta versioitu JSON-vienti ja palautus esikatselun kautta. Säilytä arviot, näyttöviitteet, riskiperustelut, korjaustoimet, sovitusten perustelut, harjoitusajot, aikaleimat ja aineistoversio. Käsittele nimiä, asiakirjapolkuja, näyttöviitteitä ja muistiinpanoja paikallisesti. Rajaa ne pois syvälinkeistä ja ulkoisista verkkopyynnöistä.

## 8. Lähteiden käyttö

Käytä Liitteen A lähdeosoitteita ja julkaisijoiden sivuja tunnisteiden, nimien, soveltamisalojen ja taktiikkasuhteiden tarkistamiseen. Mallinna lähdekehyksen julkaistu tieto, mission paikallinen sovitus ja käyttäjän suojausarvio erillisinä tietueina. Merkitse tuntematon lähdeversio tilaan ”Ei tiedossa” ja kirjaa tarkistuspäivä vain tehdystä tarkistuksesta. Lähteeseen vahvistamaton sovitus näkyy luonnoksena perusteluineen. Aineiston `referenceRaw` säilyttää alkuperäisen merkinnän.

- **SPARTA** antaa viitteitä avaruusjärjestelmien tekniikoihin ja vastatoimiin. `EX-0001` ja `DE-0002` ovat tekniikkatunnuksia. `CM0034` ja `CM0044` ovat vastatoimitunnuksia. `IA-0006¹` viittaa erilliseen isäntäsatelliitin kuljettamaan hyötykuormaan. Jätä integroidun hyötykuorman sovitus alustavaksi, kunnes paikallinen perustelu on tarkistettu. [SPARTA](https://sparta.aerospace.org/)
- **ESA SPACE-SHIELD** täydentää avaruus- ja linkkisegmenttiä. **MITRE ATT&CK Enterprise** kuvaa soveltuvia maajärjestelmien tekniikoita. Näytä molemmissa vain mission kannalta perustellut sovitukset. [ESA SPACE-SHIELD](https://spaceshield.esa.int/) · [MITRE ATT&CK Enterprise](https://attack.mitre.org/matrices/enterprise/)
- **NIST IR 8401** antaa maasegmentin taustan. Liitteen **SP 800-57 Part 1 Rev. 5** on avainhallinnan viite ja **IR 8323 Rev. 1** kattaa paikannuksen, navigoinnin ja ajan luotettavuuden. Säilytä liitteen julkaisueditiot lähtöaineiston viitteinä. [NIST IR 8401](https://csrc.nist.gov/pubs/ir/8401/final) · [NIST SP 800-57 Part 1 Rev. 5](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final) · [NIST IR 8323 Rev. 1](https://csrc.nist.gov/pubs/ir/8323/r1/final)

Kirjoita mission suomenkielinen sisältö omin sanoin. Tallenna lähdetunniste, osoite, versio tai hakupäivä ja soveltuvat käyttöehdot. Anna demoajossa tietojen, tunnisteiden ja lähdelinkkien näkyä paikallisesta aineistosta. Tarkista käyttämäsi 3D-rajapinnat valitun kirjastoversion dokumentaatiosta. [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html) · [Three.js OrbitControls](https://threejs.org/docs/pages/OrbitControls.html)

## 9. Tekninen laatu ja saavutettavuus

- Erota 3D-renderöinti ja semanttinen 3D-hierarkia, mission tietoaineisto, yhteinen valintatila, harjoitusmoottori, tuonti ja tallennus. Säilytä renderöintimoottori kohdevalinnan vaihtuessa. Pidä renderöintisilmukka erossa React-päivityksistä. Lukitse riippuvuudet ja testaa puhdas asennus.
- Tarjoa näppäimistöllä toimiva DOM-kohdepuu, näkyvä fokus, looginen lukujärjestys, ruudunlukijalle nimetyt säätimet, riittävä kontrasti ja kosketusalueet. Nuolilla voi selata kohteita, Enter valitsee ja Escape sulkee kortin. Kirjoituskentissä pikanäppäimet jättävät syötteen rauhaan. Kunnioita vähennetyn liikkeen asetusta ja lopeta mahdollinen automaattinen liike viimeistään ensimmäiseen käyttäjän syötteeseen.
- Jos WebGL on poissa käytöstä, tarjoa kohdepuu, suhteet, molemmat matriisit, arvioinnit, harjoitukset ja korjausjono saavutettavassa HTML-näkymässä. Säilytä valinta ja tallennettu työ renderöintikontekstin kadotessa. Tarjoa uudelleenyritys kevyemmällä laatutasolla.
- Tarjoa automaattinen, kevyt ja tarkka laatu. Rajaa pikselitiheys, keskeytä taustavälilehden työ ja vapauta GPU-resurssit mallin vaihtuessa. Ensimmäisen käyttökelpoisen näkymän välttämättömien resurssien siirtobudjetti on enintään **5 MiB**. Näytä aluksi kokonainen kevyt malli.
- Suorituskykytavoite 10 sekunnin kamera-ajossa on mediaanina vähintään **45 fps** työpöydällä ja **30 fps** puhelimen kevyessä tilassa. Mittaa myös p95-kehysaika, vedon viive, piirtokutsut, kolmioiden määrä ja siirretyt tavut. Merkitse selain, laite tai emulaattori, resoluutio, testiaineisto ja laatuasetus. Kohdelaitteita ovat Mac M1 / 8 Gt, toimistokannettava ja moderni iPhone Safarilla. Käytä laitekohtaiseen hyväksyntään fyysisen laitteen mittausta. Merkitse tavoittamattoman laitteen mittaus avoimeksi.

## 10. Toteutusjärjestys ja julkaisukoe

1. Toteuta luvun 2 läpileikkaus ja tarkasta ruutukaappaus ennen laajennusta.
2. Tee 3D-mallin kaikki ryhmät ja palvelusolmut, 12 uhkatilannetta, 27 suojausta ja molemmat matriisit. Validoi viitteet, lähdetyypit ja kohdistukset. Varmista, että käyttäjä pääsee jokaiseen suojaus- ja uhkakorttiin sovelluksen kautta.
3. Toteuta arvioinnit, riskit, korjausjono, H1–H4, XLSX-tuonti ja JSON-siirto. Testaa pysyvyys, ristiriidat ja vikatilanteet.
4. Aja julkaisukoe, korjaa havaitut puutteet ja aja korjausten kannalta olennaiset testit uudelleen. Kirjaa kullekin testille tulos **Läpäisty**, **Hylätty** tai **Todentamatta** sekä lyhyt näyttö tai perustelu.

| Hyväksymiskoe | Todettava tulos |
| --- | --- |
| Asennus ja tuotantokäännös | Dokumentoidut asennus-, käynnistys-, testaus- ja build-komennot toimivat. Demo toimii paikallisilla resursseilla. |
| Kattavuus ja eheys | 10 malliryhmää, kaikki palvelusolmut, 12 erillistä tilannetta, 27 uniikkia SAT-tunnusta, 9 osa-aluetta, 3 suojaustehtävää, H1–H4 ja validit ankkurit. Virallisina näytetyillä suhteilla on lähde. |
| Valinta ja navigointi | Antenni → vastaanotin → poikkeama → SAT-04 → testiehto ja näyttötila. Matriisista takaisin oikeaan 3D-kohteeseen. Testaa suora syvälinkki, selaimen paluu, leikkaus ja räjäytys. |
| Arvio ja näyttö | Uusi arvio on avoin. Pelkkä näyttöviite jättää arvioinnin vahvistamatta. Vahvistettu suojausarvio säilyttää erillisen jäännösriskin. Testaa nollanimittäjä ja poissuljettu suojaus. |
| Tallennus ja korjausjono | Kirjaa puute, korjaustoimi ja omistaja. Päivitä sivu. Uusintatestin kirjaaminen säilyttää alkuperäisen havainnon. Vahvistettu uusi arvio näkyy matriisissa. |
| XLSX ja JSON | Testaa v0.2 tai sitä vastaava testiaineisto, rivijärjestys, alaviite, puuttuva viite, päiväys, kaksoistuonti, paikallisen muokkauksen ristiriita sekä hylkäyksen tai keskeytyksen jälkeinen tila. JSON-vienti ja palautus säilyttävät käyttäjän tiedot. |
| Harjoitukset | H1 erottaa katveen ja puuttuvan kontaktin. H2 pysähtyy päätöspisteeseen. H3 tuo esiin ajan epävarmuuden. H4 jäljittää korvatun tuotteen. Kelaus palauttaa saman tilan ja harjoitus jättää suojausarviot ennalleen. |
| Käytettävyys | Testaa 1440 × 900 ja 390 × 844, 200 % tekstisuurennus, näppäimistö, kosketus, vähennetty liike, fokuksen palautus ja WebGL:n puuttuminen. Tarkista väristä riippumattomat merkinnät. |
| Visuaalinen laatu | Tallenna ruutukaappaukset ulkonäkymästä, valitusta vastaanottimesta, leikkauskuvasta, H2-päätöksestä ja puhelinnäkymästä. Valittu osa erottuu varjossa ja pysyy näkyvissä kortin avaamisen jälkeen. |
| Suorituskyky | Raportoi mittaustapa ja saadut tulokset suhteessa luvun 9 tavoitteisiin. Nimeä fyysiset, emuloidut ja avoimet laitetestit. |

Toimita ajettava repo, README, arkkitehtuurin ja tietomallin tiivis kuvaus, lähtöaineisto, mallilähde, lisenssit, lähdeviitteet, testit ja testitulokset. README sisältää viiden minuutin demon (antenni → SAT-04 → matriisi → H2 → korjaustoimi) sekä ohjeet uuden osan, ankkurin ja mission lisäämiseen. Pidä käyttöliittymässä vain navigointia, valintaa ja päätöstä tukevat tekstit. Lopuksi kerro, miten sovellus käynnistetään, mitä toteutit ja testasit sekä mitkä kokeet jäivät avoimiksi.

## Liite A. Koneellisesti luettava lähtöaineisto

Alla oleva JSON sisältää alkuperäisen v0.2-aineiston. Avainnimet ovat englanniksi. Hyväksymisehdot ja harjoituskuvaukset määrittelevät, millainen tulos olisi riittävä. Aloitusaineistossa ei ole vahvistettuja arviointeja eikä todentamisnäyttöä.

```json
{
  "datasetVersion": "0.2",
  "mission": "Kuvitteellinen optinen LEO-kaukokartoitusmissio",
  "statusOptions": [
    "Arvioimatta",
    "Puute",
    "Suunniteltu",
    "Toteutettu",
    "Todennettu",
    "Ei sovellu"
  ],
  "hostedPayloadNote": "IA-0006¹ koskee isäntäsatelliitin kuljettamaa erillistä hyötykuormaa. Tarkista soveltuvuus integroidussa hyötykuormassa.",
  "controls": [
    {
      "id": "SAT-01",
      "title": "Komentovaltuuksien rajaus",
      "segment": "Maa-asema ja lennonjohto",
      "function": "Ehkäise",
      "referenceRaw": "T1078",
      "design": "Eriytä komentojen valmistelu ja hyväksyntä. Vaadi henkilökohtainen vahva tunnistautuminen ja kahden henkilön hyväksyntä mission nimeämille kriittisille komennoille.",
      "observations": "Käyttövaltuudet, hyväksyntäketju ja komentojonon tapahtumat.",
      "acceptance": "Simulaattorissa yhden hyväksyjän kriittinen komento jää jonoon. Kahden eri valtuutetun henkilön hyväksyntä näkyy lokissa.",
      "role": "Lennonjohdon päällikkö",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-02",
      "title": "Istunnon ja hyväksynnän vertailu",
      "segment": "Maa-asema ja lennonjohto",
      "function": "Havaitse",
      "referenceRaw": "T1078",
      "design": "Yhdistä tunnistautuminen, käyttöistunto ja hyväksyntä samaan komentotunnisteeseen. Vertaa valtuutta ja päivystysvuoroa.",
      "observations": "Tunnistuspalvelun loki, vuorolista ja komentoloki.",
      "acceptance": "Testiaineiston rooliristiriita avaa SOC-tapauksen. Hyväksytty vuoronvaihto tunnistuu normaaliksi.",
      "role": "SOC",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-03",
      "title": "Komentovastuun siirto",
      "segment": "Maa-asema ja lennonjohto",
      "function": "Rajoita ja palauta",
      "referenceRaw": "T1078",
      "design": "Määritä toimintatapa epäluotettavan istunnon sulkemiseen ja komentovastuun siirtoon varmennetulle työpisteelle.",
      "observations": "Istunnon mitätöinti, työpisteen tila, vastuunvaihtoloki ja komentojono.",
      "acceptance": "Harjoituksessa vanha istunto menettää oikeuden. Uusi valtuutettu operaattori täsmäyttää jonon ennen komennusta.",
      "role": "Lennonjohdon päällikkö",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-04",
      "title": "Komentojen aitous ja tuoreus",
      "segment": "Komentolinkki ja telemetriayhteys",
      "function": "Ehkäise",
      "referenceRaw": "EX-0001",
      "design": "Tarkista satelliitissa komennon aitous ja tuoreus mission valitsemalla protokollalla. Säilytä tarvittava tila myös uudelleenkäynnistyksessä.",
      "observations": "Komentotunniste, aitous- ja tuoreustarkistuksen tulos, toteutuslaskuri.",
      "acceptance": "Simulaattorissa tuore testikomento toteutuu kerran. Saman tunnisteen uusinta hylätään myös määritellyn uudelleenkäynnistystestin jälkeen.",
      "role": "Komentolinkin omistaja",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-05",
      "title": "Yhteysikkunan ja telemetrian vertailu",
      "segment": "Komentolinkki ja telemetriayhteys",
      "function": "Havaitse",
      "referenceRaw": "DE-0002 / CM0034",
      "design": "Vertaa odotettua vastaanottoa yhteysikkunaan, linkin laatuun ja maa-aseman tilaan. Erottele suunniteltu katve puuttuvasta telemetriasta.",
      "observations": "Yhteyssuunnitelma, vastaanottoaika, viimeisin eheä kehys ja linkin laatumittari.",
      "acceptance": "Suunniteltu katve ei avaa tapausta. Testikatkos suunnitellussa yhteysikkunassa avaa tapauksen mission aikarajan sisällä.",
      "role": "Maa-aseman operaattori",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-06",
      "title": "Varmennettu varayhteys",
      "segment": "Komentolinkki ja telemetriayhteys",
      "function": "Rajoita ja palauta",
      "referenceRaw": "DE-0002",
      "design": "Määritä hyväksytty varayhteys tai seuraava käyttökelpoinen kontakti ja komennuksen jatkamisen ehdot.",
      "observations": "Varayhteyden saatavuus, viimeinen vahvistettu komento ja vastaanotetun telemetrian ikä.",
      "acceptance": "Harjoituksessa yhteys varmennetaan, satelliitin tila täsmäytetään ja avoimien komentojen tila tarkistetaan ennen jatkamista.",
      "role": "Lennonjohto",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-07",
      "title": "Lento-ohjelmiston varmennettu käynnistys",
      "segment": "Satelliitin alusta ja lento-ohjelmisto",
      "function": "Ehkäise",
      "referenceRaw": "IA-0001",
      "design": "Varmenna käynnistettävän ohjelmiston alkuperä ja hyväksytty versio. Määritä sallittu palautusversio.",
      "observations": "Käynnistystapahtuma, mittaustulos ja ohjelmistoversion tunniste.",
      "acceptance": "Edustavassa testilaitteessa hyväksytty ohjelmisto käynnistyy. Hyväksymätön testikuva jää käynnistymättä.",
      "role": "Lento-ohjelmiston omistaja",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-08",
      "title": "Lentotilan ja komennon täsmäytys",
      "segment": "Satelliitin alusta ja lento-ohjelmisto",
      "function": "Havaitse",
      "referenceRaw": "DE-0002 / CM0034",
      "design": "Vertaa ilmoitettua lentotilaa viimeiseen hyväksyttyyn tilasiirtymään ja erilliseen tilaa kuvaavaan mittaukseen. Huomioi autonomiset muutokset.",
      "observations": "Tilatunnus, tapahtumalaskuri, vikahallinnan tapahtuma ja aikatieto.",
      "acceptance": "Tallenteen ristiriita merkitään epävarmaksi tilaksi. Dokumentoitu autonominen tilasiirtymä tunnistuu sallituksi.",
      "role": "Lentodynamiikan ja alustan päivystäjä",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-09",
      "title": "Paluu varmennetusta turvatilasta",
      "segment": "Satelliitin alusta ja lento-ohjelmisto",
      "function": "Rajoita ja palauta",
      "referenceRaw": "CM0044",
      "design": "Määritä missiolle kyberturvatilan toiminnat, valtuudet sekä turvallisen paluun ehdot. Arvioi energia- ja lämpörajoitteet.",
      "observations": "Turvatilan tilatieto, kriittiset mittaukset ja palautuksen hyväksyntäloki.",
      "acceptance": "Simulaatiossa yhteys ja kriittiset toiminnot säilyvät suunnittelurajoissa. Paluu edellyttää kirjattuja tarkistuksia ja hyväksyntää.",
      "role": "Alustajärjestelmän pääinsinööri",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-10",
      "title": "Hyötykuorman käyttöoikeudet",
      "segment": "Hyötykuorma ja sen rajapinnat",
      "function": "Ehkäise",
      "referenceRaw": "IA-0006¹",
      "design": "Salli hyötykuorman ja satelliittialustan välillä vain hyväksytyn rajapintakuvauksen mukaiset viestit ja resurssit.",
      "observations": "Rajapinnan sääntöversio, hyväksytyt viestityypit ja hylkäyslaskurit.",
      "acceptance": "Integraatiotestissä sallittu testiviesti välittyy ja rajapinnan ulkopuolinen pyyntö hylätään.",
      "role": "Hyötykuorman integraatiovastaava",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-11",
      "title": "Rajapinnan tapahtumien seuranta",
      "segment": "Hyötykuorma ja sen rajapinnat",
      "function": "Havaitse",
      "referenceRaw": "IA-0006¹ / CM0034",
      "design": "Vertaa hylättyjä rajapintatapahtumia voimassa olevaan hyötykuormatilaan ja suunniteltuun toimintaan.",
      "observations": "Hyötykuorman tilatieto, rajapintaloki ja havaintosuunnitelma.",
      "acceptance": "Testitallenteen selittämätön poikkeama avaa tutkinnan. Suunniteltu huoltotila näkyy tapahtuman yhteydessä.",
      "role": "Hyötykuormaoperaattori",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-12",
      "title": "Hyötykuorman hallittu erottaminen",
      "segment": "Hyötykuorma ja sen rajapinnat",
      "function": "Rajoita ja palauta",
      "referenceRaw": "IA-0006¹",
      "design": "Määritä, miten hyötykuorma erotetaan ja liitetään takaisin säilyttäen alustan välttämättömät toiminnot.",
      "observations": "Erotustila, energiabudjetti, alustan tilatiedot ja rajapinnan tapahtumat.",
      "acceptance": "Simulaatiossa erotus säilyttää lennonjohdon yhteyden ja alustan toiminnot. Palautus tehdään hyväksytyin ehdoin.",
      "role": "Lennonjohto ja hyötykuorman omistaja",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-13",
      "title": "Julkaisun alkuperän varmennus",
      "segment": "Ohjelmistojen toimitusketju",
      "function": "Ehkäise",
      "referenceRaw": "IA-0001 / T1195.002",
      "design": "Sido toimitettu versio hyväksyttyyn lähdeversioon, koontitodisteeseen ja erilliseen julkaisuhyväksyntään.",
      "observations": "Julkaisumanifesti, koontitunniste, allekirjoitus ja hyväksyntäloki.",
      "acceptance": "Testijulkaisu ilman vaadittua alkuperätodistetta pysähtyy hyväksyntään. Hyväksytty versio on jäljitettävissä koontiin.",
      "role": "Julkaisuvastaava",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-14",
      "title": "Asennetun version vertailu",
      "segment": "Ohjelmistojen toimitusketju",
      "function": "Havaitse",
      "referenceRaw": "IA-0001 / T1195.002",
      "design": "Vertaa vastaanotettua tai asennettua ohjelmistoversiota erikseen säilytettyyn hyväksyttyyn manifestiin.",
      "observations": "Inventaario, paketin tiiviste, manifesti ja muutospyyntö.",
      "acceptance": "Testiaineiston versioristiriita tunnistetaan. Tapaus yksilöi tuotteen, version ja siihen liittyvät kohteet.",
      "role": "Ohjelmistojen laadunvarmistus",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-15",
      "title": "Julkaisun jäädytys ja palautus",
      "segment": "Ohjelmistojen toimitusketju",
      "function": "Rajoita ja palauta",
      "referenceRaw": "IA-0001 / T1195.002",
      "design": "Määritä epäillyn julkaisun jakelun pysäytys, altistuneiden kohteiden tunnistus ja hyväksytty korvaava versio.",
      "observations": "Jakeluloki, versioinventaario ja hyväksytty palautuspaketti.",
      "acceptance": "Harjoituksessa jakelu pysäytetään ja testikohde palautetaan yhteensopivaan versioon mission määrittämässä ajassa.",
      "role": "Julkaisuvastaava",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-16",
      "title": "Datatuotteen alkuperäketju",
      "segment": "Maassa käsiteltävä hyötykuormadata",
      "function": "Ehkäise",
      "referenceRaw": "T1565.001",
      "design": "Kytke maassa tuotettu tietotuote vastaanottoerään, käsittelyversioon ja erikseen suojattuun tarkistustietoon.",
      "observations": "Vastaanottoerä, tuotetunnus, tarkistustieto ja prosessointiversio.",
      "acceptance": "Valittu testituote voidaan jäljittää raakaerään ja hyväksyttyyn prosessointiversioon.",
      "role": "Datapalvelun omistaja",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-17",
      "title": "Datatuotteen eheyden tarkistus",
      "segment": "Maassa käsiteltävä hyötykuormadata",
      "function": "Havaitse",
      "referenceRaw": "T1565.001",
      "design": "Vertaa tuotetta suojattuun tarkistustietoon ennen asiakasjakelua. Tallenna tarkistuksen tulos tuotetunnuksella.",
      "observations": "Tuotetunnus, eheystarkistuksen tulos ja jakelupäätös.",
      "acceptance": "Poikkeava testituote pysähtyy jakeluun eikä saa hyväksyttyä tilaa. Vertailutuote läpäisee tarkistuksen.",
      "role": "Datatuotannon päivystäjä",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-18",
      "title": "Virheellisen tuotteen korvaus",
      "segment": "Maassa käsiteltävä hyötykuormadata",
      "function": "Rajoita ja palauta",
      "referenceRaw": "T1565.001",
      "design": "Jäädytä epäluotettava tuotantoerä ja muodosta uusi tuote varmennetusta lähdeaineistosta. Kirjaa korvatun version vastaanottajat.",
      "observations": "Erätunnus, jakelurekisteri, lähdeaineisto ja korvaavan tuotteen versio.",
      "acceptance": "Harjoitus yksilöi kaikki testierän vastaanottajat. Korvaava versio läpäisee eheystarkistuksen ja vanha versio merkitään perutuksi.",
      "role": "Datapalvelun omistaja",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-19",
      "title": "Avainten käyttötarkoituksen rajaus",
      "segment": "Salausavainten elinkaari",
      "function": "Ehkäise",
      "referenceRaw": "SP 800-57 Pt. 1 Rev. 5",
      "design": "Erota testin ja lennon avaimet. Rajaa avainten käyttö roolin ja tarkoituksen mukaan.",
      "observations": "Avainrekisteri ja käyttöpäätökset ilman avainsalaisuuksia.",
      "acceptance": "Testiympäristön tunnisteella tehty väärän käyttötarkoituksen pyyntö hylätään ja kirjataan.",
      "role": "Avainhallinnan omistaja",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-20",
      "title": "Avainvaihdon tilan vertailu",
      "segment": "Salausavainten elinkaari",
      "function": "Havaitse",
      "referenceRaw": "SP 800-57 Pt. 1 Rev. 5",
      "design": "Täsmäytä voimassa olevan avaimen tunniste molemmissa päissä suunnitellun vaihdon jälkeen.",
      "observations": "Avaintunnisteet, vaihtotapahtumat ja kontaktisuunnitelma.",
      "acceptance": "Simuloitu ristiriita tunnistetaan seuraavassa sovitussa kontaktissa. Suunniteltu siirtymäaika huomioidaan.",
      "role": "Komentolinkin omistaja",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-21",
      "title": "Hallittu avaimen vaihto",
      "segment": "Salausavainten elinkaari",
      "function": "Rajoita ja palauta",
      "referenceRaw": "SP 800-57 Pt. 1 Rev. 5",
      "design": "Harjoittele vaarantuneen avaimen korvaamista luotettua palautusmenettelyä käyttäen.",
      "observations": "Varmennettu vaihtokuittaus ja vanhan avaimen käytön hylkäys.",
      "acceptance": "Testipenkissä uusi avain toimii, vanha hylätään siirtymän jälkeen ja komentoyhteys säilyy.",
      "role": "Avainhallinnan omistaja",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-22",
      "title": "Aikalähteiden riippumattomuus",
      "segment": "Aika ja paikannus",
      "function": "Ehkäise",
      "referenceRaw": "IR 8323 Rev. 1",
      "design": "Dokumentoi ensisijainen ja riippumaton vertailulähde sekä niiden yhteiset riippuvuudet.",
      "observations": "Lähdetunnisteet, synkronoinnin tila ja poikkeamaraja.",
      "acceptance": "Katselmuksessa lennonjohto osoittaa vertailulähteen toimintakyvyn ensisijaisen lähteen puuttuessa.",
      "role": "Aikapalvelun omistaja",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-23",
      "title": "Kellopoikkeaman havaitseminen",
      "segment": "Aika ja paikannus",
      "function": "Havaitse",
      "referenceRaw": "IR 8323 Rev. 1",
      "design": "Vertaa lähteitä ja kellon epävarmuutta mission hyväksymään rajaan.",
      "observations": "Aikaero, epävarmuus, synkronointitila ja voimassa oleva raja.",
      "acceptance": "Testitallenteen yli rajan poikkeama avaa tapauksen. Hyväksytyllä alueella oleva vertailunäyte pysyy normaalina.",
      "role": "Lennonjohto ja SOC",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-24",
      "title": "Paluu luotettavaan aikaan",
      "segment": "Aika ja paikannus",
      "function": "Rajoita ja palauta",
      "referenceRaw": "IR 8323 Rev. 1",
      "design": "Määritä aikariippuvaisten toimintojen rajoitus ja uudelleenkäynnistyksen ehdot.",
      "observations": "Aikalähteen laatutieto, komentojono ja palautushyväksyntä.",
      "acceptance": "Simulaatiossa vanhentuneet ajoitetut tehtävät tarkistetaan ennen jatkamista ja tapahtumajärjestys voidaan perustella.",
      "role": "Lennonjohdon päällikkö",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-25",
      "title": "Palveluntarjoajan valtuuksien rajaus",
      "segment": "Ulkoistettu maa-asemapalvelu",
      "function": "Ehkäise",
      "referenceRaw": "NIST IR 8401",
      "design": "Rajaa palvelutilin käyttö tiettyyn missioon, yhteysikkunaan ja sovittuun tehtävään.",
      "observations": "Sopimus, käyttöoikeusrekisteri ja käyttöpäätös.",
      "acceptance": "Testitilin sallittu tehtävä onnistuu. Toisen mission aineiston käyttö estyy ja tapahtuma tallentuu.",
      "role": "Maasegmentin palveluomistaja",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-26",
      "title": "Asemaraportin täsmäytys",
      "segment": "Ulkoistettu maa-asemapalvelu",
      "function": "Havaitse",
      "referenceRaw": "NIST IR 8401",
      "design": "Täsmäytä ulkoisen aseman istuntoraportti lennonjohdon tilaamaan yhteysikkunaan.",
      "observations": "Varaustunnus, asematunnus, istuntoloki ja vastaanottokuittaus.",
      "acceptance": "Puuttuva tai väärään ikkunaan kohdistuva testiraportti tunnistetaan sovitussa ajassa.",
      "role": "Maaoperaatioiden päivystäjä",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    },
    {
      "id": "SAT-27",
      "title": "Palveluntarjoajan vaihto",
      "segment": "Ulkoistettu maa-asemapalvelu",
      "function": "Rajoita ja palauta",
      "referenceRaw": "NIST IR 8401",
      "design": "Harjoittele vastuunvaihtoa varapalveluun sekä päällekkäisen komentovallan estoa.",
      "observations": "Luovutuskuittaus, uuden aseman valtuutus ja avoimien komentojen tila.",
      "acceptance": "Simulaatiossa vain yksi asema on kerrallaan valtuutettu komentamaan. Vastuu ja avoimet komennot täsmäytetään.",
      "role": "Lennonjohdon päällikkö",
      "status": "Arvioimatta",
      "evidence": null,
      "date": null
    }
  ],
  "exercises": [
    {
      "id": "H1",
      "title": "Katkennut kontakti",
      "controls": [
        "SAT-05",
        "SAT-06",
        "SAT-26",
        "SAT-27"
      ],
      "setup": "Kaksi tallennetta. Ensimmäinen on suunnitellusta katveesta, toisessa telemetria puuttuu varatun kontaktin aikana.",
      "decision": "Päivystäjä avaa tapauksen vain jälkimmäisestä. Lennonjohto arvioi varayhteyden ja täsmäyttää jonon.",
      "requiredEvidence": "Aikaleimat, perusteltu hälytyspäätös, aseman vastuunvaihto ja avoimien komentojen luettelo.",
      "result": null
    },
    {
      "id": "H2",
      "title": "Keskeneräinen avainvaihto",
      "controls": [
        "SAT-04",
        "SAT-19",
        "SAT-20",
        "SAT-21"
      ],
      "setup": "Simulaattorin maa- ja avaruussegmentit raportoivat eri avaintunnisteet siirtymäajan jälkeen.",
      "decision": "Lennonjohto keskeyttää kyseisen komentovirran ja käynnistää hyväksytyn palautusmenettelyn.",
      "requiredEvidence": "Uuden avaimen hyväksyntä, vanhan hylkäys ja lokista todennettava yhteyden jatkuvuus.",
      "result": null
    },
    {
      "id": "H3",
      "title": "Ajan epävarmuus",
      "controls": [
        "SAT-08",
        "SAT-22",
        "SAT-23",
        "SAT-24"
      ],
      "setup": "Testitallenteessa aikalähteet eroavat yli mission hyväksymän rajan ajoitetun tehtävän lähestyessä.",
      "decision": "Päivystäjä merkitsee ajan epävarmaksi. Lennonjohto arvioi riippuvat tehtävät ennen jatkolupaa.",
      "requiredEvidence": "Käytetty raja, havaintohetki, jonon tarkistus ja hyväksytty palautuspäätös.",
      "result": null
    },
    {
      "id": "H4",
      "title": "Virheellinen datatuote",
      "controls": [
        "SAT-16",
        "SAT-17",
        "SAT-18"
      ],
      "setup": "Testierän yksi tuote poikkeaa suojatusta tarkistustiedosta. Erän aiempi versio on jaettu testivastaanottajille.",
      "decision": "Datatuotanto pysäyttää jakelun, jäljittää vastaanottajat ja tuottaa korvaavan version.",
      "requiredEvidence": "Lähde-erä, vastaanottajalista, uuden tuotteen tarkistustulos sekä vanhan version peruutus.",
      "result": null
    }
  ],
  "references": [
    {
      "id": "SPARTA",
      "publisher": "The Aerospace Corporation",
      "scope": "Uhka- ja vastatoimimatriisi",
      "url": "https://sparta.aerospace.org/"
    },
    {
      "id": "SPACE-SHIELD",
      "publisher": "Euroopan avaruusjärjestö ESA",
      "scope": "Täydentävä viite avaruussegmentille ja yhteyksille.",
      "url": "https://spaceshield.esa.int/"
    },
    {
      "id": "NIST IR 8401",
      "publisher": "NIST",
      "scope": "Maasegmentin komentaminen ja ohjaus.",
      "url": "https://csrc.nist.gov/pubs/ir/8401/final"
    },
    {
      "id": "T1078",
      "publisher": "MITRE ATT&CK Enterprise",
      "scope": "Valid Accounts. Sovellettu lennonjohdon maajärjestelmiin.",
      "url": "https://attack.mitre.org/techniques/T1078/"
    },
    {
      "id": "EX-0001",
      "publisher": "SPARTA",
      "scope": "Replay. Aiemman viestin uudelleen hyväksyminen.",
      "url": "https://sparta.aerospace.org/technique/EX-0001"
    },
    {
      "id": "DE-0002",
      "publisher": "SPARTA",
      "scope": "Disrupt or Deceive Downlink. Telemetrian saatavuus tai luotettavuus.",
      "url": "https://sparta.aerospace.org/technique/DE-0002"
    },
    {
      "id": "CM0034",
      "publisher": "SPARTA",
      "scope": "Monitor Critical Telemetry Points. Vastatoimi.",
      "url": "https://sparta.aerospace.org/countermeasures/CM0034"
    },
    {
      "id": "CM0044",
      "publisher": "SPARTA",
      "scope": "Cyber-safe Mode. Vastatoimi.",
      "url": "https://sparta.aerospace.org/countermeasures/CM0044"
    },
    {
      "id": "IA-0006",
      "publisher": "SPARTA",
      "scope": "Compromise Hosted Payload. Tarkista soveltuvuus hyötykuorman rajapintaan.",
      "url": "https://sparta.aerospace.org/technique/IA-0006/"
    },
    {
      "id": "IA-0001",
      "publisher": "SPARTA",
      "scope": "Compromise Supply Chain.",
      "url": "https://sparta.aerospace.org/technique/IA-0001"
    },
    {
      "id": "T1195.002",
      "publisher": "MITRE ATT&CK Enterprise",
      "scope": "Compromise Software Supply Chain. Sovellettu ohjelmiston toimitusketjuun.",
      "url": "https://attack.mitre.org/techniques/T1195/002/"
    },
    {
      "id": "T1565.001",
      "publisher": "MITRE ATT&CK Enterprise",
      "scope": "Stored Data Manipulation. Sovellettu maassa tallennettuun tietoon.",
      "url": "https://attack.mitre.org/techniques/T1565/001/"
    },
    {
      "id": "SP 800-57 Pt. 1 Rev. 5",
      "publisher": "NIST",
      "scope": "Avainten elinkaaren yleisohje. SAT-19–21 ovat mission omia sovelluksia.",
      "url": "https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final"
    },
    {
      "id": "IR 8323 Rev. 1",
      "publisher": "NIST",
      "scope": "Paikannuksen, navigoinnin ja ajan palveluprofiili. SAT-22–24 käsittelevät ajan luotettavuutta.",
      "url": "https://csrc.nist.gov/pubs/ir/8323/r1/final"
    }
  ]
}
```
