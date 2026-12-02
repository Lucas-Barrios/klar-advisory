'use client'
import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react'
import { translations, Lang, LANGS } from './translations'

type ContextType = {
  lang: Lang
  setLang: (l: Lang) => void
  t: typeof translations.en
}

const LanguageContext = createContext<ContextType | undefined>(undefined)
const STORAGE_KEY = 'klar.lang'
const SUPPORTED = LANGS.map((l) => l.code)

function isLang(value: string | null | undefined): value is Lang {
  return !!value && (SUPPORTED as string[]).includes(value)
}

/** ?lang= in the URL (links in our emails), then the visitor's last choice, then the browser. */
function initialLang(): Lang | null {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('lang')
    if (isLang(fromUrl)) return fromUrl
  } catch {}
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (isLang(stored)) return stored
  } catch {}
  for (const pref of navigator.languages ?? [navigator.language]) {
    const code = (pref || '').slice(0, 2).toLowerCase()
    if (isLang(code)) return code
  }
  return null
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  // English is the server-rendered default; the visitor's language is applied on mount.
  const [lang, setLangState] = useState<Lang>('en')
  useEffect(() => {
    const found = initialLang()
    if (found && found !== 'en') setLangState(found)
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try { window.localStorage.setItem(STORAGE_KEY, l) } catch {}
  }, [])
  const t = translations[lang]
  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider')
  return ctx
}
