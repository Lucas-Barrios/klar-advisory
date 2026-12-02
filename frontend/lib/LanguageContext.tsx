'use client'
import { createContext, useCallback, useContext, useEffect, useSyncExternalStore, ReactNode } from 'react'
import { translations, Lang, LANGS } from './translations'
import { readStored, subscribeToStorage, writeStored } from './browserStore'

type ContextType = {
  lang: Lang
  setLang: (l: Lang) => void
  t: typeof translations.en
}

const LanguageContext = createContext<ContextType | undefined>(undefined)
const STORAGE_KEY = 'klar.lang'
const SUPPORTED = LANGS.map((l) => l.code) as string[]

function isLang(value: string | null | undefined): value is Lang {
  return !!value && SUPPORTED.includes(value)
}

function fromUrl(): Lang | null {
  try {
    const value = new URLSearchParams(window.location.search).get('lang')
    return isLang(value) ? value : null
  } catch {
    return null
  }
}

function fromBrowser(): Lang | null {
  for (const pref of navigator.languages ?? [navigator.language]) {
    const code = (pref || '').slice(0, 2).toLowerCase()
    if (isLang(code)) return code
  }
  return null
}

/** ?lang= in the URL (links in our emails), then the visitor's last choice, then the browser. */
function currentLang(): Lang {
  const stored = readStored('local', STORAGE_KEY)
  return fromUrl() ?? (isLang(stored) ? stored : null) ?? fromBrowser() ?? 'en'
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  // English on the server; the visitor's language is read during hydration.
  const lang = useSyncExternalStore(subscribeToStorage, currentLang, () => 'en' as Lang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    // An explicit choice beats the ?lang= of the link the visitor arrived with.
    try {
      const url = new URL(window.location.href)
      if (url.searchParams.has('lang')) {
        url.searchParams.delete('lang')
        window.history.replaceState(window.history.state, '', url.toString())
      }
    } catch {
      // ignore: URL APIs unavailable
    }
    writeStored('local', STORAGE_KEY, next)
  }, [])

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: translations[lang] }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider')
  return ctx
}
