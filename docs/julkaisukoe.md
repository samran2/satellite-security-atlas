# Julkaisukoe

Tiekarttapäivitykselle ajettiin kahdeksan yksikkötestiä ja 19 Chromium-selaintestiä. Aineistona olivat masterpromptin v0.2-lähtöaineisto, synteettinen testityökirja ja erilliset selainprofiilit. Englanninkieliselle Pages-käännökselle ajettiin lisäksi kaksi julkaisukoetta `/satellite-security-atlas/`-alihakemistossa.

| Hyväksymiskoe | Tulos | Näyttö |
| --- | --- | --- |
| Asennus ja tuotantokäännös | Läpäisty | `npm ci --ignore-scripts`, `npm test` ja `npm run build` suoritettiin myös puhtaassa hakemistossa. Selainkoe vahvisti, että SAT-04-polun resurssit tulivat paikalliselta palvelimelta. |
| Kattavuus ja eheys | Läpäisty | Lähtö-JSON on sama kuin masterpromptin liite. Testit kattavat 10 malliryhmää, kaikki palvelusolmut, 12 uhkatilannetta, 27 suojausta, 9 × 3 matriisia ja H1–H4-viitteitä. Tekniikkamatriisin SPARTA- ja ATT&CK-sovitukset sekä ESA:n selitetty tyhjä tila tarkistettiin selaimessa. |
| Valinta ja navigointi | Läpäisty | Antenni, vastaanotin, poikkeama ja SAT-04 avautuivat 3D:stä ja matriisista. Selaimen paluussa palautuivat kameran kohdistus, kortti ja suodatin. Testeissä käytettiin myös suoraa syvälinkkiä, hiiren osumavalintaa, hakua, leikkausta ja räjäytyskuvaa. Uuden eristetekstuurin lataus tarkistettiin 3D-selaintestissä. |
| Ohjattu demo | Läpäisty | Komentolinkistä pääsi vastaanottimen leikkaukseen, H2:n päätöspisteeseen ja SAT-04:n hyväksymisehtoon. Näppäimistö, kosketus, sivuhistoria, taustan tauko ja poistuminen tarkistettiin. Muokattu missio ilman tarvittavaa H2:ta avautui vapaaseen katseluun. |
| Arvio ja näyttö | Läpäisty | Pelkkä viite ei avannut todentamista. Erikseen vahvistettu hyväksyttävä uusintatesti muutti matriisin tilan. Jäännösriski pysyi käyttäjän arvioimassa arvossa. Yksikkötesti kattoi myös nollanimittäjän ja perustellun poissulun. |
| Tallennus ja korjausjono | Läpäisty | Puute, omistaja ja korjaustoimi säilyivät sivun päivityksestä. Uusintatesti säilytti alkuperäisen havainnon. Migraation ja virheellisen transaktion testeissä aiempi tieto säilyi. |
| XLSX ja JSON | Läpäisty | Testityökirjassa tarkistettiin käännetty rivijärjestys, alaviite, tuntematon viite, hyperlinkki, Excel-päiväys, kaksoistunnus, peruutus ja kaksoistuonti. Paikallinen arvio säilyi ristiriidassa. JSON-palautus uuteen selainprofiiliin palautti käyttäjän tiedot, ja erillinen missio voitiin lisätä määrittelytiedostolla. |
| Harjoitukset | Läpäisty | H1 erotti katveen puuttuvasta kontaktista. H2 pysähtyi päätökseen, antoi varhaisesta jatkamisesta palautetta, kelasi saman tilan ja tallensi muistion. H3 näytti ajan epävarmuuden. H4 jäljitti korvatun tuotteen. Harjoitus jätti SAT-04:n arvioinnin ennalleen. |
| Harjoitusraportti | Läpäisty selaintestissä | H2 vietiin englanniksi ja H4 suomeksi. Testit tarkistivat päätöksen, perustelun, valitut havainnot, jatkotoimet ja suojausviitteet sekä aiemman JSON-varmuuskopion yksittäisen muistion viennin. |
| Käytettävyys | Läpäisty testatuissa ympäristöissä | Chromium 1440 × 900 ja 390 × 844 sekä 720 × 450 / DPR 2, joka vastaa 200 %:n reflow-tarkistusta. Testeissä nuolinäppäimet, fokus, kosketus, vähennetty liike sekä WebGL:n puuttuminen ja palautus. Tilat esitetään tekstillä ja symboleilla. WebKit 27.2:n iPhone-emulaatiossa 390 × 844 toimi myös kosketusvalinta ja leikkauskuva. |
| Visuaalinen laatu | Läpäisty testatuissa ympäristöissä | SAR-paneelin reunat, saumat ja runkokiinnikkeet tarkistettiin valmistajan yleissiluetin rinnalla. Paneelilla ja vastaanottimella on omat lähikuvakulmat. Syvälinkit ja osavalinnat tarkistettiin Chromiumissa sekä WebKitin puhelinemulaatiossa. |
| Taustan liike | Läpäisty | Maan horisontti liikkuu automaattisesti. Tauko, käynnistys, valinnan säilyminen sivun päivityksestä ja käyttöjärjestelmän vähennetyn liikkeen asetus tarkistettiin selaimessa. |
| Fyysisten kohdelaitteiden mittaus | Osittain todennettu | Alla on M3-Macin tulos. Mac M1, erillinen toimistokannettava ja fyysinen iPhone Safari ovat avoimia. |

