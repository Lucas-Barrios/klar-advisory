// Shapes and pure helpers for a candidate's report (no React).
import type { translations } from '@/lib/translations'

export type RoadmapStep = {
  month: number
  title: string
  description: string
  action_items: string[]
}

export type Recommendation = {
  name: string
  type: string
  description: string
  url: string | null
}

export type DimensionScores = {
  language: number
  education: number
  pathway_fit: number
  timeline: number
  financial: number
  documentation: number
}

export type Diagnostic = {
  id: string
  status: 'pending' | 'approved' | 'rejected'
  overall_score: number | null
  summary: string | null
  next_step_message?: string | null
  dimension_scores: DimensionScores | null
  roadmap: RoadmapStep[] | null
  recommendations: Recommendation[] | null
  completed_steps: number[] | null
  employer_sharing_consent?: boolean
  student?: {
    name?: string | null
  } | null
  students: {
    name?: string | null
    full_name?: string | null
    email?: string | null
    pathway?: string | null
  } | null
}

export function studentDisplayName(diagnostic: Diagnostic): string {
  return diagnostic.students?.name ?? diagnostic.students?.full_name ?? diagnostic.student?.name ?? 'Student'
}

export function scoreColor(score: number): string {
  if (score < 40) return 'var(--red)'
  if (score < 60) return 'var(--amber)'
  if (score < 80) return 'var(--blue)'
  return 'var(--accent)'
}

export type ResultsCopy = (typeof translations)['en']['results']

export function scoreLabel(score: number, r: ResultsCopy): { label: string; sub: string } {
  if (score < 40) return { label: r.tierLow, sub: r.tierLowSub }
  if (score < 60) return { label: r.tierMid, sub: r.tierMidSub }
  if (score < 80) return { label: r.tierGood, sub: r.tierGoodSub }
  return { label: r.tierHigh, sub: r.tierHighSub }
}

export const DIMENSION_KEYS: (keyof DimensionScores)[] = [
  'language',
  'education',
  'pathway_fit',
  'timeline',
  'financial',
  'documentation',
]

export type TranslatedReport = Pick<Diagnostic, 'summary' | 'next_step_message' | 'roadmap' | 'recommendations'> & {
  lang: string
  translated: boolean
}
