# Arkkitehtuuri

| Vastuu | Toteutus |
| --- | --- |
| Mission sisältö | `src/data/v0.2.json` on Liite A sellaisenaan. `src/data/profile.ts` määrittää 3D- ja palvelukohteet, rajapinnat ja 14 uhkatilannetta. `src/data/mission.ts` lisää kuusi suojausta kiertoradan riskitilanteisiin sekä julkaisijoiden viitetiedot ja paikalliset sovitukset. |
| 3D-renderöinti | `src/scene/renderer.ts` käsittelee kameran, 3D-valinnan, näkyvyyden ja laatutasot. `satellite.ts` rakentaa semanttisen solmuhierarkian. `exterior.ts`, `interior.ts` ja `materials.ts` määrittävät geometrian ja pintamateriaalit. `lighting.ts` mallintaa auringonvalon ja Maan heijastuksen. Ulkopinnan varjokartta päivittyy osien liikkuessa tai vaihtaessa näkyvyyttä. Kevyt laatu jättää varjokartan pois. Leikkausrakenteet ladataan tarvittaessa. |
| Valintatila | Sovelluksen yhteinen `Route` ohjaa 3D:tä, HTML-kohteita, hakua ja matriiseja. Selaimen historia säilyttää valinnan, kameran ja suodattimet. Vain mukana toimitetun demomission tunnisteita käytetään osoitteessa. Tuotujen missioiden osoiteparametrit säilyvät selaimen paikallisessa historiatilassa. Ohjattu kierros käyttää samojen näkymien reittejä ja demomission `opastus`-parametria. |
| Suojaus ja näyttö | `Control` kuvaa vaatimuksen ja ehdon. `Assessment` viittaa erilliseen `Evidence`-tietueeseen ja tallentaa soveltuvuuden sekä toteutuksen. Todennus tarvitsee soveltuvan ja toteutetun arvioinnin, päivätyn hyväksyttävän testituloksen, näyttöviitteen ja erillisen vahvistajan kirjauksen. Nimimerkinnät ovat käyttäjän ilmoittamia. |
| Riski ja korjaus | `RiskAssessment` sisältää tyypin, 1–5 todennäköisyyden ja vaikutuksen, perustelun, arvioijan ja päivän. Pisteet 1–4 ovat vähäiset, 5–9 kohtalaiset, 10–16 merkittävät ja 17–25 korkeat. `RemediationAction` säilyttää alkuperäisen havainnon, omistajan ja määräpäivän sekä erilliset uusintatestit. |
| Harjoitus | `exerciseScripts.ts` määrittää synteettiset havainnot. `exercise.ts` johtaa siemenen perusteella ajat ja lukitsee etenemisen päätöspisteeseen. `ExerciseRun` tallentaa päätöksen, perustelun ja tapahtumat. Havaintovalinnat, jatkotoimet ja suojausviitteet ovat yhteensopivia lisäkenttiä. `exerciseReport.ts` muodostaa yhdestä tallennetusta ajosta paikallisesti ladattavan Markdown-raportin. |
| Tallennus ja tuonti | `repository.ts` hallitsee IndexedDB:n skeemaversion 2 ja v1-migraation. Uuden tilan skeema ja viitteet validoidaan ennen transaktion kirjoitusta. Toinen välilehti saa tiedon muuttuneesta versiosta `BroadcastChannel`-viestinä. Tuonnin esikatselu sidotaan nykyiseen revisioon. XLSX:n ja JSONin käsittely tapahtuu selaimessa. |

## Lisää malliin osa ja ankkuri

1. Lisää `profile.ts`-tiedostoon yksilöllinen `Asset.id`, `name`, `short`, `group` ja `kind`. Valitse oma `anchor.node`. Solmujen tunnisteet säilyvät samoina geometrian muuttuessa.
2. Sijoita solmu `position`-vektorilla. Aseta `offset` nimilapun paikalliseksi siirtymäksi, `explosion` osan siirtymäsuunnaksi räjäytyskuvassa ja `pickSize` osuma-alueeksi. Akselit ovat oikeakätiset ja yksikkö on havainnollinen metri. +Y osoittaa satelliitin yläsuuntaan ja +Z tutkapaneelin puolelle. Tutkapaneelin solmutunniste `optics` säilyttää aiempien linkkien ja tallenteiden yhteensopivuuden. Maa- ja palvelusolmut sijaitsevat samassa havainnollisessa esitystilassa.
3. Kytke osan geometrian rakentaja `satellite.ts`-tiedostossa vastaavaan tunnisteeseen. Merkitse sisäosa `interior: true` ja lisää sen rakentaja `interior.ts`-tiedostoon. Tuntematon osa saa aineiston mittoihin perustuvan yleismoduulin.
4. Lisää tarvittavat `Interface`-linkit ja `ThreatScenario.assetIds`-kytkennät. Tarkista valinta, peittyminen ja ankkurin sijainti ulkopinnalla, leikkauksessa ja räjäytyksessä.

## Lisää missio aineistona

1. Valitse **Aineisto → Vie mission määrittely**. JSON-kuoren `format` on `kiertorata.mission`, `version` on `1` ja `mission` sisältää aineiston.
2. Anna tiedostossa uusi `mission.id`, nimi, kuvaus ja `datasetVersion`. Muokkaa kohteita, rajapintoja, uhkatilanteita, suojauksia ja lähteitä. Pidä tunnisteet yksilöllisinä kunkin tietuetyypin sisällä. Kytke suojaukset vähintään yhteen uhkatilanteeseen ja jokainen tilanne kohteeseen.
3. Tuo JSON **Aineisto**-näkymässä, tarkista esikatselu ja hyväksy. Valitse uusi missio yläpalkista. Tunnetut malliosat käyttävät projektin mallilähdettä. Aineiston omat osat näkyvät yleismoduuleina ja nimetyt harjoitukset voivat käyttää tuonnin omaa synteettistä tapahtumarunkoa.

Täyden työtilan JSON-varmuuskopio sisältää myös arvioinnit, näyttötiedot, riskit, korjaustoimet, sovitukset ja harjoitusajot. Palautuksessa samat tunnisteet yhdistetään. Ristiriitaiset tuotavat tietueet odottavat käyttäjän valintaa. Käyttöliittymä näyttää hyväksytyn tiedoston muutokset vasta onnistuneen transaktion jälkeen.
