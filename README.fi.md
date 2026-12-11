# Kiertorata

[Avaa englanninkielinen live-demo](https://samran2.github.io/satellite-security-atlas/)

Kiertorata on kaksikielinen 3D-atlas kuvitteellisen tutkakaukokartoitusmission turvallisuuden arviointiin. Satelliitin ulkopinnan viitteenä on ICEYE Gen4:n valmistajakuva. Atlaksessa voi tarkastella mallin osia ja maa-asemia, tutkia uhkatilanteita matriisissa sekä harjoitella päätöksiä. Demossa on 33 suojausta, 14 uhkatilannetta ja harjoitukset H1–H4.

Aurinkokennojen suojalasi heijastaa valoa eri tavoin kuin paljas keskikaista. Tutka-antennin hienojakoinen kuvio erottuu lähikuvassa.

Demon satelliitti on **Echo-01**. Sarjan seuraavat nimet ovat Echo-02 ja Echo-03. Malli lentää 550 km:n ympyräradalla 7,59 km/s ja kiertää Maan noin 95,5 minuutissa. Maan horisontti liikkuu oletuksena. Näkymän alareunan taukopainike pysäyttää sen ja selain muistaa valinnan. Jos järjestelmä pyytää vähennettyä liikettä, tausta käynnistyy taukotilassa.

**Taivaankappaleet** näyttää Auringon, Kuun ja planeettojen suunnat Echo-01:stä katsottuna näytetyllä UTC-hetkellä. Maapallon peittämät kohteet on merkitty listaan. [Maanpinnan näkymässä](https://samran2.github.io/satellite-security-atlas/?view=sky&lang=fi) Echo-01 on heijastuva valopiste 30.4.2025 hämärätaivaalla. [Starlink-uusinta](https://samran2.github.io/satellite-security-atlas/?event=starlink&lang=fi) näyttää 16 ryhmän 15-18 satelliittia 31.10.2026 kello 16.32.45 UTC alkavassa minuutin otoksessa. Rataelementit ovat arkistosta, Echo-01:n havaintopaikka on simuloitu ja pisteiden kirkkaus on arvio. [Rata-arkisto](https://github.com/findstarlink/data/blob/0a10152e8c812b81262ddd3a15909a559a0f994b/sat-data.json) · [STARLINK-38458 SatelliteMapissa](https://satellitemap.space/sat/101240)

[Avaa Maa Ultra HQ -laadulla](https://samran2.github.io/satellite-security-atlas/?lang=fi&quality=ultra&kortti=0). Päiväpuolen pilvet, rannikot ja maasto perustuvat NASAn alkuperäiseen 8 192 × 4 096 pikselin kuvaan. Ensimmäinen näkymä käyttää samasta NASA-kuvasta tehtyä pientä karttaa. Se tarkentuu lennon aikana 4K-kartalla ja näkyvien alueiden yksityiskohdilla. Leveässä näkymässä automaattinen laatu lataa näkyvät 8K-alueet laitetuen mukaan. **Ultra HQ** ottaa saman tarkkuuden käyttöön myös pienemmissä näkymissä. Horisontin väri riippuu Auringon suunnasta ja valon ilmakehässä kulkemasta matkasta. Pilvettömällä merellä auringonvalo välähtää, kun aaltojen heijastus osuu katselusuuntaan. Yöpuolen valot perustuvat vuoden 2016 satelliittihavaintoihin. Molemmat kartat ovat historiallisia. [NASAn yövalokartat](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) · [Auringonnousu avaruusasemalta](https://science.nasa.gov/earth/earth-observatory/sunrise-from-the-station-152259/)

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

## Viiden minuutin demo

**Aloita ohjattu demo** vie komentolinkistä vastaanottimen leikkaukseen ja H2:n päätöspisteeseen. Näytön hyväksymisehto löytyy SAT-04-kortista.

1. Valitse antennin 3D-nimilappu **Komentolinkki** ja avaa **Komentovastaanotin** leikkauskuvassa. Kierrä kohdetta vetämällä tai nuolinäppäimillä 3D-näkymän ollessa fokuksessa.
2. Avaa **Aiemman komennon toistuminen**, valitse **SAT-04** ja lue tuoreustarkistuksen hyväksymisehto. Avaa suojausmatriisi ja palaa **Näytä 3D:ssä** -toiminnolla tai selaimen Takaisin-painikkeella.
3. Avaa **Harjoitukset → H2 Keskeneräinen avainvaihto**. Käytä näkymän alareunan aikajanaa. Vertaile molempien päiden havaintoja ja kirjaa päätös sekä perustelu. Tallenna harjoitusmuistio. Avaa tallennettu muistio ja lataa yksittäisen ajon Markdown-raportti.
4. Avaa **Arvioinnit**, valitse SAT-04 ja kirjaa kuvitteellinen puute. Lisää korjausjonoon havainto, omistaja ja korjaustoimi. Selaimen päivitys säilyttää tiedot.
5. Kirjaa korjaustoimelle uusintatesti. **Avaa arviointi uusintatestistä** täyttää arviointilomakkeen näyttötiedot. Tallenna arvio ja vahvista todentaminen erillisessä toiminnossa, jos hyväksymisehto täyttyy. Tarkista SAT-04:n tila ja kattavuus matriisista.

[Laitemittauksessa](https://samran2.github.io/satellite-security-atlas/?device-test=1&lang=fi) voit mitata kymmenen sekunnin kameravedon selaimessa ja tallentaa tuloksen JSON-tiedostona.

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
- [Masterprompti](Satelliitti_3D_Codex_master_prompt_FI.md)
