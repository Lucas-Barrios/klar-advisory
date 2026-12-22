'use client'
import { useStoredValue, writeStored } from '@/lib/browserStore'

import { useCallback, useEffect, useState } from 'react'
import { Button, Card, colors, euro, Field, H1, H2, inputStyle, Muted, Page, StatusPill } from '@/components/ui'
import { apiFetch } from '@/lib/api'

const TOKEN_KEY = 'klar_employer_token'

type PortalData = { employer: Employer; positions: Position[]; cards: CandidateCard[] }

/** Everything the portal shows, or the error to display. Never throws. */
async function fetchPortal(token: string): Promise<PortalData | Error> {
  try {
    const [employer, positions, cards] = await Promise.all([
      apiFetch<Employer>('/api/employer/me', token),
      apiFetch<Position[]>('/api/employer/positions', token),
      apiFetch<CandidateCard[]>('/api/employer/candidates', token),
    ])
    return { employer, positions, cards }
  } catch (e) {
    return e instanceof Error ? e : new Error('Could not load your portal')
  }
}

type Employer = { id: string; legal_name: string; city?: string; sector: string; fee_schedule?: Record<string, number> }
type Position = {
  id: string
  beruf: string
  trade_cluster: string
  city?: string
  start_date?: string
  seats: number
  min_german_level: string
  status: string
}
type CandidateCard = {
  introduction_id: string
  position_id: string
  status: string
  match_score?: number | null
  match_reasons: string[]
  consultant_note?: string | null
  employer_note?: string
  candidate: {
    first_name: string
    country?: string
    age?: number | null
    german_level?: string
    german_course_enrolled?: boolean | null
    education_level?: string
    field_of_study?: string | null
    work_experience_years?: number | null
    trade_interests: string[]
    timeline?: string | null
  }
  readiness: { overall_score?: number; language?: number; education?: number; pathway_fit?: number }
}

// What an employer can do next from each status (consultant confirms the rest).
const NEXT_ACTIONS: Record<string, { decision: string; label: string; variant?: 'primary' | 'ghost' | 'danger' }[]> = {
  shared: [
    { decision: 'interested', label: 'Interested — arrange interview' },
    { decision: 'declined', label: 'Not a fit', variant: 'danger' },
  ],
  interested: [
    { decision: 'interviewing', label: 'Interview held' },
    { decision: 'declined', label: 'Not a fit', variant: 'danger' },
  ],
  interviewing: [
    { decision: 'contract_signed', label: 'Training contract signed' },
    { decision: 'declined', label: 'Not a fit', variant: 'danger' },
  ],
}

const REASON_LABELS: Record<string, string> = {
  german_meets_requirement: 'German meets your requirement',
  german_one_level_below: 'German one level below — in a course',
  trade_interest_matches: 'Chose your field',
  trade_interest_unknown: 'Field open',
  trade_interest_differs: 'Prefers another field',
  readiness_score_applied: 'Reviewed readiness score',
  timeline_fits_start_date: 'Can arrive before your start date',
  start_date_earlier_than_candidate_timeline: 'Start date may be tight',
  start_date_unknown: 'Start date not set',
}

const TRADES = ['hospitality', 'skilled_trades', 'logistics', 'care', 'other']
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

