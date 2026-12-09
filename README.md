# Orbit Atlas

[Open the live demo](https://samran2.github.io/satellite-security-atlas/) · [Suomenkielinen README](README.fi.md)

Orbit Atlas is a browser-based 3D security atlas for a fictional optical Earth observation mission. Rotate the spacecraft to inspect its wrinkled thermal blankets, solar cells, optical baffles, and avionics. Trace 12 threat scenarios to 27 defensive controls and work through four synthetic exercises. Assessments, evidence references, risk reviews, and exercise reports stay in the local browser workspace.

## Try the demo

1. Select the **Command link** marker and open the **Command receiver** cutaway.
2. Select **Earlier command repeats**, open **SAT-04**, and check the acceptance criteria. Switch to the control matrix and return to the same part.
3. Open **Exercises → H2 Incomplete key rotation**. Play the timeline until the decision point, compare the fictional observations, and save an exercise report.
4. Open **Assessments**, record a control gap, create a corrective action, and add a retest. Use the separate verification step to update the matrix after an acceptable result.
5. Open **Data** to preview an XLSX import or export a local JSON backup. The language selector switches between English and Finnish.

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

- [Architecture and mission model](docs/arkkitehtuuri.md)
- [Workbook format, references, and assets](docs/aineisto.md)
- [Release checks and performance](docs/julkaisukoe.md)
- [Third-party licenses](public/kolmannen-osapuolen-lisenssit.txt)
- [Security policy](SECURITY.md)