## Suorituskyky

### Tarkentuva Maa ja Echo-01:n paneelipinnat

Mittaus tehtiin 12.12.2026 Suomen aikaa Apple M3 -Macilla (8 Gt) paikallisesta tuotantokäännöksestä. Molemmat näkymät avattiin puhtaaseen Chromium 158 -istuntoon valmiiksi valitulla laatutasolla. Ensipiirto laskee siihen mennessä valmistuneiden vastausten siirtotavut. Tarkentunut näkymä sisältää lisäksi 4K-kartan, yövalot, merialuemaskin ja aloituskulmasta näkyvät laatutilan mukaiset 8K-palat. Kameraveto kesti kymmenen sekuntia kummassakin näkymässä. [Raakamittaus](suorituskyky-ultra-hq.json)

| Näkymä | Maan ensipiirto | Tarkentunut aloitusnäkymä | 8K-paloja | Mediaani | p95-kehys / p95-vetoviive |
| --- | ---: | ---: | ---: | ---: | ---: |
| Työpöytä 1440 × 900 · Automatic | 979 236 B | 2 975 470 B | 1 | 59,9 fps | 16,7 ms / 10,1 ms |
| Puhelinemulaatio 390 × 844 · Light | 978 936 B | 2 435 526 B | 0 | 59,9 fps | 16,7 ms / 27,2 ms |

Luvut koskevat mitattua aloituskulmaa. M1-Macin, toimistokannettavan ja fyysisen iPhonen hyväksymiskokeet ovat avoinna.

### Aiempi mittaus

`scripts/benchmark.mjs` mittaa 10 sekunnin kameravedon tuotantokäännöksessä. Raportti sisältää renderöityjen kehysten mediaanin, p95-kehysajan, vedon tapahtumasta renderöinnin palautumiseen kuluvan p95-ajan, p95-piirtokutsut ja kolmioiden määrän. Alkulatauksen tavut saadaan selaimen Resource Timing -merkinnöistä puhtaassa kontekstissa. Ensimmäisen näkymän siirtobudjetti on 5 MiB. [Raakamittaus](suorituskyky.json)

| Mittausympäristö | Tulos |
| --- | --- |
| Apple M3 / 8 Gt, Chromium 158, 1440 × 900, automaattinen laatu | 59,9 fps, p95-kehysaika 16,8 ms, vedon p95 10,4 ms, 43 piirtokutsua, 17 792 kolmiota ja 824 089 siirtotavua. |
| Sama laite, Chromiumin mobiiliemulaatio 390 × 844, kevyt laatu | 59,9 fps, p95-kehysaika 16,7 ms, vedon p95 27,6 ms, 43 piirtokutsua, 17 792 kolmiota ja 823 789 siirtotavua. |
