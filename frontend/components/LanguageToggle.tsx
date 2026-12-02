'use client'
import { useLanguage } from '@/lib/LanguageContext'
import { landingCopy } from '@/lib/landingCopy'
import { LANGS, type Lang } from '@/lib/translations'

/** Native select, so it works with keyboard, screen readers and phones without extra code.
 *  Inherits colour, so it works on light and dark bars. */
export default function LanguageToggle() {
  const { lang, setLang } = useLanguage()
  return (
    <label style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
      <span className="sr-only">{landingCopy[lang].nav.language}</span>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        style={{
          minHeight: 44,
          padding: '0 28px 0 10px',
          background: 'transparent',
          border: '2px solid currentColor',
          borderRadius: 4,
          color: 'inherit',
          font: 'inherit',
          fontWeight: 700,
          fontSize: 15,
          cursor: 'pointer',
          appearance: 'none',
          WebkitAppearance: 'none',
        }}
      >
        {LANGS.map((l) => (
          <option key={l.code} value={l.code} lang={l.code} style={{ color: 'var(--ink)', background: '#FFFFFF' }}>
            {l.code.toUpperCase()} · {l.label}
          </option>
        ))}
      </select>
      <span aria-hidden="true" style={{ position: 'absolute', right: 10, pointerEvents: 'none', fontSize: 11 }}>
        ▼
      </span>
    </label>
  )
}
