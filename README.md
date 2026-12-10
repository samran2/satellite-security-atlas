# Orbit Atlas

[Open the live demo](https://samran2.github.io/satellite-security-atlas/) · [Suomenkielinen README](README.fi.md)

Orbit Atlas is a browser-based 3D security atlas for a fictional radar Earth observation mission. The exterior models the long SAR array, five solar panel sections, and slender boom shown in public images of ICEYE Gen4. The avionics, interior and exercises are illustrative. [ICEYE Gen4 reference](https://www.iceye.com/newsroom/press-releases/iceye-launches-high-performance-gen4-satellite-for-commercial-operations)

The 3D view pairs an orbital dawn backdrop with cool Earth reflections and oblique sunlight that brings out the panel joints and enclosure details. The background moves by default. Use **Pause background** below the 3D view to hold it still. The app remembers your choice on this browser and starts paused when the system requests reduced motion.

## Try the demo

Choose **Start guided demo** to follow the command link into the receiver cutaway and the H2 decision. The guide links to the SAT-04 acceptance criteria. **Exit guided demo** returns you to the exterior view.

1. Select the **Command link** marker and open the **Command receiver** cutaway.
2. Select **Earlier command repeats**, open **SAT-04**, and check the acceptance criteria. Switch to the control matrix and return to the same part.
3. Open **Exercises → H2 Incomplete key rotation**. Play the timeline until the decision point, compare the fictional observations, and save an exercise memo. Open the saved memo and choose **Download exercise report** to export that run as Markdown.
4. Open **Assessments**, record a control gap, create a corrective action, and add a retest. Use the separate verification step to update the matrix after an acceptable result.
5. Open **Data** to preview an XLSX import or export a local JSON backup. The language selector switches between English and Finnish.

To measure the demo on a particular device, open the [device test](https://samran2.github.io/satellite-security-atlas/?device-test=1&lang=en). Prepare a run, drag the satellite for ten seconds, and download the measurement as a local JSON file.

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
