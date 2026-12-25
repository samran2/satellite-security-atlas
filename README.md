# Orbit Atlas

[Open the live demo](https://samran2.github.io/satellite-security-atlas/) · [Risk review](https://samran2.github.io/satellite-security-atlas/?view=matrix&mode=review&lang=en) · [Watch Echo-01 in Cinema view](https://samran2.github.io/satellite-security-atlas/?view=cinema&quality=ultra&lang=en) · [Whole Earth](https://samran2.github.io/satellite-security-atlas/?view=earth&quality=ultra&lang=en) · [Suomenkielinen README](README.fi.md)

Orbit Atlas is a browser-based 3D security atlas for a fictional radar Earth observation mission. The exterior models the long SAR array, five solar panel sections, and slender boom shown in public images of ICEYE Gen4. Coverglass on the solar cells catches sunlight differently from the exposed strip between them. The radar face has a fine repeating pattern visible in close-up. The avionics, interior and exercises are illustrative. [ICEYE Gen4 reference](https://www.iceye.com/newsroom/press-releases/iceye-launches-high-performance-gen4-satellite-for-commercial-operations)

The spacecraft is **Echo-01**. Future spacecraft in this series use Echo-02, Echo-03 and so on. The model flies a fictional 550 km circular orbit at 7.59 km/s, completing a revolution in 95.50 minutes. The clock advances at real-time speed. **Pause background** freezes the simulation. The browser remembers the setting and initially respects reduced motion.

- **[From Echo-01](https://samran2.github.io/satellite-security-atlas/)**. Open **Solar system** to find the Sun, Moon and planets at the displayed UTC time. Select a body to look in its direction from the spacecraft. The list identifies objects hidden behind Earth. Sunlight, the illuminated lunar limb and the visible portion of Earth follow the geometry. The Earth's surface uses a historical NASA Blue Marble composite. [NASA image credits](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/)
- **[From the ground](https://samran2.github.io/satellite-security-atlas/?view=sky&lang=en)**. A 280-second twilight pass begins at 20:10 UTC on 30 April 2025, at 58° N, 24.7° E. Echo-01 is a moving point of reflected light. The Moon, Jupiter and catalogue stars follow the sky for this observing site and time.
- **[Starlink launch replay](https://samran2.github.io/satellite-security-atlas/?event=starlink&lang=en)**. See 16 members of Group 15-18 just above Earth's limb during a 60-second reconstruction beginning at 16:32:45 UTC on 31 October 2026. SGP4 propagates archived orbital elements. Echo-01's observing position is simulated and point brightness is approximate. [Orbital records](https://github.com/findstarlink/data/blob/0a10152e8c812b81262ddd3a15909a559a0f994b/sat-data.json) · [One member on SatelliteMap](https://satellitemap.space/sat/101240)

Open [Ultra HQ Earth](https://samran2.github.io/satellite-security-atlas/?lang=en&quality=ultra&kortti=0) to see fine relief from the 21,600 × 10,800 [Blue Marble topographic mosaic](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/) by Reto Stöckli, NASA Earth Observatory. The preview sharpens to a 4K map, then the renderer loads visible 8K color and cloud regions and up to four higher-resolution terrain tiles in close views. On supported devices, Automatic uses both layers in wide views and adds terrain to the 4K map on smaller screens. **Ultra HQ** enables both layers on small screens too. The original mosaic sets the cloud cover. A [Terra MODIS image of Pacific clouds](https://science.nasa.gov/earth/earth-observatory/open-and-closed-cells-over-the-pacific-87456/) provides fine structure within those banks (Jeff Schmaltz, NASA LANCE/EOSDIS Rapid Response). Over open water, the renderer models a 4 km cloud deck with a thinner veil above it. The scene uses the Sun’s direction to shade both individual cells and larger banks. Elevated cloud tops receive light through a shorter atmospheric path. The small cloud shapes are illustrative. Light mode uses procedural shading. The model calculates atmospheric color from the Sun's direction and the path of light through the air. Sunlight glints over clear ocean when the viewing angle aligns with reflecting waves. Night lights follow a 2016 satellite composite. These maps show archived observations. [NASA Black Marble](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/) · [Sunrise photographed from the ISS](https://science.nasa.gov/earth/earth-observatory/sunrise-from-the-station-152259/)

### ICEYE orbits and Earth inspection

Open [Whole Earth](https://samran2.github.io/satellite-security-atlas/?view=earth&lang=en) and select **ICEYE** to request the [CelesTrak GP catalogue](https://celestrak.org/NORAD/elements/gp.php?NAME=ICEYE&FORMAT=JSON) directly. Choose a satellite by name or NORAD number to centre it. Rotate the globe to reveal objects hidden by Earth. The list includes ICEYE-named records with usable orbits, regardless of operational status. [Satbeams ICEYE](https://beta.satbeams.com/constellations/iceye) provides a separate catalogue for comparison.

The browser uses satellite.js and SGP4 to estimate latitude, longitude and altitude once per second from UTC. The **epoch** is the reference time of the orbital elements. These are predictions, with no operator telemetry or guarantee of accuracy. Manoeuvres can change the orbit. Elements older than 72 hours are excluded. Pause freezes the position time, and resume returns to the current UTC time. The markers use exaggerated sizes and are excluded from PNG exports.

The ICEYE layer caches public records on this device and requests updates at most every two hours after success, with a 15-minute delay after failure. The request sends no camera coordinates. [CelesTrak usage policy](https://celestrak.org/usage-policy.php)

Choose **Inspect** to read the coordinates and modelled solar elevation at the centre, or jump to Finland, the Caribbean or the Pacific. Regional imagery coverage is estimated from the blend masks. Individual pixels can differ, especially near clouds and swath edges.

### NASA imagery and acknowledgments

[Library → Methodology](https://samran2.github.io/satellite-security-atlas/?view=library&shelf=methodology&lang=en) lists the imagery sources. We acknowledge NASA’s [Global Imagery Browse Services (GIBS)](https://nasa-gibs.github.io/gibs-api-docs/), part of NASA’s Earth Science Data and Information System (ESDIS), for providing the [Terra MODIS reference image of Sweden, 5 June 2024](https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=MODIS_Terra_CorrectedReflectance_TrueColor&STYLES=&CRS=EPSG:4326&BBOX=57.99,11.58,61.99,19.58&WIDTH=768&HEIGHT=768&FORMAT=image/jpeg&TIME=2024-06-05). The image opens on request for comparison. The default view uses archived NASA imagery and simulated cloud shading.

**Earth settings → NOAA · GOES + VIIRS** connects directly to NASA GIBS for this view. The visible tab checks every ten minutes for new [CIRA/NOAA GeoColor](https://www.star.nesdis.noaa.gov/GOES/conus_band.php?band=GEOCOLOR&dim=0&length=60&sat=G18) imagery from GOES East and West over the Western Hemisphere. The global layer checks hourly for new NOAA-20 VIIRS corrected reflectance swaths, including over Finland. The previous UTC day’s mosaic fills gaps between passes. The panel shows each scan time or mosaic date separately. Processing can take time. Blue Marble fills coverage gaps. Lighting and relief are simulated. The requests use global bounds without a location, credentials or API key. Choose Blue Marble to stop updates.

[Compare Earth imagery](https://samran2.github.io/satellite-security-atlas/?view=earth&quality=ultra&lang=en) by choosing **Earth → NOAA · GOES + VIIRS**. Close settings and select **Compare**. Drag the divider or use the arrow keys to see the archived 4K base on the left and observations on the right, with the same camera and lighting. **Done** restores the full observation view. PNG exports omit the divider. Coverage fades into the underlying image at scan edges. When a GOES product is empty, the demo checks up to four published scans and flags images older than an hour. [Full image credits](public/kolmannen-osapuolen-lisenssit.txt)

## Risk review

Open [Matrix → Risk review](https://samran2.github.io/satellite-security-atlas/?view=matrix&mode=review&lang=en) to compare 14 scenarios across prevention, detection and recovery. Each row connects the mission impact to a published observation, an exercise question, a responsible role and a test. Select an individual control to see its acceptance criteria.

- [Inspect SAT-14](https://samran2.github.io/satellite-security-atlas/?view=matrix&mode=review&tilanne=unapproved-boot&suojaus=SAT-14&lang=en) and expand **What if SAT-14 is verified?** With an empty workspace the pending count goes from 4 to 3 for startup and 3 to 2 for release provenance. Both rely on the same check, so the mission count goes from 33 to 32. The preview changes no records or risk scores.
- [Investigate a service outage](https://samran2.github.io/satellite-security-atlas/?view=matrix&mode=review&tilanne=space-interference&lang=en) using [Viasat’s KA-SAT incident report](https://www.viasat.com/perspectives/corporate/2022/ka-sat-network-cyber-attack-overview/). Identify which evidence distinguishes a terminal outage from interference.
- [Review a close approach](https://samran2.github.io/satellite-security-atlas/?view=matrix&mode=review&tilanne=debris-conjunction&lang=en) with [NASA CARA’s explanation of collision risk](https://www.nasa.gov/cara/step-2-close-approach-risk-assessment/). CARA thresholds describe NASA practice. The exercise score cannot estimate collision probability or authorise a manoeuvre.

**Review order** starts with the latest saved residual scores of 10–25, highest first. Ties and all other rows are ordered by the number of recorded gaps, then unverified shared controls in scope, then catalogue order. Within a row, **Check next** starts with gaps and prefers checks that affect more scenarios. Missing ratings stay blank. Excluded and verified controls leave the pending count. Totals count each control once across the full mission, even when filters narrow the list.

The 14 [**source notes**](src/data/fieldNotes.ts) were reviewed on 25 December 2026. A historical case or publication gives context. The questions, queue and mappings are teaching choices for Echo-01. Reading a source never verifies a control. **Print scenario** opens the browser’s print dialog for the selected scenario. **Full report** downloads a local text summary of all scenarios without assessment notes, evidence files or reviewer names. Review mission-defined labels before sharing.

## Mitigations

Open [Matrix → Mitigations](https://samran2.github.io/satellite-security-atlas/?view=matrix&mode=mitigations&lang=en) and choose one of 14 risk scenarios.

1. Read **Do this first** and **Before you resume** to see what to do now and when it is safe to continue the exercise.
2. Under **Checks and owners**, find the person responsible for each control. Expand a row to see how to verify it. Use **Assess** to record evidence.
3. Review **What risk remains?** and select **Assess risk** to update the rating.

The counter shows how many applicable controls have been verified. Reading a plan leaves all assessments unchanged.

These plans are local exercise guidance. The source notes distinguish reviewed scenario mappings from drafts. Custom missions use their own observations, controls and acceptance criteria. [Example for a ground station handover](https://samran2.github.io/satellite-security-atlas/?view=matrix&mode=mitigations&tilanne=handover-gap&lang=en)

## Would you send the next command?

[Begin The Last Command](https://samran2.github.io/satellite-security-atlas/?story=H2&lang=en). Frost Valley and Echo-01 report different key identifiers after a planned change. Compare the event and receipt times, locate the source in 3D and decide whether the next command should go ahead. The story clock follows the selected UTC observation. Playback stops for your decision.

- [The Missing Signal](https://samran2.github.io/satellite-security-atlas/?story=H1&lang=en) asks which silence warrants an investigation.
- [A Matter of Seconds](https://samran2.github.io/satellite-security-atlas/?story=H3&lang=en) examines how timing uncertainty affects a queued observation.
- [The Untrusted Image](https://samran2.github.io/satellite-security-atlas/?story=H4&lang=en) follows a product from processing to its recipients.

Choose **Include in brief** on an observation, record your rationale and save the exercise report. **Open mission brief** gives you a printable summary and a technical appendix. The Markdown download remains available. Reports are saved in the current browser. Use the Data section to back up your workspace.

### Security library

Browse [33 controls](https://samran2.github.io/satellite-security-atlas/?view=library&shelf=controls&lang=en), [14 risks](https://samran2.github.io/satellite-security-atlas/?view=library&shelf=risks&lang=en) and [19 connections](https://samran2.github.io/satellite-security-atlas/?view=library&shelf=links&lang=en). [Methodology and sources](https://samran2.github.io/satellite-security-atlas/?view=library&shelf=methodology&lang=en) explains which data are simulated, calculated or historical. Edition 2026.12 records 14 reviewed mappings and eight drafts, each with a reason. The demo uses local interpretations of public references. In H2, comparing identifiers (SAT-20), checking recovery (SAT-21) and verifying command freshness (SAT-04) require distinct evidence.

### Ground stations

Open [Frost Valley](https://samran2.github.io/satellite-security-atlas/?view=stations&station=north&lang=en), [Atlantic Cape](https://samran2.github.io/satellite-security-atlas/?view=stations&station=coast&lang=en) or [Copper Ridge](https://samran2.github.io/satellite-security-atlas/?view=stations&station=ridge&lang=en). Each fictional site demonstrates a separate pass over a 13 m tracking antenna. Drag or use the arrow keys to orbit, zoom with + and −, and press Home for the overview. Pause the pass or move the time slider to inspect the antenna's orientation.

Select a numbered marker or its entry in **Station risks** to inspect the observation, its potential impact and the evidence to check. In Echo-01, the SAT link opens the relevant control. **Assess related risk** opens the linked mission scenario in Assessments. The scenario is shared across the mission. The site examples are illustrative and make no claim about any real facility.

### Cinema view

Use the camera button **Save frame** in either view to render a PNG without controls. Choose **8K** (7,680 × 4,320) or **16K** (15,360 × 8,640). Portrait screens swap the dimensions. The camera reframes to 16∶9 or 9∶16 and the simulation pauses during rendering. **Cancel** returns to the previous playback state.

Ultra HQ adapts to your display, up to 2× pixel density and an 8K frame on compatible hardware. 16K is available for stills only. The renderer computes geometry and shading at the selected resolution. The cloud and color composite spans 8,192 × 4,096 pixels across the globe. Only fine surface detail comes from the 21,600 × 10,800 mosaic.

Select **Earth** in Cinema view to see the full disk from a virtual camera 34,000 km above the surface. Drag to rotate the view, scroll or pinch to zoom, and choose **Echo-01** to resume tracking. The two cameras share the simulation clock. The portrait starts near the sunlit side, so the continents in view vary with UTC. [Apollo 17 photograph AS17-148-22727](https://images.nasa.gov/details/as17-148-22727) was the visual reference for ocean colour, cloud highlights and the atmospheric rim. Both cameras render the globe from the mapped NASA composite.

Choose **Cinema view** next to **Solar system** to follow the spacecraft without labels. The controls fade after three seconds. Move the pointer or tap the screen to bring them back. Drag to take over the camera, then choose **Track satellite** to resume tracking. **Pause motion** stops the flight and camera together. Press **Esc** or use **Exit cinema view** to return to the atlas. The full-screen button appears in browsers that support it.

The spacecraft's thermal blanket has raised folds and a reflective outer film. Earthshine fades as the sunlit part of the surface slips below the spacecraft's horizon. The camera moves independently of the orbit. Small cloud-top details inside the historical image are simulated and respond to the Sun's direction. The scene uses an illustrative attitude and materials estimated from public images.

When Echo-01 enters Earth's shadow, the camera adjusts its exposure. A faint band of [atmospheric airglow](https://science.nasa.gov/earth/earth-observatory/waves-in-airglow-79817/) follows the night horizon. The eclipse view uses 925 catalogued stars through magnitude 4.5. Earth and the Moon obscure stars behind them. Star brightness, night fill and airglow intensity are illustrative. [HYG v4.1 by David Nash / Astronexus](https://github.com/astronexus/HYG-Database) · [Catalogue attribution and changes](public/kolmannen-osapuolen-lisenssit.txt)

## Orbital risks

- [Investigate a suspected disruption](https://samran2.github.io/satellite-security-atlas/?tilanne=space-interference&lang=en). Inspect the antenna and compare the mission log with independent observations. A second satellite is one possible source. The example records what the observations establish and what remains uncertain.
- [Review a debris close approach](https://samran2.github.io/satellite-security-atlas/?tilanne=debris-conjunction&lang=en). Step through a fictional warning and a tracking update to see how position uncertainty changes. Inspect the spacecraft bus, solar panels and attitude control for possible consequences of an impact. **Assess risk** records your own mission assessment.

## Try the demo

Choose **Start guided demo** to follow the command link into the receiver cutaway and the H2 decision. After an accepted decision, choose **Review results and write report**. You can check SAT-04 and select **Return to H2 exercise** without losing your draft during that visit. **Save exercise report** opens the saved run for download. Save before ending the tour or reloading.

Each new report keeps the mission name, dataset version, exercise title, decision question and control names from that run. Later edits to the mission leave these details intact. Earlier reports identify when names come from the current dataset. The importer rejects duplicate event IDs within a run and events assigned to a different exercise.

1. Select the **Command link** marker and open the **Command receiver** cutaway.
2. Select **Earlier command repeats**, open **SAT-04**, and check the acceptance criteria. Switch to the control matrix and return to the same part.
3. Open **Exercises → H2 Incomplete key rotation**. Play the timeline until the decision point, compare the fictional observations, and save an exercise memo. Open the saved memo and choose **Download exercise report** to export that run as Markdown.
4. Open **Assessments**, record a control gap, create a corrective action, and add a retest. Use the separate verification step to update the matrix after an acceptable result.
5. Open **Data** to preview an XLSX import or export a local JSON backup. The language selector switches between English and Finnish.

Open the [desktop test](https://samran2.github.io/satellite-security-atlas/?device-test=1&lang=en) or [phone test](https://samran2.github.io/satellite-security-atlas/?device-test=1&quality=light&lang=en). Wait for the map to finish loading, prepare a run, drag the satellite back and forth across about a quarter of the viewport for ten seconds and download the measurement as a local JSON file. The report distinguishes first Earth render from total transfer at drag start.

## Run locally

Use Node.js 24 and npm. The development server opens on [http://127.0.0.1:5173](http://127.0.0.1:5173) by default. Local builds default to Finnish. The Pages workflow sets `VITE_DEMO_LOCALE=en` for the public deployment.

```sh
npm ci --ignore-scripts
npm run dev
```

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The Pages workflow tests the same English build that it uploads. To run the release smoke test locally, build into `dist-pages` and start the dedicated Playwright suite.

```sh
VITE_DEMO_LOCALE=en npm run build -- --outDir dist-pages
npm run test:pages
```

- [Architecture and mission model](docs/arkkitehtuuri.md)
- [Workbook format, references, and assets](docs/aineisto.md)
- [Release checks and performance](docs/julkaisukoe.md)
- [Third-party licenses](public/kolmannen-osapuolen-lisenssit.txt)
- [Security policy](SECURITY.md)

## License

© 2026 [samran2](https://github.com/samran2). The [Orbit Atlas Public Demo License](LICENSE) permits viewing and interacting with the demo and limited use of its exports. Other rights in the original code, models, interface, exercises and documentation are reserved as described there. The repository is public and the project is not open source. [Third-party licenses](public/kolmannen-osapuolen-lisenssit.txt) remain in effect.
