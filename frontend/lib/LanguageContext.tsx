'use client'
import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { translations, Lang } from './translations'

type ContextType = {
  lang: Lang
  setLang: (l: Lang) => void
  t: typeof translations.en
}

const LanguageContext = createContext<ContextType | undefined>(undefined)

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Spanish first: Klar's candidates are Latin American. Visitors whose browser
  // asks for English or German (employers) get English.
  const [lang, setLang] = useState<Lang>('es')
  useEffect(() => {
    const browser = (navigator.language || '').toLowerCase()
    if (browser.startsWith('en') || browser.startsWith('de')) setLang('en')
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
