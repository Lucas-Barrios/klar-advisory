import { de } from './i18n/de'
import { en } from './i18n/en'
import { es } from './i18n/es'
import { fr } from './i18n/fr'
import { pt } from './i18n/pt'

/** Candidate-app copy in every supported language. Each file in ./i18n is
 * typed against English, so a missing or extra key fails the build. */
export const translations = { en, es, de, fr, pt }

// Every language in Lang must have an entry here.
const _complete: Record<Lang, typeof translations.en> = translations
void _complete

export type Lang = 'en' | 'es' | 'de' | 'fr' | 'pt'
export const LANGS: { code: Lang; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'de', label: 'Deutsch' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'pt', label: 'Português' },
]
