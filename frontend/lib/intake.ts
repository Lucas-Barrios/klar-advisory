// Client for the intake v2 endpoints. Every call degrades gracefully: the form
// must keep working against a backend that does not have /api/intake yet.

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

export type GermanLevel = 'none' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
export type TradeCluster = 'hospitality' | 'skilled_trades' | 'logistics' | 'care' | 'other'

export type Trade = {
  slug: string
  beruf: string
  trade_cluster: TradeCluster
  label_en: string
  label_es: string
  min_german_level: GermanLevel
  needs_driving_licence: boolean
}

export type PrecheckStatus = 'met' | 'in_progress' | 'missing' | 'unconfirmed'
export type PrecheckVerdict = 'ready' | 'on_track' | 'not_yet' | 'too_young'
export type Precheck = {
  verdict: PrecheckVerdict
  items: { code: 'age' | 'school_certificate' | 'german_level' | 'german_certificate'; status: PrecheckStatus }[]
  target_german_level: GermanLevel
}

const TIMEOUT_MS = 8000

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`${API_URL}${path}`, { ...init, signal: controller.signal })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** Active occupations ordered by demand, or null if the backend has no list. */
export async function fetchTrades(): Promise<Trade[] | null> {
  const data = await fetchJson<{ trades: Trade[] }>('/api/intake/trades')
  return data?.trades?.length ? data.trades : null
}

/** Instant eligibility answer, or null if unavailable (the form then skips the verdict). */
export async function fetchPrecheck(body: {
  age: number | null
  has_school_leaving_certificate: boolean | null
  german_level: GermanLevel
  german_certified: boolean | null
  target_occupation: string | null
}): Promise<Precheck | null> {
  return fetchJson<Precheck>('/api/intake/precheck', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export async function joinWaitlist(body: { email: string; pathway: string; country?: string }): Promise<boolean> {
  const res = await fetchJson<{ success: boolean }>('/api/early-access', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, source: 'intake_exit' }),
  })
  return Boolean(res?.success)
}

export const GERMAN_LEVELS: GermanLevel[] = ['none', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2']

export function germanIndex(level: GermanLevel | undefined): number {
  return Math.max(0, GERMAN_LEVELS.indexOf(level ?? 'none'))
}
