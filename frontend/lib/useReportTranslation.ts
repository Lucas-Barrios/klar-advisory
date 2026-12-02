'use client'

import { useEffect, useState } from 'react'
import { API_URL } from '@/lib/api'
import type { Lang } from '@/lib/translations'

type RoadmapStep = { month: number; title: string; description: string; action_items: string[] }
type Recommendation = { name: string; type: string; description: string; url: string | null }

/** An approved report machine-translated after review (GET /api/diagnostic/{id}/translation). */
export type TranslatedReport = {
  lang: string
  translated: boolean
  summary: string | null
  next_step_message?: string | null
  roadmap: RoadmapStep[] | null
  recommendations: Recommendation[] | null
}

/**
 * The approved report in the visitor's language. The report was reviewed in
 * English; other languages are machine translations made after approval, so
 * English stays on screen until the translation arrives (or if it fails).
 */
export function useReportTranslation(id: string, approved: boolean, lang: Lang) {
  // Translations fetched so far, per language; null means "not available, show English".
  const [translations, setTranslations] = useState<Partial<Record<string, TranslatedReport | null>>>({})
  const wantsTranslation = approved && lang !== 'en'
  const translation = wantsTranslation ? (translations[lang] ?? null) : null
  const translating = wantsTranslation && !(lang in translations)

  useEffect(() => {
    if (!wantsTranslation || lang in translations) return
    let cancelled = false
    fetch(`${API_URL}/api/diagnostic/${encodeURIComponent(id)}/translation?lang=${lang}`)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((data: TranslatedReport | null) => {
        if (!cancelled) setTranslations((prev) => ({ ...prev, [lang]: data && data.translated ? data : null }))
      })
    return () => {
      cancelled = true
    }
  }, [wantsTranslation, lang, id, translations])

  return { translation, translating }
}