export default function EmployerPortal() {
  const [token, setToken] = useStoredValue('session', TOKEN_KEY)
  const [tokenInput, setTokenInput] = useState('')
  const [employer, setEmployer] = useState<Employer | null>(null)
  const [positions, setPositions] = useState<Position[]>([])
  const [cards, setCards] = useState<CandidateCard[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [newPos, setNewPos] = useState({
    beruf: '',
    trade_cluster: 'hospitality',
    city: '',
    start_date: '',
    min_german_level: 'B1',
    seats: 1,
  })

  // Invite links look like /portal?token=klar_emp_...; move the token out of the URL.
  useEffect(() => {
    const url = new URL(window.location.href)
    const fromUrl = url.searchParams.get('token')
    if (fromUrl) {
      writeStored('session', TOKEN_KEY, fromUrl)
      url.searchParams.delete('token')
      window.history.replaceState({}, '', url.toString())
    }
  }, [])

  const apply = useCallback((result: PortalData | Error) => {
    if (result instanceof Error) {
      setError(result.message)
      setEmployer(null)
      return
    }
    setError(null)
    setEmployer(result.employer)
    setPositions(result.positions)
    setCards(result.cards)
  }, [])

  const load = useCallback((t: string) => fetchPortal(t).then(apply), [apply])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    fetchPortal(token).then((result) => {
      if (!cancelled) apply(result)
    })
    return () => {
      cancelled = true
    }
  }, [token, apply])

  const decide = async (introductionId: string, decision: string) => {
    if (!token) return
    const note =
      decision === 'declined'
        ? (window.prompt('Optional: why is this not a fit? (helps us improve matches)') ?? undefined)
        : undefined
    setBusy(introductionId)
    try {
      await apiFetch(`/api/employer/candidates/${introductionId}/decision`, token, {
        method: 'POST',
        body: JSON.stringify({ decision, note }),
      })
      await load(token)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save')
    } finally {
      setBusy(null)
    }
  }

  const addPosition = async () => {
    if (!token || !newPos.beruf.trim()) return
    setBusy('new-position')
    try {
      await apiFetch('/api/employer/positions', token, {
        method: 'POST',
        body: JSON.stringify({ ...newPos, start_date: newPos.start_date || null, city: newPos.city || null }),
      })
      setNewPos({ ...newPos, beruf: '', city: '', start_date: '' })
      await load(token)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add position')
    } finally {
      setBusy(null)
    }
  }

  const logout = () => {
    setToken(null)
    setEmployer(null)
  }

  if (!token || (!employer && error)) {
    return (
      <Page width={480}>
        <Card style={{ marginTop: 60 }}>
          <H2>Employer portal</H2>
          <Muted style={{ marginBottom: 16 }}>
            Open the invite link from your Klar consultant, or paste your access key below.
          </Muted>
          {error && <p style={{ color: colors.danger, fontSize: '0.8125rem' }}>{error}</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const t = tokenInput.trim()
              if (!t) return
              setToken(t)
            }}
            style={{ display: 'grid', gap: 12 }}
          >
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="klar_emp_…"
              style={inputStyle}
            />
            <Button type="submit">Open portal</Button>
          </form>
        </Card>
      </Page>
    )
  }

  if (!employer)
    return (
      <Page>
        <Muted>Loading…</Muted>
      </Page>
    )

  const positionName = (id: string) => positions.find((p) => p.id === id)?.beruf ?? 'Position'
  const active = cards.filter((c) => !['declined', 'closed'].includes(c.status))
  const archived = cards.filter((c) => ['declined', 'closed'].includes(c.status))

  return (
    <Page>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 16,
          marginBottom: 28,
        }}
      >
        <div>
          <H1>{employer.legal_name}</H1>
          <Muted>
            Candidates shared by your Klar consultant. Contact details are exchanged through Klar once you are
            interested.
          </Muted>
        </div>
        <Button variant="ghost" onClick={logout}>
          Sign out
        </Button>
      </div>

      {error && <p style={{ color: colors.danger, fontSize: '0.875rem' }}>{error}</p>}

      <H2>Shortlist ({active.length})</H2>
      {active.length === 0 && (
        <Card>
          <Muted>
            No candidates shared yet. Your consultant will add reviewed profiles here as they match your positions.
          </Muted>
        </Card>
      )}
      <div style={{ display: 'grid', gap: 14 }}>
        {active.map((c) => (
          <Card key={c.introduction_id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ color: colors.text, fontWeight: 700, fontSize: '1.0625rem' }}>
                    {c.candidate.first_name}
                    {c.candidate.country ? ` · ${c.candidate.country}` : ''}
                    {c.candidate.age ? ` · ${c.candidate.age}` : ''}
                  </span>
                  <StatusPill status={c.status} />
                </div>
                <Muted style={{ marginTop: 4 }}>For: {positionName(c.position_id)}</Muted>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: colors.text, fontWeight: 700, fontSize: '1.5rem' }}>
                  {c.readiness.overall_score ?? '–'}
                </div>
                <div style={{ color: colors.faint, fontSize: '0.6875rem' }}>READINESS · REVIEWED</div>
              </div>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 10,
                margin: '16px 0',
              }}
            >
              {[
                [
                  'German',
                  `${c.candidate.german_level ?? '–'}${c.candidate.german_course_enrolled ? ' (in course)' : ''}`,
                ],
                ['Education', c.candidate.education_level ?? '–'],
                [
                  'Experience',
                  c.candidate.work_experience_years == null ? '–' : `${c.candidate.work_experience_years} yrs`,
                ],
                ['Field', c.candidate.trade_interests.join(', ') || '–'],
              ].map(([k, v]) => (
                <div key={k}>
                  <div
                    style={{ color: colors.faint, fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase' }}
                  >
                    {k}
                  </div>
                  <div style={{ color: 'var(--text)', fontSize: '0.875rem' }}>{v}</div>
                </div>
              ))}
            </div>
            {c.match_reasons.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                {c.match_reasons.map((r) => (
                  <span
                    key={r}
                    style={{
                      fontSize: '0.75rem',
                      color: colors.muted,
                      border: `1px solid ${colors.border}`,
                      borderRadius: 9999,
                      padding: '2px 10px',
                    }}
                  >
                    {REASON_LABELS[r] ?? r}
                  </span>
                ))}
              </div>
            )}
            {c.consultant_note && <Muted style={{ marginBottom: 12 }}>Consultant: {c.consultant_note}</Muted>}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(NEXT_ACTIONS[c.status] ?? []).map((a) => (
                <Button
                  key={a.decision}
                  variant={a.variant ?? 'primary'}
                  disabled={busy === c.introduction_id}
                  onClick={() => decide(c.introduction_id, a.decision)}
                >
                  {a.label}
                </Button>
              ))}
              {!NEXT_ACTIONS[c.status] && (
                <Muted>Your consultant is handling the next step (visa, arrival, probation).</Muted>
              )}
            </div>
          </Card>
        ))}
      </div>

      <div
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20, marginTop: 40 }}
      >
        <Card>
          <H2>Your Ausbildung places</H2>
          {positions.length === 0 && <Muted>No positions yet.</Muted>}
          {positions.map((p) => (
            <div
              key={p.id}
              style={{
                borderTop: `1px solid ${colors.border}`,
                padding: '10px 0',
                display: 'flex',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <div>
                <div style={{ color: colors.text, fontWeight: 600, fontSize: '0.9375rem' }}>{p.beruf}</div>
                <Muted>
                  {[
                    p.city,
                    p.start_date && `start ${p.start_date}`,
                    `German ${p.min_german_level}+`,
                    `${p.seats} seat${p.seats > 1 ? 's' : ''}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Muted>
              </div>
              <StatusPill status={p.status} />
            </div>
          ))}
        </Card>
        <Card>
          <H2>Add a place</H2>
          <div style={{ display: 'grid', gap: 10 }}>
            <Field label="Occupation (Ausbildungsberuf)">
              <input
                style={inputStyle}
                value={newPos.beruf}
                onChange={(e) => setNewPos({ ...newPos, beruf: e.target.value })}
                placeholder="e.g. Hotelfachmann/-frau"
              />
            </Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Field label="Field">
                <select
                  style={inputStyle}
                  value={newPos.trade_cluster}
                  onChange={(e) => setNewPos({ ...newPos, trade_cluster: e.target.value })}
                >
                  {TRADES.map((t) => (
                    <option key={t} value={t}>
                      {t.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Minimum German">
                <select
                  style={inputStyle}
                  value={newPos.min_german_level}
                  onChange={(e) => setNewPos({ ...newPos, min_german_level: e.target.value })}
                >
                  {LEVELS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </Field>
              <Field label="City">
                <input
                  style={inputStyle}
                  value={newPos.city}
                  onChange={(e) => setNewPos({ ...newPos, city: e.target.value })}
                />
              </Field>
              <Field label="Start date">
                <input
                  type="date"
                  style={inputStyle}
                  value={newPos.start_date}
                  onChange={(e) => setNewPos({ ...newPos, start_date: e.target.value })}
                />
              </Field>
            </div>
            <Button onClick={addPosition} disabled={!newPos.beruf.trim() || busy === 'new-position'}>
              Add place
            </Button>
          </div>
        </Card>
      </div>

      {archived.length > 0 && (
        <details style={{ marginTop: 32 }}>
          <summary style={{ color: colors.muted, cursor: 'pointer', fontSize: '0.875rem' }}>
            Archived ({archived.length})
          </summary>
          <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
            {archived.map((c) => (
              <Card key={c.introduction_id} style={{ padding: 12, display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: colors.muted }}>
                  {c.candidate.first_name} · {positionName(c.position_id)}
                </span>
                <StatusPill status={c.status} />
              </Card>
            ))}
          </div>
        </details>
      )}

      {employer.fee_schedule && (
        <Muted style={{ marginTop: 40, fontSize: '0.75rem' }}>
          Your terms: {euro(employer.fee_schedule.contract_signed)} at contract signing ·{' '}
          {euro(employer.fee_schedule.started)} at start · {euro(employer.fee_schedule.probation_passed)} after
          probation. Candidates are never charged.
        </Muted>
      )}
    </Page>
  )
}
