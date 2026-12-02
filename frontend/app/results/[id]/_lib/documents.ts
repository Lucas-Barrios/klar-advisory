// Types and placeholder helpers for the generated CV and Anschreiben (no React).
import type { CVData } from '@/lib/applicationPdf'

// ─── Types ────────────────────────────────────────────────────────────────────

export type Documents = {
  cv: CVData
  anschreiben: string
  cv_de?: CVData
  anschreiben_de?: string
  cv_target?: CVData | null
  anschreiben_target?: string | null
}
export type DocumentFacts = {
  employer_name?: string
  employer_location?: string
  job_title?: string
  employment_period?: string
  employment_duties?: string
  institution_name?: string
  institution_location?: string
  study_period?: string
  street_address?: string
  phone_number?: string
  full_address?: string
  city?: string
  placeholder_values?: Record<string, string>
}
export type MatchedPosition = {
  refnr: string
  titel: string | null
  arbeitgeber: string | null
  beruf?: string | null
}

// ─── Placeholder helpers ──────────────────────────────────────────────────────

export const PLACEHOLDER_RE = /\[([^\]]+)\]/g

// Map of known German placeholder text (inner, no brackets) → {label, factsKey}
export const KNOWN_PLACEHOLDERS: Record<
  string,
  { label: string; factsKey: keyof Omit<DocumentFacts, 'placeholder_values'> }
> = {
  Arbeitgeber: { label: 'Employer name', factsKey: 'employer_name' },
  'Name des Arbeitgebers': { label: 'Employer name', factsKey: 'employer_name' },
  'Arbeitgeber], [Ort': { label: 'Employer', factsKey: 'employer_name' },
  Position: { label: 'Job title / Position', factsKey: 'job_title' },
  Stelle: { label: 'Job title / Role', factsKey: 'job_title' },
  Berufsbezeichnung: { label: 'Job title', factsKey: 'job_title' },
  Zeitraum: { label: 'Period (e.g. 2021–2023)', factsKey: 'employment_period' },
  'Zeitraum, z.B. 2021–2023': { label: 'Period', factsKey: 'employment_period' },
  'Zeitraum z.B. 2021–2023': { label: 'Period', factsKey: 'employment_period' },
  Studienzeitraum: { label: 'Study period', factsKey: 'study_period' },
  'Name der Bildungseinrichtung': { label: 'Institution name', factsKey: 'institution_name' },
  Bildungseinrichtung: { label: 'Institution name', factsKey: 'institution_name' },
  Universität: { label: 'University name', factsKey: 'institution_name' },
  Schule: { label: 'School name', factsKey: 'institution_name' },
  Ort: { label: 'Location / City', factsKey: 'employer_location' },
  'Ihre Adresse': { label: 'Your street address', factsKey: 'street_address' },
  'PLZ, Ort': { label: 'Postal code & city', factsKey: 'full_address' },
  'Ihre Telefonnummer': { label: 'Your phone number', factsKey: 'phone_number' },
  Telefon: { label: 'Phone number', factsKey: 'phone_number' },
}

export function collectDocText(docs: Documents): string[] {
  const cvDe = docs.cv_de ?? docs.cv
  const texts: string[] = [cvDe.profil, docs.anschreiben_de ?? docs.anschreiben]
  cvDe.ausbildung?.forEach((e) => {
    texts.push(e.zeitraum, e.beschreibung)
  })
  cvDe.berufserfahrung?.forEach((e) => {
    texts.push(e.zeitraum, e.beschreibung)
  })
  if (docs.cv_target) {
    texts.push(docs.cv_target.profil)
    docs.cv_target.ausbildung?.forEach((e) => {
      texts.push(e.zeitraum, e.beschreibung)
    })
    docs.cv_target.berufserfahrung?.forEach((e) => {
      texts.push(e.zeitraum, e.beschreibung)
    })
  }
  if (docs.anschreiben_target) texts.push(docs.anschreiben_target)
  return texts
}

export function remainingPlaceholderList(docs: Documents): string[] {
  const texts = collectDocText(docs)
  const seen = new Set<string>()
  const result: string[] = []
  for (const t of texts) {
    const ms = t?.matchAll(PLACEHOLDER_RE) ?? []
    for (const m of ms) {
      const inner = m[1]
      if (!['Unterschrift', 'Ihr vollständiger Name', 'Ort', 'Datum'].includes(inner) && !seen.has(inner)) {
        seen.add(inner)
        result.push(`[${inner}]`)
      }
    }
  }
  return result
}
