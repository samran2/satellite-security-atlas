# Aineisto ja lähteet

## Tuettava XLSX-rakenne

Lähtömallina on testityökirja [kiertorata-v0.2-testi.xlsx](../tests/fixtures/kiertorata-v0.2-testi.xlsx). Se muodostetaan masterpromptin JSONista komennolla `node scripts/make-xlsx-fixture.mjs`. Testirivit ovat kuvitteellisia. Arviointivälilehden rivit on järjestetty laskevasti, jotta tuonti ei riipu järjestyksestä.

| Välilehti | Testityökirjan otsikot |
| --- | --- |
| Arviointi | Tunnus, Suojaus, Osa-alue, Tehtävä, Lähdeviite, Suunnittelu, Havainnot, Hyväksymisehto, Vastuurooli, Tila, Näyttöviite, Arviointipäivä |
| Lähteet | Tunniste, Julkaisija, Soveltamisala, Linkki |
| Harjoitukset | Tunnus, Harjoitus, Suojaukset, Alkutila, Päätös, Vaadittu näyttö, Tulos |
| Korjausjono | Korjaustunnus, Suojaus, Alkuperäinen havainto, Korjaustoimi, Omistaja, Määräpäivä, Tila |

Otsikoita haetaan nimen perusteella. Esimerkiksi **Suojaustunniste**, **Hallintakeino**, **Puolustustehtävä**, **Hyväksymiskriteeri**, **Arviointitila** ja **Arviointipvm** ovat tuettuja aliaksia. Arviointivälilehden rivi 7 ja sarakkeet B–M vastaavat testiversiota. **Matriisi** ja sarake N ovat johdettuja tietoja. Sarake N, makro-osat ja kaavasolujen tulokset jätetään sovelluksen arviointien ulkopuolelle.

Tunnisteet yhdistävät välilehdet. `SAT-04, 19, 20, 21` laajennetaan yksittäisiksi tunnisteiksi. `IA-0006¹` säilyy näytettävänä alkuperäisarvona ja `IA-0006` toimii hakuavaimena. Excel-päivä lasketaan työkirjan 1900- tai 1904-kalenterista kalenteripäiväksi. Tuntematon lähdeviite jää tarkistettavaksi. Arvioinnit tuodaan historiatiedoiksi. Vahvistettu paikallinen todentaminen kulkee sovelluksen arviointipolun kautta.

Tuonti sallii enintään 6 MiB:n tiedoston ja XLSX-paketissa enintään 32 MiB purettua aineistoa. ZIP-osien koko ja tarkistussumma tarkastetaan. Virheellinen tiedosto, kahdentunut tunniste tai hyväksymättä jätetty tuonti säilyttää paikallisen työtilan. Lähdelinkki esitetään toimivana HTTPS-osoitteena, kun sen osoitemuoto on kelvollinen. Muu arvo näytetään tekstinä tarkistettavaksi.

## Lähdekehykset

