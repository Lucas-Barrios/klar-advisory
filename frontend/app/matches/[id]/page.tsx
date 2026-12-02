import MatchesClient from './MatchesClient'
import CandidateNotice from '@/components/CandidateNotice'
import { API_URL } from '@/lib/api'

const FETCH_TIMEOUT_MS = 8000

async function fetchJson<T>(url: string): Promise<T | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    const res = await fetch(url, { cache: 'no-store', signal: controller.signal })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

type DiagnosticResult = { status: string; students?: { name?: string | null } | null }
type MatchesResult = {
  matched_positions: {
    refnr: string
    titel: string | null
    arbeitgeber: string | null
    ort: string | null
    eintrittsdatum: string | null
    application_url: string | null
    fit_explanation: string
    estimated_german_level_needed: string
    german_level_concern: boolean | string
    urgency_note: string
  }[]
  reasoning_summary: string | null
  status: string
  matches_unlocked?: boolean
  locked_count?: number
}

export default async function MatchesPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params

  const [diagnostic, matches] = await Promise.all([
    fetchJson<DiagnosticResult>(`${API_URL}/api/diagnostic/${id}/result`),
    fetchJson<MatchesResult>(`${API_URL}/api/diagnostic/${id}/matches`),
  ])

  if (!diagnostic || diagnostic.status !== 'approved') return <CandidateNotice kind="matchesPending" id={id} />

  const studentName = diagnostic.students?.name ?? ''

  return <MatchesClient id={id} studentName={studentName} matches={matches} />
}
