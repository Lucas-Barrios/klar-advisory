'use client'
import { useLanguage } from '@/lib/LanguageContext'
import { landingCopy } from '@/lib/landingCopy'

/** Shows the language you'd switch to. Inherits colour, so it works on light and dark bars. */
export default function LanguageToggle() {
  const { lang, setLang } = useLanguage()
  const next = lang === 'en' ? 'es' : 'en'
  return (
    <button
      type="button"
      onClick={() => setLang(next)}
      aria-label={landingCopy[lang].nav.language}
      lang={next}
      style={{
        minHeight: 44,
        minWidth: 44,
        padding: '0 10px',
        background: 'transparent',
        border: '2px solid currentColor',
        borderRadius: 4,
        color: 'inherit',
        font: 'inherit',
        fontWeight: 700,
        fontSize: 15,
        cursor: 'pointer',
      }}
    >
      {next.toUpperCase()}
    </button>
  )
}
