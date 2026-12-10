import messages from './data/messages.en.json' with { type: 'json' }
import content from './data/content.en.json' with { type: 'json' }

export type Language = 'fi' | 'en'

function displayLanguage(): Language {
  if (typeof window !== 'undefined') {
    const requested = new URLSearchParams(location.search).get('lang')
    if (requested === 'fi' || requested === 'en') return requested
    try {
      const saved = localStorage.getItem('kiertorata-language')
      if (saved === 'fi' || saved === 'en') return saved
    } catch { /* The deployment language also works without storage. */ }
  }
  return import.meta.env?.VITE_DEMO_LOCALE === 'en' ? 'en' : 'fi'
}

export const language = displayLanguage()
const english: Record<string, string> = { ...content, ...messages }

export function t(text: string, values?: Record<string, string | number>) {
  const phrase = language === 'en' && Object.hasOwn(english, text) ? english[text] : text
  return values ? phrase.replace(/\{(\w+)\}/g, (original, key: string) => String(values[key] ?? original)) : phrase
}

export function changeLanguage(next: Language) {
  try { localStorage.setItem('kiertorata-language', next) } catch { /* The query parameter also carries the selection. */ }
  const url = new URL(location.href)
  url.searchParams.set('lang', next)
  history.replaceState(history.state, '', url)
  location.reload()
}
