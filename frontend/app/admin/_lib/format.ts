import type { DiagnosticRow, DimensionScores } from './types'

export const DIMENSION_LABELS: { key: keyof DimensionScores; label: string }[] = [
  { key: 'language', label: 'Language' },
  { key: 'education', label: 'Education' },
  { key: 'pathway_fit', label: 'Pathway Fit' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'financial', label: 'Financial' },
  { key: 'documentation', label: 'Documentation' },
]

export const COUNTRY_FLAGS: Record<string, string> = {
  Brazil: '🇧🇷',
  India: '🇮🇳',
  China: '🇨🇳',
  Mexico: '🇲🇽',
  Pakistan: '🇵🇰',
  Bangladesh: '🇧🇩',
  Morocco: '🇲🇦',
  Egypt: '🇪🇬',
  Turkey: '🇹🇷',
  Colombia: '🇨🇴',
  Philippines: '🇵🇭',
  Vietnam: '🇻🇳',
  Indonesia: '🇮🇩',
  Nigeria: '🇳🇬',
  Ukraine: '🇺🇦',
  Peru: '🇵🇪',
  Ethiopia: '🇪🇹',
  Ghana: '🇬🇭',
  Kenya: '🇰🇪',
  Argentina: '🇦🇷',
  Syria: '🇸🇾',
  Afghanistan: '🇦🇫',
  Iran: '🇮🇷',
  Iraq: '🇮🇶',
  'Saudi Arabia': '🇸🇦',
  Nepal: '🇳🇵',
  'Sri Lanka': '🇱🇰',
  Romania: '🇷🇴',
  Poland: '🇵🇱',
  Serbia: '🇷🇸',
  Albania: '🇦🇱',
}

export function countryFlag(country: string | null | undefined): string {
  if (!country) return ''
  return COUNTRY_FLAGS[country] ?? '🌍'
}

export function barColor(val: number): string {
  if (val >= 70) return 'var(--green)'
  if (val >= 40) return 'var(--amber)'
  return 'var(--red)'
}

export function scoreColor(val: number): string {
  if (val < 40) return 'var(--red)'
  if (val < 60) return 'var(--amber)'
  if (val < 80) return 'var(--blue)'
  return 'var(--accent)'
}

export function scoreLabel(score: number): string {
  if (score < 40) return 'Not ready'
  if (score < 60) return 'Early stage'
  if (score < 80) return 'Good fit'
  return 'Strong candidate'
}

export function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${Math.max(1, mins)}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

export function formatUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(value)
}

export function formatStat(value: number | null | undefined, digits = 3): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return value.toFixed(digits)
}

export function studentDisplayName(student: DiagnosticRow['students']): string {
  return student?.name ?? student?.full_name ?? 'Student'
}

export function isReviewed(row: DiagnosticRow): boolean {
  return row.status === 'approved' || row.status === 'rejected'
}
