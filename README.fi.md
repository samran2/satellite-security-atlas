# Kiertorata

[Avaa englanninkielinen live-demo](https://samran2.github.io/satellite-security-atlas/) · [Riskikatsaus](https://samran2.github.io/satellite-security-atlas/?view=matrix&mode=review&lang=fi) · [Seuraa Echo-01:tä elokuvanäkymässä](https://samran2.github.io/satellite-security-atlas/?view=cinema&quality=ultra&lang=fi)

Kiertorata on kaksikielinen 3D-atlas kuvitteellisen tutkakaukokartoitusmission turvallisuuden arviointiin. Satelliitin ulkopinnan viitteenä on ICEYE Gen4:n valmistajakuva. Atlaksessa voi tarkastella mallin osia ja maa-asemia, tutkia uhkatilanteita matriisissa sekä harjoitella päätöksiä. Demossa on 33 suojausta, 14 uhkatilannetta ja harjoitukset H1–H4.

Aurinkokennojen suojalasi heijastaa valoa eri tavoin kuin paljas keskikaista. Tutka-antennin hienojakoinen kuvio erottuu lähikuvassa.

Demon satelliitti on **Echo-01**. Sarjan seuraavat nimet ovat Echo-02 ja Echo-03. Malli lentää 550 km:n ympyräradalla 7,59 km/s ja kiertää Maan noin 95,5 minuutissa. Maan horisontti liikkuu oletuksena. Näkymän alareunan taukopainike pysäyttää sen ja selain muistaa valinnan. Jos järjestelmä pyytää vähennettyä liikettä, tausta käynnistyy taukotilassa.

**Taivaankappaleet** näyttää Auringon, Kuun ja planeettojen suunnat Echo-01:stä katsottuna näytetyllä UTC-hetkellä. Maapallon peittämät kohteet on merkitty listaan. [Maanpinnan näkymässä](https://samran2.github.io/satellite-security-atlas/?view=sky&lang=fi) Echo-01 on heijastuva valopiste 30.4.2025 hämärätaivaalla. [Starlink-uusinta](https://samran2.github.io/satellite-security-atlas/?event=starlink&lang=fi) näyttää 16 ryhmän 15-18 satelliittia 31.10.2026 kello 16.32.45 UTC alkavassa minuutin otoksessa. Rataelementit ovat arkistosta, Echo-01:n havaintopaikka on simuloitu ja pisteiden kirkkaus on arvio. [Rata-arkisto](https://github.com/findstarlink/data/blob/0a10152e8c812b81262ddd3a15909a559a0f994b/sat-data.json) · [STARLINK-38458 SatelliteMapissa](https://satellitemap.space/sat/101240)

[Avaa Maa Ultra HQ -laadulla](https://samran2.github.io/satellite-security-atlas/?lang=fi&quality=ultra&kortti=0). Maaston yksityiskohdat perustuvat 21 600 × 10 800 pikselin [Blue Marble -maastokarttaan](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/) (Reto Stöckli, NASA Earth Observatory). Esikatselukuva tarkentuu ensin 4K-kartaksi. Leveässä näkymässä automaattinen laatu lataa laitetuen mukaan näkyvät pilvet ja värit 8K-kartasta sekä lähikuvissa enintään neljä tarkempaa maastopalaa kerrallaan. Pienellä näytöllä maasto voi tarkentua jo 4K-kartan päällä. **Ultra HQ** ottaa molemmat tarkkuustasot käyttöön myös pienellä näytöllä. Pilvialueet tulevat alkuperäisestä mosaiikista. Pilvien sisäinen rakenne perustuu [Terra-satelliitin kuvaan Tyynenmeren pilvistä](https://science.nasa.gov/earth/earth-observatory/open-and-closed-cells-over-the-pacific-87456/) (Jeff Schmaltz, NASA LANCE/EOSDIS Rapid Response). Pienet pilvimuodot, valaistus ja varjot ovat havainnollistavia. Avomerellä malli sijoittaa pääpilvikerroksen neljän kilometrin korkeuteen ja ohuen harson sen yläpuolelle. Pilvien huippuja valaisee ilmakehän läpi lyhyemmän matkan kulkenut auringonvalo. Kevyt tila laskee pilvien varjostuksen ilman lisäkuvaa. Horisontin väri riippuu Auringon suunnasta ja valon ilmakehässä kulkemasta matkasta. Pilvettömällä merellä auringonvalo välähtää, kun aaltojen heijastus osuu katselusuuntaan. Yöpuolen valot perustuvat vuoden 2016 satelliittihavaintoihin. Kartat perustuvat historiallisiin havaintoihin. [NASAn yövalokartat](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) · [Auringonnousu avaruusasemalta](https://science.nasa.gov/earth/earth-observatory/sunrise-from-the-station-152259/)

### ICEYE-satelliitit ja maapallon tutkiminen

[Avaa maapallo](https://samran2.github.io/satellite-security-atlas/?view=earth&lang=fi) ja valitse **ICEYE**. Selain hakee [CelesTrakin julkiset ratatiedot](https://celestrak.org/NORAD/elements/gp.php?NAME=ICEYE&FORMAT=JSON). Keskitä kuva valitsemalla satelliitti nimellä tai NORAD-numerolla. Maapallon taakse jäävät kohteet saa näkyviin kiertämällä maapalloa. Lukumäärä kertoo käytettävissä olevista ICEYE-radoista. Satelliittien toimintatilaa ei ole vahvistettu. [Satbeamsin ICEYE-luettelo](https://beta.satbeams.com/constellations/iceye) on mukana vertailua varten.

Selain laskee sijainnin ja korkeuden arvion joka sekunti UTC-ajan perusteella käyttäen satellite.js-kirjastoa ja SGP4-mallia. Ratatiedon aika kertoo laskennan lähtötietojen ajankohdan. Suoraa telemetriaa ei ole käytettävissä, ja ratamuutokset voivat heikentää tarkkuutta. Yli 72 tuntia vanhat ratatiedot suodatetaan pois. Tauko pysäyttää sijaintikellon ja jatkaminen palauttaa nykyhetkeen. Karttamerkit on suurennettu, ja ne jäävät pois PNG-kuvista.

Julkiset ratatiedot säilyvät laitteen välimuistissa. Uutta aineistoa haetaan onnistuneen latauksen jälkeen aikaisintaan kahden tunnin kuluttua ja virheen jälkeen aikaisintaan 15 minuutin kuluttua. Kameran sijaintia ei lähetetä. [CelesTrakin käyttöehdot](https://celestrak.org/usage-policy.php)

**Tutki** näyttää tähtäimen koordinaatit ja Auringon laskennallisen korkeuden. Pikavalinnoilla pääset Suomeen, Karibialle ja Tyynellemerelle. Kuvalähteen arvio perustuu alueen peittotietoihin. Yksittäisen pikselin lähde voi poiketa arviosta erityisesti pilvien ja kuva-alueiden reunoilla.

### NASAn kuvalähteet

[Kirjaston Menetelmät-osiossa](https://samran2.github.io/satellite-security-atlas/?view=library&shelf=methodology&lang=fi) on linkki [Terra MODIS -vertailukuvaan Ruotsista 5.6.2024](https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=MODIS_Terra_CorrectedReflectance_TrueColor&STYLES=&CRS=EPSG:4326&BBOX=57.99,11.58,61.99,19.58&WIDTH=768&HEIGHT=768&FORMAT=image/jpeg&TIME=2024-06-05). Kiitämme NASAn [Global Imagery Browse Services -palvelua (GIBS)](https://nasa-gibs.github.io/gibs-api-docs/) vertailukuvasta. Palvelu kuuluu NASAn Earth Science Data and Information System -järjestelmään (ESDIS). Kuva avautuu vain linkistä. Oletusnäkymä käyttää arkistoituja NASA-kuvia ja mallintaa pilvien varjostuksen.

**Maan asetukset → NOAA · GOES + VIIRS** avaa yhteyden NASAn GIBS-palveluun tässä näkymässä. Näkyvissä oleva välilehti tarkistaa kymmenen minuutin välein, onko läntiseltä pallonpuoliskolta uusia GOES East- ja West -satelliittien [GeoColor-kuvia (CIRA/NOAA)](https://www.star.nesdis.noaa.gov/GOES/conus_band.php?band=GEOCOLOR&dim=0&length=60&sat=G18). Maailmanlaajuinen kerros kattaa myös Suomen. Demo tarkistaa uudet NOAA-20-satelliitin VIIRS-kuvat tunnin välein ja täydentää niiden väliset aukot edellisen UTC-vuorokauden kuvalla. Asetuksissa näkyvät havaintoajat ja mosaiikin päiväys erikseen. Kuvien käsittelyssä voi olla viivettä. Blue Marble täydentää aukot. Valaistus ja pilvien korkeuserot on mallinnettu. Kuvat haetaan koko maapallolle ilman sijaintitietoa, kirjautumista tai API-avainta. Blue Marblen valinta pysäyttää päivitykset.

[Avaa maapallo](https://samran2.github.io/satellite-security-atlas/?view=earth&quality=ultra&lang=fi) ja valitse **Maan asetukset → NOAA · GOES + VIIRS**. Sulje asetukset ja paina **Vertaa**. Vedä jakajaa tai käytä nuolinäppäimiä. Vasemmalla näkyy 4K-arkistokuva ja oikealla päivittyvä havaintokuva. Kamera ja valaistus ovat molemmille yhteiset. **Valmis** palauttaa koko havaintonäkymän. PNG-tallenteessa ei näy jakajaa. Havaintojen reunat sulautuvat pohjakuvaan. Jos GOES-kuva on tyhjä, demo tarkistaa enintään neljä julkaistua havaintoa. Asetukset ilmoittavat yli tunnin ikäisestä GOES-kuvasta. [Kuvien tekijät ja lisenssit](public/kolmannen-osapuolen-lisenssit.txt)

## Riskikatsaus

Avaa [Matriisi → Riskikatsaus](https://samran2.github.io/satellite-security-atlas/?view=matrix&mode=review&lang=fi). Vertaa 14 riskitilanteen ehkäisyä, havaitsemista ja palautumista. Valitse rivi nähdäksesi vaikutuksen missioon, lähteen ja harjoituskysymyksen. Suojaustunnusta painamalla näet tarkistuksen vastuuroolin ja hyväksymisehdot.

- [Valitse SAT-14](https://samran2.github.io/satellite-security-atlas/?view=matrix&mode=review&tilanne=unapproved-boot&suojaus=SAT-14&lang=fi) ja avaa **Mitä jos SAT-14 todennetaan?** Tyhjässä työtilassa avoimet tarkistukset vähenisivät käynnistyksessä neljästä kolmeen ja ohjelmiston julkaisussa kolmesta kahteen. Sama suojaus liittyy kumpaankin tilanteeseen, joten koko mission luku muuttuisi 33:sta 32:een. Esikatselu ei muuta tallennuksia eikä riskipisteitä.
- [Tutki palvelukatkoa](https://samran2.github.io/satellite-security-atlas/?view=matrix&mode=review&tilanne=space-interference&lang=fi) ja [Viasatin KA-SAT-raporttia](https://www.viasat.com/perspectives/corporate/2022/ka-sat-network-cyber-attack-overview/). Mieti, millä havainnolla erottaisit päätelaitteen vian radiohäiriöstä.
- [Avaa lähiohitusvaroitus](https://samran2.github.io/satellite-security-atlas/?view=matrix&mode=review&tilanne=debris-conjunction&lang=fi) ja vertaa sitä [NASA CARAn kuvaukseen törmäysriskistä](https://www.nasa.gov/cara/step-2-close-approach-risk-assessment/). Raja-arvot kuvaavat NASAn käytäntöä. Harjoituksen riskipisteistä ei voi päätellä törmäystodennäköisyyttä eikä ratamuutoksen tarvetta.

**Käsittelyjärjestys** perustuu viimeksi tallennettuihin jäännösriskeihin. Ensin näytetään pistemäärät 10–25 suurimmasta alkaen. Tasatilanteissa ja muissa tapauksissa järjestyksen ratkaisevat kirjattujen puutteiden määrä, todentamattomien yhteisten suojausten määrä ja viimeiseksi luettelojärjestys. Rivin tarkistusehdotuksessa etusijalla ovat puutteet ja useaan tilanteeseen vaikuttavat suojaukset. Puuttuva arvio jää tyhjäksi. Todennettuja ja pois rajattuja suojauksia ei lasketa avoimiin tarkistuksiin. Kokonaismäärissä kukin suojaus lasketaan kerran suodattimista riippumatta.

Kaikki 14 [**lähdekuvausta**](src/data/fieldNotes.ts) tarkistettiin 25.12.2026. Tapaus tai julkaisu antaa taustaa. Kysymykset ja käsittelyjärjestys on suunniteltu Echo-01-harjoitukseen. Suojauksen toiminta todennetaan erillisellä näytöllä. **Tulosta tilanne** avaa selaimen tulostuksen. **Koko raportti** lataa tekstiyhteenvedon kaikista tilanteista ilman arviointimuistiinpanoja, näyttötiedostoja tai arvioijien nimiä. Tarkista mission omat kuvaukset ennen jakamista.

## Mitigointi

Avaa [Matriisi → Mitigointi](https://samran2.github.io/satellite-security-atlas/?view=matrix&mode=mitigations&lang=fi) ja valitse yksi 14 riskitilanteesta.

1. Lue **Tee ensin** ja **Ennen kuin jatkat**. Näet heti, mitä tilanteessa tehdään ja millä ehdoilla harjoitusta voi jatkaa.
2. Katso kohdasta **Tarkistukset ja vastuut**, kuka vastaa kustakin suojauksesta. Avaa rivi, niin näet, miten suojaus todennetaan. Kirjaa näyttö painikkeella **Arvioi**.
3. Pohdi kysymystä **Mikä riski jää jäljelle?** ja päivitä arvio tarvittaessa painikkeella **Arvioi riski**.

Laskuri kertoo, kuinka moni tilanteeseen soveltuvista suojauksista on todennettu. Ohjeen lukeminen ei muuta arviointeja.

Ohjeet on laadittu tätä harjoitusta varten. Lähdemerkinnät erottavat tarkistetut sovitukset luonnoksista. Tuoduissa missioissa käytetään niiden omia havaintoja, suojauksia ja hyväksymisehtoja. [Esimerkki maa-aseman vastuunvaihdosta](https://samran2.github.io/satellite-security-atlas/?view=matrix&mode=mitigations&tilanne=handover-gap&lang=fi)

## Lähettäisitkö seuraavan komennon?

[Aloita Viimeinen komento](https://samran2.github.io/satellite-security-atlas/?story=H2&lang=fi). Frost Valley ja Echo-01 ilmoittavat eri avaintunnisteet suunnitellun vaihdon jälkeen. Vertaa tapahtuma- ja vastaanottoaikoja, paikanna lähde 3D-mallissa ja tee päätös. Tarinan kello seuraa valitun havainnon UTC-aikaa. Toisto pysähtyy päätöstä varten.

- [Kadonnut signaali](https://samran2.github.io/satellite-security-atlas/?story=H1&lang=fi) käsittelee kahden telemetriakatkoksen eroa.
- [Sekunneista kiinni](https://samran2.github.io/satellite-security-atlas/?story=H3&lang=fi) näyttää, miten ajan epävarmuus vaikuttaa jonossa olevaan kuvaukseen.
- [Kuva vailla varmistusta](https://samran2.github.io/satellite-security-atlas/?story=H4&lang=fi) seuraa tuotetta prosessoinnista vastaanottajille.

Valitse havainnon kohdalta **Lisää koosteeseen**, kirjaa päätöksesi perustelu ja tallenna harjoitusmuistio. **Avaa missiokooste** tuo esiin tulostettavan yhteenvedon ja teknisen liitteen. Voit ladata raportin myös Markdown-muodossa. Muistiot säilyvät selaimessa. Varmuuskopioi työtila aineiston hallinnasta.

### Turvallisuuskirjasto

Kirjastossa on [33 suojausta](https://samran2.github.io/satellite-security-atlas/?view=library&shelf=controls&lang=fi), [14 riskiä](https://samran2.github.io/satellite-security-atlas/?view=library&shelf=risks&lang=fi) ja [19 yhteyttä](https://samran2.github.io/satellite-security-atlas/?view=library&shelf=links&lang=fi). [Menetelmät ja lähteet](https://samran2.github.io/satellite-security-atlas/?view=library&shelf=methodology&lang=fi) erottaa simuloidut, lasketut ja historialliset tiedot. Julkaisu 2026.12 sisältää 14 tarkistettua lähdesovitusta ja kahdeksan perusteltua luonnosta. Sovitukset ovat paikallisia tulkintoja. H2:ssa tunnistevertailu (SAT-20), palautuminen (SAT-21) ja komennon tuoreus (SAT-04) vaativat erillistä näyttöä.

## Kiertoradan riskit

- [Tutki epäiltyä yhteyshäiriötä](https://samran2.github.io/satellite-security-atlas/?tilanne=space-interference&lang=fi). Tarkastele antennia ja vertaa mission lokia riippumattoman seurannan havaintoihin. Toisen satelliitin tahallinen häirintä on yksi mahdollinen selitys.
- [Arvioi avaruusromun lähiohitusta](https://samran2.github.io/satellite-security-atlas/?tilanne=debris-conjunction&lang=fi). Seuraa, miten uusi havainto tarkentaa romun sijaintiarviota kuvitteellisessa tapauksessa. Tarkastele osuman mahdollisia vaikutuksia rungolle, aurinkopaneeleille ja asennonhallinnalle. Voit kirjata oman arviosi vaikutuksesta missioon.

## Käynnistys

Käytä Node.js 24:ää ja npm:ää. Asennuksen jälkeen sovellus toimii paikallisilla resursseilla selaimessa.

```sh
npm ci --ignore-scripts
npm run dev
```

Avaa Viten ilmoittama osoite, oletuksena [http://127.0.0.1:5173](http://127.0.0.1:5173). Kehitys- ja esikatselupalvelimet käyttävät eri portteja. Selaimen arvioinnit tallentuvat sen osoitteen ja profiilin yhteyteen, jossa ne on kirjattu. Siirrä työtilasi toiseen osoitteeseen **Aineisto**-näkymän JSON-varmuuskopiolla.

```sh
npm run build
npm run preview
```

## Maa-asemat

Avaa [Frost Valley](https://samran2.github.io/satellite-security-atlas/?view=stations&station=north&lang=fi), [Atlantic Cape](https://samran2.github.io/satellite-security-atlas/?view=stations&station=coast&lang=fi) tai [Copper Ridge](https://samran2.github.io/satellite-security-atlas/?view=stations&station=ridge&lang=fi). Jokaisella kuvitteellisella asemalla 13-metrinen antenni seuraa omaa esimerkkiylilentoaan. Kierrä vetämällä tai nuolinäppäimillä. Lähennä ja loitonna plus- ja miinusnäppäimillä. Home palauttaa yleiskuvan. Voit pysäyttää ylilennon tai siirtää sen ajankohtaa liukusäätimellä.

Valitse numero mallista tai **Aseman riskit** -luettelosta. Näet havainnon, mahdollisen vaikutuksen ja tarkistettavan näytön. Echo-01:ssä SAT-linkki avaa suojauksen ja **Arvioi liittyvä riski** avaa mission yhteisen uhkatilanteen arvioitavaksi. Esimerkit ovat kuvitteellisia.

## Elokuvanäkymä

Molempien näkymien kamerapainikkeella **Tallenna kuva** saat PNG-kuvan ilman ohjaimia. Valitse **8K** (7 680 × 4 320) tai **16K** (15 360 × 8 640). Pystynäytöllä mitat vaihtavat paikkaa. Kamera rajaa kuvan kuvasuhteeseen 16∶9 tai 9∶16, ja simulaatio pysähtyy laskennan ajaksi. **Peruuta** palauttaa aiemman toistotilan.

Ultra HQ mukautuu näyttöön. Se käyttää enintään kaksinkertaista pikselitiheyttä ja tukee sopivalla laitteistolla enintään 8K:n kuvakokoa. 16K on käytettävissä vain yksittäiskuville. Geometria ja valaistus lasketaan valitulla tarkkuudella. Pilvien ja värien lähdekuvassa on 8 192 × 4 096 pikseliä koko maapallolle. Maaston hienot yksityiskohdat tulevat 21 600 × 10 800 pikselin kartasta.

[Koko maapallo](https://samran2.github.io/satellite-security-atlas/?view=earth&quality=ultra&lang=fi) näkyy virtuaalikamerasta 34 000 km:n korkeudelta. Avaa näkymä valitsemalla **Maa**, kierrä kuvaa vetämällä ja lähennä nipistämällä tai hiiren rullalla. Palaa seurantalentoon valitsemalla **Echo-01**. Kummassakin näkymässä kello käy samaa tahtia. Koko maapallon näkymä avautuu päivän puolelta, joten näkyvät mantereet riippuvat kellonajasta. Merten, pilvien ja ilmakehän vertailukuvana käytettiin [Apollo 17:n valokuvaa AS17-148-22727](https://images.nasa.gov/details/as17-148-22727).

Valitse **Elokuvanäkymä** taivaankappalevalikon vierestä. Ohjaimet häviävät kolmen sekunnin kuluttua ja ilmestyvät uudelleen hiirtä liikuttamalla tai näyttöä napauttamalla. Vedä kuvaa, kun haluat itse ohjata kameraa. **Seuraa satelliittia** palauttaa seurannan. **Pysäytä liike** pysäyttää sekä lennon että kameran. Palaa atlakseen Esc-näppäimellä tai sulkemispainikkeella.

Lämpöeristeen poimut heijastavat valoa katselusuunnan mukaan. Maasta heijastuva valo himmenee, kun aurinkoinen maanpinta katoaa satelliitin horisontin taakse. Pilvien yksityiskohdat NASAn kuvan erotuskyvyn alapuolella on simuloitu. Satelliitin asento on havainnollinen ja pintamateriaalien ominaisuudet perustuvat kuva-arvioihin.

Kun Echo-01 lentää Maan varjoon, kameran valotus muuttuu vähitellen. Yöhorisontissa näkyy himmeä [ilmahehku](https://science.nasa.gov/earth/earth-observatory/waves-in-airglow-79817/). Tähtien sijainnit perustuvat 925 tähden otokseen [HYG-luettelosta](https://github.com/astronexus/HYG-Database). Tähtien kirkkaus, rungon yövalaistus ja ilmahehkun voimakkuus ovat arvioita.

## Viiden minuutin demo

**Aloita ohjattu demo** vie komentolinkistä vastaanottimen leikkaukseen ja H2:n päätöspisteeseen. Valitse hyväksytyn päätöksen jälkeen **Tarkista tulokset ja kirjoita raportti**. Voit tarkistaa SAT-04:n hyväksymisehdon ja palata samaan luonnokseen painikkeella **Palaa H2-harjoitukseen**. Tallenna muistio ennen kierroksen päättämistä tai sivun päivittämistä.

Uusi raportti säilyttää mission nimen, aineistoversion, harjoituksen otsikon, päätöskysymyksen ja suojausten nimet sellaisina kuin ne olivat tallennushetkellä. Aiemmissa raporteissa kerrotaan, jos nimet haetaan nykyisestä aineistosta. Tuonti hylkää saman ajon sisällä toistuvat tapahtumatunnukset ja toiseen harjoitukseen kuuluvat tapahtumat.

1. Valitse antennin 3D-nimilappu **Komentolinkki** ja avaa **Komentovastaanotin** leikkauskuvassa. Kierrä kohdetta vetämällä tai nuolinäppäimillä 3D-näkymän ollessa fokuksessa.
2. Avaa **Aiemman komennon toistuminen**, valitse **SAT-04** ja lue tuoreustarkistuksen hyväksymisehto. Avaa suojausmatriisi ja palaa **Näytä 3D:ssä** -toiminnolla tai selaimen Takaisin-painikkeella.
3. Avaa **Harjoitukset → H2 Keskeneräinen avainvaihto**. Käytä näkymän alareunan aikajanaa. Vertaile molempien päiden havaintoja ja kirjaa päätös sekä perustelu. Tallenna harjoitusmuistio. Avaa tallennettu muistio ja lataa yksittäisen ajon Markdown-raportti.
4. Avaa **Arvioinnit**, valitse SAT-04 ja kirjaa kuvitteellinen puute. Lisää korjausjonoon havainto, omistaja ja korjaustoimi. Selaimen päivitys säilyttää tiedot.
5. Kirjaa korjaustoimelle uusintatesti. **Avaa arviointi uusintatestistä** täyttää arviointilomakkeen näyttötiedot. Tallenna arvio ja vahvista todentaminen erillisessä toiminnossa, jos hyväksymisehto täyttyy. Tarkista SAT-04:n tila ja kattavuus matriisista.

Avaa [tietokoneen mittaus](https://samran2.github.io/satellite-security-atlas/?device-test=1&lang=fi) tai [puhelimen kevyt mittaus](https://samran2.github.io/satellite-security-atlas/?device-test=1&quality=light&lang=fi). Odota kartan tarkentumista, valmistele mittaus ja vedä satelliittia kymmenen sekuntia. Voit tallentaa tuloksen JSON-tiedostona.

## Testit

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run test:perf -- docs/suorituskyky.json
```

Jos käytät asennettua Google Chromea, aseta `PLAYWRIGHT_CHROME_CHANNEL=chrome` selain- ja suorituskykykomentojen eteen. Käytä Playwrightin testien kanssa samaa tuotantokäännöstä. Testisovellus käyttää porttia 4173 ja mittaus porttia 4175. Sulje mahdollinen aiempi esikatselu tai varmista, että se palvelee samaa käännöstä.

- [Julkaisukokeet, mittaukset ja kuvakaappaukset](docs/julkaisukoe.md)
- [Arkkitehtuuri, mallin muokkaus ja uuden mission lisääminen](docs/arkkitehtuuri.md)
- [XLSX-tuonti, lähteet ja mallin aineistot](docs/aineisto.md)
- [Kolmannen osapuolen lisenssit](public/kolmannen-osapuolen-lisenssit.txt)

## Käyttöehdot

© 2026 [samran2](https://github.com/samran2). [Orbit Atlas Public Demo License](LICENSE) sallii demon katselun, käytön ja sen vientitiedostojen rajatun käytön. Muut oikeudet alkuperäiseen koodiin, malleihin, käyttöliittymään, harjoituksiin ja ohjeisiin pidätetään lisenssin mukaisesti. Repositorio on julkinen. Kyseessä ei ole avoimen lähdekoodin lisenssi. [Kolmansien osapuolten lisenssit](public/kolmannen-osapuolen-lisenssit.txt) pysyvät voimassa.
- [Masterprompti](Satelliitti_3D_Codex_master_prompt_FI.md)