- SPARTA-valikoima kattaa julkaistut EX-0001-, DE-0002- ja IA-0001-taktiikkasuhteet paikallisissa sovituksissa. IA-0006:n virallinen tunniste on tarkistettu. Sen soveltaminen integroituun hyötykuormaan on luonnos. CM0034 ja CM0044 näkyvät vastatoimina. [SPARTA](https://sparta.aerospace.org/) · [EX-0001 ja Execution](https://sparta.aerospace.org/resources/OTR-2024-00993_SPARTA_DefCon2024.pdf#page=17) · [DE-0002](https://sparta.aerospace.org/technique/DE-0002) · [IA-0001](https://sparta.aerospace.org/technique/IA-0001/) · [IA-0006](https://sparta.aerospace.org/technique/IA-0006/)
- MITRE ATT&CK Enterprisen T1078, T1195.002 ja T1565.001 koskevat tässä demossa maajärjestelmiä. Monitaktiikkainen T1078 näkyy samoilla tunnisteilla julkaisijan taktiikoissa. [T1078](https://attack.mitre.org/techniques/T1078/) · [T1195.002](https://attack.mitre.org/techniques/T1195/002/) · [T1565.001](https://attack.mitre.org/techniques/T1565/001/)
- ESA SPACE-SHIELD on avaruus- ja linkkisegmentin viitekehys. Demomission valmiissa aineistossa ei ole vahvistettua paikallista ESA-tekniikkasovitusta. [ESA SPACE-SHIELD](https://spaceshield.esa.int/)
- Maasegmentin, avainhallinnan ja ajan luotettavuuden viitteet ovat ohjeita. Liitteen julkaisueditiot tehdään näkyviksi tiedoissa. [NIST IR 8401](https://doi.org/10.6028/NIST.IR.8401) · [NIST SP 800-57 Part 1 Rev. 5](https://doi.org/10.6028/NIST.SP.800-57pt1r5) · [NIST IR 8323 Rev. 1](https://doi.org/10.6028/NIST.IR.8323r1)

Sivut tarkistettiin 9.12.2026. Julkaisijan tieto, paikallinen sovitus ja käyttäjän arviointi näkyvät omissa kentissään. Virallisiin taktiikkasuhteisiin käytetään tarkistettua lähdevalikoimaa. Tuodut uudet viitteet näkyvät tarkistettavina, kunnes lähdevalikoima on päivitetty.

## Malli ja muut assetit

| Assetti | Alkuperä ja käyttö |
| --- | --- |
| Satelliitti ja palvelusolmut | Tähän projektiin mallinnettu proseduraalinen geometria. Muokattava lähde hakemistossa `src/scene/`. |
| Aurinkokennot ja koneistetut pinnat | Projektille kirjoitetut CanvasTexture-generaattorit tiedostossa `src/scene/materials.ts`. |
| Monikerroseristeen pinta | [thermal-blanket.jpg](../src/scene/thermal-blanket.jpg) on OpenAI ImageGenillä tätä mallia varten luotu tekstuuri. Selain lataa sen paikallisesti 768 × 768 JPEG-kuvana. |
| Maan horisontti | [public/media/orbit-dawn.jpg](../public/media/orbit-dawn.jpg) on OpenAI ImageGenillä tätä demoa varten luotu 1536 × 1024 auringonnousukuva. Kuva toimii staattisena varataustana. Liikkuva Maa piirretään 550 km:n korkeudelta NASA:n [Blue Marble -mosaiikista](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/) palloprojektiolla. [Aiempi taustaversio](../public/media/earth-limb.jpg) säilyy projektissa. |
| Maaston yksityiskohdat | [Blue Marble Next Generation with Topography](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/), elokuu 2004. Reto Stöckli, NASA Earth Observatory. [Alkuperäinen JPEG](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography/august/world.topo.200408.3x21600x10800.jpg) kattaa koko maapallon 21 600 × 10 800 pikselillä. [Aluepalat](../public/media/terrain/) täydentävät pilvellistä mosaiikkia maaston ja rannikoiden hienoilla sävyeroilla. |
| Merenpinnan heijastus | 2048 × 1024 pikselin [merialuemaski](../public/media/earth-water-mask.webp) on rasteroitu Natural Earthin valtameripolygoneista. Malli laskee Auringon peiliheijastuksen suunnan ja käyttää aaltojen kaltevuusjakaumaan vakiona 5 m/s:n tuulta. Mosaiikin vaaleat pilvi- ja jääalueet vaimentavat kiiltoa. [Natural Earthin valtameriaineisto](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-ocean/) · [Käyttöehdot](https://www.naturalearthdata.com/about/terms-of-use/) · [NASAn havainto merikiillosta](https://science.nasa.gov/earth/earth-observatory/the-subtleties-of-sunglint-151456/) |
| Inter ja IBM Plex Mono | Paikalliset fontit. SIL Open Font License 1.1. |
| Lucide-kuvakkeet | Paikallisesti paketoitu kuvakevalikoima. Mukana projektin ISC- ja Feather-alkuperäisten osien MIT-ehdot. |

Käyttöliittymän mukana jaettavien riippuvuuksien lisenssitekstit ovat [kolmannen osapuolen lisenssitiedostossa](../public/kolmannen-osapuolen-lisenssit.txt). Julkaisijan verkkosisällön käyttöehtoja sovelletaan ulkoisiin lähteisiin. Sovelluksen kuvaukset on kirjoitettu omilla sanoilla.

Echo-01:n ulkomallin viitteinä ovat ICEYE Gen4:n maaliskuun 2025 esittelykuva ja syyskuun 2025 valmistajarenderöinti. Niissä näkyvät pitkä lohkottu SAR-tutka-antenni, viisiosainen aurinkopaneelirivistö, kompakti runko ja ohut masto. Esittelykuvasta tarkennettiin aurinkopaneelien aukot, saranat ja kennopinnan keskijako sekä SAR-antennin hienojakoinen pinta. Aurinkopaneeliston uloimman lohkon keskikaista kulkee kuvassa poikittain muihin verrattuna. Kennopintojen ja keskikaistan kiilto sekä tutkapinnan hienokuvio on sovitettu kuvien ulkonäköön. Piirtomittasuhteet perustuvat kuviin. Sisäosat, maston rooli komentolinkkinä, maasegmentti ja harjoitukset ovat kuvitteellisia. Sovellus piirtää oman 3D-geometriansa. [ICEYEn esittelykuva](https://www.iceye.com/hubfs/Press_Releases/ICEYE%20Gen4%20showroom%20947x570.jpg) · [ICEYEn Gen4-julkaisu ja renderöinti](https://www.iceye.com/newsroom/press-releases/iceye-launches-high-performance-gen4-satellite-for-commercial-operations)

Elokuvanäkymässä kamera seuraa satelliittia pienen kaaren poikki. Kameran liike käyttää simulaation kelloa ja keskeytyy käyttäjän ottaessa kameran hallintaansa. Satelliitin asento on havainnollinen. Rungon kultaisen eristekalvon poimut ja heijastavuus sekä tutkapinnan kontrasti on arvioitu kuvista. Mallin valaistuksessa Maasta heijastuvan valon voimakkuus riippuu siitä, kuinka paljon satelliitista näkyvää maanpintaa Aurinko valaisee. Yöpuolelle jää heikko katseluvalo.

Maastokartan voi pakata uudelleen komennolla `node scripts/tile-earth-terrain.mjs world.topo.200408.3x21600x10800.jpg`, kun Node.js löytää `sharp`-kirjaston (käytetty versio 0.35.6). Pakkaus jakaa kuvan 12 × 6 alueeseen. Kunkin 1 800 × 1 800 pikselin alueen ympärille kopioidaan neljä pikseliä viereistä karttaa suodatusta varten. Selain pitää käytössä enintään neljä tarkkaa maastopalaa. Yksityiskohdat häivytetään pilvien ja jään kohdalla sekä lähellä horisonttia.

[Pilvien rakennekartan](../public/media/cloud-detail.webp) lähde on [Open- and Closed-Cells over the Pacific](https://science.nasa.gov/earth/earth-observatory/open-and-closed-cells-over-the-pacific-87456/), Jeff Schmaltz, NASA LANCE/EOSDIS Rapid Response. [Terra MODIS -lähdekuvasta](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/87000/87456/pacificocean_tmo_2016032_lrg.jpg) muodostetaan kolme paikallista sävyvaihtelua kuvaavaa kanavaa komennolla `node scripts/pack-cloud-detail.mjs pacificocean_tmo_2016032_lrg.jpg`. Työkalu käyttää samaa sharp-kirjastoa kuin maastokartan pakkaus. Kanavia käytetään toistuvina pintakuvioina eri mittakaavoissa. Kevyt tila ja latausvirheen varatila käyttävät laskennallista kohinaa.

Suurennuksessa kuutiosuodatus pehmentää kartan kuvapisteiden rajoja. Avomerellä neljän kilometrin korkeudelle asetettu pilvikerros vaikuttaa pilvien ja varjojen sijaintiin. Harsopilvien hienorakenne siirtyy katselukulman mukaan noin kaksinkertaisen korkeuden verran. Vaikutus vähenee rannikkoa ja horisonttia kohti. Valaistus arvioidaan erikseen pilvien huipuilla ja maanpinnalla. Pilvisolujen ja laajempien pilvialueiden varjostus perustuu kirkkauseroihin Auringon suunnassa ja sen vastakkaisella puolella. Pintakuviot pysyvät Maan koordinaateissa, ja varjostus seuraa Auringon suuntaa. Historiallinen mosaiikki määrää pilvialueiden sijainnin. Pienten pilvimuotojen korkeuksia ja säätilaa ei tunneta. Ilmakehän mallissa lähellä kameraa oleva ilma vaimentaa horisontin takaa saapuvaa valoa. Hajavalo ja kameran valotus ovat likiarvoja.

Maan varjossa kamera lisää valotusta asteittain Auringon painuttua kokonaan horisontin alle. Happiatomien vihertävän ilmahehkun mallissa valo syntyy 80–100 km korkeudella, voimakkaimmin 90 km korkeudella. Hohde riippuu säteen kulkemasta matkasta kerroksessa ja Maan peitosta. Kerroksen muoto ja valotus ovat havainnollisia. [NASAn kuvaus ilmahehkusta](https://science.nasa.gov/earth/earth-observatory/waves-in-airglow-79817/)

Tähtiluettelo [orbitalStars.json](../src/scene/orbitalStars.json) sisältää 925 tähden sijainnit ja kirkkaudet magnitudiin 4,5 asti. Ote perustuu David Nashin ja Astronexuksen [HYG v4.1 -aineistoon](https://github.com/astronexus/HYG-Database/blob/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg/CURRENT/hygdata_v41.csv). Luettelon muokkaus julkaistaan samalla [CC BY-SA 4.0 -lisenssillä](https://creativecommons.org/licenses/by-sa/4.0/). J2000-koordinaatit muunnetaan havaintopäivän koordinaatistoon. Tähtien ominaisliikettä ei lasketa. Maa, Kuu ja satelliitin rakenne peittävät taakseen jäävät tähdet.

Koko maapallon näkymä käyttää omaa kameraa 34 000 km:n korkeudella. Merten sininen, pilvien huippuvalot ja reunan sävyt tarkistettiin [Apollo 17:n valokuvaa AS17-148-22727](https://images.nasa.gov/details/as17-148-22727) vasten. Kuva on visuaalinen vertailukohta. Maapallon pintaa, pilviä ja auringonvaloa piirretään samasta pallomallista kuin matalan kiertoradan näkymässä. Näkyvät alueet vaihtelevat UTC-ajan ja kamerakulman mukaan.

Elokuvanäkymän **Tallenna kuva** piirtää PNG-kuvan osissa yhdestä simulaatiohetkestä. Kuva on vaaka- tai pystysuuntainen ja kooltaan 8K (7 680 × 4 320) tai 16K (15 360 × 8 640). Tarkempi laskenta erottaa muun muassa aurinkokennojen johtimet ja ilmakehän sävyerot. Pilvellisen maailmankartan lähdetarkkuus on 8 192 × 4 096 pikseliä. Tallennuskoko ei lisää havaintoja pilvistä tai maanpinnasta.

### Kuvitteelliset maa-asemat

Frost Valley, Atlantic Cape ja Copper Ridge ovat tätä harjoitusta varten suunniteltuja asemia. Kolmiulotteinen geometria, maisema, kyltit, laitteiden sijoittelu ja valaistus luodaan ohjelmallisesti. Pääheijastimen halkaisija on 13 m, vara-antennin 8 m. Asematyypin ja kokoluokan viitteinä käytettiin [NASAn maa-asemaesimerkkiä Alaskasta](https://www.nasa.gov/image-article/north-pole-alaska/) ja [Near Space Network -kuvausta](https://www.nasa.gov/goddard/esc/near-space-network/). Asemat eivät kuvaa näiden laitosten sijainteja, pohjapiirroksia tai toimintaa.

Kunkin aseman oma ylilento käyttää samaa pyörivän pallomaisen Maan ja 550 km:n ympyräradan mallia kuin taivasnäkymä. Paikallinen suunta, korkeuskulma ja etäisyys lasketaan samasta havaintovektorista. Mallin pohjoissuunta on kohti paikallista +Z-akselia. Asemilla on eri esimerkkiradat. Palvelu ei käytä todellisten asemien varauksia, säätietoja tai telemetriaa.

Riskikortit liittävät kuvitteellisia havaintoja mission olemassa oleviin suojaus- ja arviointitietoihin. Niiden jäsennyksessä taustana on [NIST IR 8401](https://csrc.nist.gov/pubs/ir/8401/final). Esimerkkihavainto tai kohteen avaaminen ei tallenna arviota eikä muuta todennustilaa.

### Monikerroseristeen generointiprompti

OpenAI ImageGenin sisäänrakennettu työkalu sai seuraavan promptin.

> Generate an original square seamless PBR base-color texture of gold-amber aluminized polyimide multi-layer insulation for a photorealistic 3D civil Earth-observation satellite. Reference the real look of thin deployed spacecraft thermal blankets in a clean room. Fill the image edge to edge with only one continuous sheet of very fine crumpled amber foil, viewed absolutely perpendicular, with many irregularly sized gentle angular wrinkles, small polygonal facets and layered creases. Use physically plausible muted honey and copper-gold tonality with fairly consistent middle-light exposure, clear surface detail, and documented scientific camera realism. Broad diffuse even neutral illumination for an albedo texture, with restrained darker fine folds and delicate brighter facets, no directional shadows and no blown specular highlights. Use a uniform scale across the field, softly detailed and seamless on all four edges. No seams, stitches, rivets, labels, marks, text, logo, cutouts, borders, black areas, tabletop, or other objects. This asset will be applied to 3D mesh UVs with its own rendered sun and shadows.

### Auringonnousutaustan generointiprompti

OpenAI ImageGenin sisäänrakennettu työkalu sai seuraavan promptin.

> Create an original photorealistic Earth limb background plate for a premium interactive 3D spacecraft exhibit. Wide landscape 3:2, an ISS documentary photograph viewed from low orbit just before local sunrise. Absolutely no spacecraft or human-made foreground objects. Upper 53 percent is uniform very dark blue-black space with a restrained sparse field of pin-sharp faint stars, no bright nebula. The smoothly curved limb is roughly at 61 percent height at the left edge, 59 percent near the center, and descends to 70 percent height at the right edge. The atmosphere is a delicate thin turquoise and steel blue rim with a very subtle warm glancing highlight rising on the far left, only a sliver of cool dawn-lit Earth beneath it. Ground in the lower third: unmistakably realistic deep midnight ocean, layers of finely structured slate gray weather clouds with delicate shadows, a few plausible dim pinpoints of warm city lights on a distant coastline. Keep the lower third dark enough for readable interface controls. Neutral photographic color science, rich navy shadows, no overexposure, no fantasy, no heavy bloom, no lens flare, no sun disk, no moon, no text, no charts, no marks, no interface, no borders. Keep black space behind the center and upper middle for the independently rendered 3D model.

### Aiemman taustaversion generointiprompti

OpenAI ImageGenin sisäänrakennettu työkalu sai seuraavan promptin.

> Generate a photorealistic wide 16:9 Earth-from-low-Earth-orbit background plate to sit behind a real-time 3D spacecraft in a refined dark astronomy application. It must contain only Earth, black space, and sparse faint pin-prick stars. Earth is on the lower left and cropped far beyond the bottom and left edges, its sweeping curved limb runs from roughly 48 percent down at the left edge, 59 percent down in the center, to 83 percent down at the right edge. The upper half is extremely dark near-black blue negative space with subdued sparse stars. Thin soft blue atmospheric fringe hugs the physically plausible curve. Below the limb, a realistically dark deep navy ocean, fine muted streaks of natural clouds, tiny distant warm European city lights toward lower left. Side-lit at the very edge, predominantly night, low key, restrained desaturated navy. Scientific documentary photograph, very realistic, atmospheric detail and subtle contrast. Keep enough contrast for a brightly lit gold and blue satellite in front. No satellite, no spacecraft, no Moon, no sun, no bloom over the center, no graphics, no charts, no text, no marks, no borders. Horizontal landscape aspect ratio.
