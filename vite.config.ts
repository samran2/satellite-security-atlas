import { defineConfig } from 'vite'

const localHeaders = {
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
}

export default defineConfig({
  base: './',
  plugins: [{
    name: 'demo-document-language',
    transformIndexHtml(html) {
      if (process.env.VITE_DEMO_LOCALE !== 'en') return html
      return html.replace('lang="fi"', 'lang="en"')
        .replace('Kiertorata — Satelliitin suojausatlas', 'Orbit Atlas — Satellite Security Atlas')
        .replace('Kiertorata, kuvitteellisen kaukokartoitusmission 3D-uhka- ja suojausatlas.', 'Orbit Atlas, an interactive 3D security atlas for a fictional Earth observation mission.')
    },
  }],
  server: { headers: localHeaders },
  preview: {
    headers: {
      ...localHeaders,
      'Content-Security-Policy': [
        "default-src 'self'", "base-uri 'none'", "frame-ancestors 'none'", "object-src 'none'",
        "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "connect-src 'self' https://gibs.earthdata.nasa.gov https://celestrak.org", "form-action 'none'",
      ].join('; '),
    },
  },
  build: {
    // Three.js is lazy-loaded and the transfer budget is checked against the built app.
    chunkSizeWarningLimit: 660,
  },
})
