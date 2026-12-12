import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource/ibm-plex-mono/latin-400.css'
import App from './App.tsx'
import { language, t } from './i18n.ts'
import './styles.css'
import './ui/edition.css'

const root = document.getElementById('root')
document.documentElement.lang = language
document.title = t('Kiertorata — Satelliitin suojausatlas')
document.querySelector('meta[name="description"]')?.setAttribute('content', t('Kiertorata, kuvitteellisen kaukokartoitusmission 3D-uhka- ja suojausatlas.'))
if (root) createRoot(root).render(<App />)
