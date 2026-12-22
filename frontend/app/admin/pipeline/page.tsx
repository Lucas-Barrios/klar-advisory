'use client'

import Link from 'next/link'
import { useAdminToken } from '@/lib/adminSession'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button, Card, colors, euro, Field, H1, H2, inputStyle, Muted, Page, StatusPill } from '@/components/ui'
import { apiFetch } from '@/lib/api'

type Employer = { id: string; legal_name: string; city?: string; sector: string; status: string; contact_name?: string }
type Position = {
  id: string
  employer_id: string
  beruf: string
  trade_cluster: string
  city?: string
  start_date?: string
  min_german_level: string
  seats: number
  status: string
}
type Student = {
  id: string
  name?: string
  country?: string
  german_level?: string
  trade_interests?: string[]
  age?: number
}
type PoolEntry = {
  student: Student
  diagnostic?: { overall_score?: number }
  eligibility: { eligible: boolean; failed: string[]; flags: string[] }
}
type Suggestion = {
  student: Student
  diagnostic?: { overall_score?: number }
  match: { score: number; reasons: string[] }
}
type Introduction = {
  id: string
  position_id: string
  employer_id: string
  student_id: string
  status: string
  match_score?: number
  updated_at?: string
  closed_reason?: string
}
type FeeEvent = {
  id: string
  introduction_id: string | null
  employer_id: string
  milestone: string
  amount_eur_cents: number
  status: string
  created_at: string
}
type Summary = {
  candidates_consented: number
  candidates_eligible: number
  introductions_by_status: Record<string, number>
  introductions_reached: Record<string, number>
  employers_by_status: Record<string, number>
  fees_eur_cents: Record<string, number>
}

// Consultant moves per status. Employer-side moves are also allowed here so a
// consultant can record decisions made by phone.
const ADMIN_NEXT: Record<string, string[]> = {
  proposed: ['shared'],
  shared: ['interested', 'declined'],
  interested: ['interviewing', 'declined'],
  interviewing: ['contract_signed', 'declined'],
  contract_signed: ['visa_granted'],
  visa_granted: ['started'],
  started: ['probation_passed'],
}
type PipelineData = {
  summary: Summary
  employers: Employer[]
  positions: Position[]
  pool: PoolEntry[]
  intros: Introduction[]
  fees: FeeEvent[]
}

/** Everything the console shows, or the error to display. Never throws. */
async function fetchPipeline(token: string): Promise<PipelineData | Error> {
  try {
    const [summary, employers, positions, pool, intros, fees] = await Promise.all([
      apiFetch<Summary>('/api/admin/pipeline/summary', token),
      apiFetch<Employer[]>('/api/admin/employers', token),
      apiFetch<Position[]>('/api/admin/positions', token),
      apiFetch<PoolEntry[]>('/api/admin/pool?include_ineligible=true', token),
      apiFetch<Introduction[]>('/api/admin/introductions', token),
      apiFetch<{ events: FeeEvent[] }>('/api/admin/fees', token),
    ])
    return { summary, employers, positions, pool, intros, fees: fees.events }
  } catch (e) {
    return e instanceof Error ? e : new Error('Request failed')
  }
}

const TERMINAL = ['declined', 'probation_passed', 'closed']
const FUNNEL = [
  'proposed',
  'shared',
  'interested',
  'interviewing',
  'contract_signed',
  'visa_granted',
  'started',
  'probation_passed',
]

export default function PipelineConsole() {
  const [token] = useAdminToken()
  const [summary, setSummary] = useState<Summary | null>(null)
  const [employers, setEmployers] = useState<Employer[]>([])
  const [positions, setPositions] = useState<Position[]>([])
  const [pool, setPool] = useState<PoolEntry[]>([])
  const [intros, setIntros] = useState<Introduction[]>([])
  const [fees, setFees] = useState<FeeEvent[]>([])
  const [selectedEmployer, setSelectedEmployer] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<{ positionId: string; items: Suggestion[] } | null>(null)
  const [inviteLink, setInviteLink] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [newEmployer, setNewEmployer] = useState({
    legal_name: '',
    city: '',
    sector: 'hospitality',
    status: 'prospect',
    contact_name: '',
    contact_email: '',
  })
  const [newPos, setNewPos] = useState({
    beruf: '',
    trade_cluster: 'hospitality',
    city: '',
    start_date: '',
    min_german_level: 'B1',
    seats: 1,
  })

  const run = useCallback(async <T,>(fn: () => Promise<T>) => {
    setError(null)
    try {
      return await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed')
      return undefined
    }
  }, [])

  const apply = useCallback((result: PipelineData | Error) => {
    if (result instanceof Error) {
      setError(result.message)
      return
    }
    setError(null)
    setSummary(result.summary)
    setEmployers(result.employers)
    setPositions(result.positions)
    setPool(result.pool)
    setIntros(result.intros)
    setFees(result.fees)
    setSelectedEmployer((cur) => cur ?? result.employers[0]?.id ?? null)
  }, [])

  const load = useCallback(async () => {
    if (token) apply(await fetchPipeline(token))
  }, [token, apply])

  useEffect(() => {
    if (!token) return
    let cancelled = false
    fetchPipeline(token).then((result) => {
      if (!cancelled) apply(result)
    })
    return () => {
      cancelled = true
    }
  }, [token, apply])

  const studentsById = useMemo(() => Object.fromEntries(pool.map((p) => [p.student.id, p.student])), [pool])
  const employerName = (id: string) => employers.find((e) => e.id === id)?.legal_name ?? '—'
  const positionName = (id: string) => positions.find((p) => p.id === id)?.beruf ?? '—'

  if (!token) {
    return (
      <Page width={520}>
        <Card style={{ marginTop: 60 }}>
          <H2>Pipeline console</H2>
          <Muted>
            Sign in on the{' '}
            <Link href="/admin" style={{ color: colors.blue }}>
              admin dashboard
            </Link>{' '}
            first, then come back here.
          </Muted>
        </Card>
      </Page>
    )
  }

  const post = (path: string, body: unknown, method = 'POST') =>
    run(async () => {
      const result = await apiFetch(path, token, { method, body: JSON.stringify(body) })
      await load()
      return result
    })

  const createEmployer = () =>
    newEmployer.legal_name.trim() &&
    post('/api/admin/employers', {
      ...newEmployer,
      city: newEmployer.city || null,
      contact_name: newEmployer.contact_name || null,
      contact_email: newEmployer.contact_email || null,
    }).then(() => setNewEmployer({ ...newEmployer, legal_name: '', city: '', contact_name: '', contact_email: '' }))

  const issueLink = async (employerId: string) => {
    const result = (await post(`/api/admin/employers/${employerId}/tokens`, {
      label: 'invite',
      expires_in_days: 90,
    })) as { token: string } | undefined
    if (result?.token) setInviteLink(`${window.location.origin}/portal?token=${result.token}`)
  }

  const createPosition = () =>
    selectedEmployer &&
    newPos.beruf.trim() &&
    post(`/api/admin/employers/${selectedEmployer}/positions`, {
      ...newPos,
      city: newPos.city || null,
      start_date: newPos.start_date || null,
    }).then(() => setNewPos({ ...newPos, beruf: '', city: '', start_date: '' }))

  const findCandidates = (positionId: string) =>
    run(async () => {
      const items = await apiFetch<Suggestion[]>(`/api/admin/positions/${positionId}/suggestions`, token)
      setSuggestions({ positionId, items })
    })

  const propose = async (positionId: string, studentId: string) => {
    const note = window.prompt('Note for the employer (optional, shown on the candidate card):') ?? undefined
    await post('/api/admin/introductions', {
      position_id: positionId,
      student_id: studentId,
      consultant_note: note || undefined,
    })
    await findCandidates(positionId)
  }

  const move = (id: string, to: string) => {
    const payload: Record<string, string | undefined> = { to }
    if (to === 'closed') {
      const reason = window.prompt('Reason for closing (e.g. candidate dropped out, visa refused):')
      if (!reason) return
      payload.closed_reason = reason
    }
    return post(`/api/admin/introductions/${id}/transition`, payload)
  }

  const employerPositions = positions.filter((p) => p.employer_id === selectedEmployer)

  return (
    <Page width={1200}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <H1>Pipeline</H1>
          <Muted>Employers, places, the consenting candidate pool, introductions and the employer fee ledger.</Muted>
        </div>
        <Link href="/admin" style={{ color: colors.blue, fontSize: '0.875rem' }}>
          ← Diagnostics review
        </Link>
      </div>
      {error && (
        <Card style={{ borderColor: 'rgba(248,113,113,0.4)', marginBottom: 16 }}>
          <span style={{ color: colors.danger, fontSize: '0.875rem' }}>{error}</span>
        </Card>
      )}

      {/* Funnel: cumulative — how many introductions ever reached each stage */}
      {summary && (
        <Card style={{ marginBottom: 24 }}>
          <Muted style={{ marginBottom: 12, fontSize: '0.75rem' }}>
            Funnel · introductions that reached each stage
          </Muted>
          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            {[
              ['Consented', summary.candidates_consented],
              ['Eligible', summary.candidates_eligible],
              ...FUNNEL.map((s) => [s.replace(/_/g, ' '), summary.introductions_reached?.[s] ?? 0] as [string, number]),
            ].map(([label, n]) => (
              <div key={label as string}>
                <div style={{ color: colors.text, fontSize: '1.5rem', fontWeight: 700 }}>{n}</div>
                <div
                  style={{ color: colors.faint, fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase' }}
                >
                  {label}
                </div>
              </div>
            ))}
            <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
              <div style={{ color: colors.text, fontSize: '1.5rem', fontWeight: 700 }}>
                {euro(summary.fees_eur_cents.outstanding)}
              </div>
              <div style={{ color: colors.faint, fontSize: '0.6875rem', fontWeight: 700 }}>
                OUTSTANDING · {euro(summary.fees_eur_cents.paid)} PAID
              </div>
            </div>
          </div>
        </Card>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 1fr) 2fr', gap: 20, alignItems: 'start' }}>
        {/* Employers */}
        <Card>
          <H2>Employers</H2>
          <div style={{ display: 'grid', gap: 6, marginBottom: 16 }}>
            {employers.map((e) => (
              <button
                key={e.id}
                onClick={() => {
                  setSelectedEmployer(e.id)
                  setSuggestions(null)
                  setInviteLink(null)
                }}
                style={{
                  textAlign: 'left',
                  background: selectedEmployer === e.id ? 'rgba(141,184,255,0.12)' : 'transparent',
                  border: `1px solid ${selectedEmployer === e.id ? 'rgba(141,184,255,0.4)' : colors.border}`,
                  borderRadius: 10,
                  padding: '8px 10px',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <span style={{ color: colors.text, fontSize: '0.875rem' }}>
                  {e.legal_name}
                  <br />
                  <span style={{ color: colors.faint, fontSize: '0.75rem' }}>
                    {[e.city, e.sector].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <StatusPill status={e.status} />
              </button>
            ))}
            {employers.length === 0 && <Muted>No employers yet.</Muted>}
          </div>
          <div style={{ display: 'grid', gap: 8, borderTop: `1px solid ${colors.border}`, paddingTop: 14 }}>
            <Field label="Company (legal name)">
              <input
                style={inputStyle}
                value={newEmployer.legal_name}
                onChange={(e) => setNewEmployer({ ...newEmployer, legal_name: e.target.value })}
              />
            </Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <Field label="City">
                <input
                  style={inputStyle}
                  value={newEmployer.city}
                  onChange={(e) => setNewEmployer({ ...newEmployer, city: e.target.value })}
                />
              </Field>
              <Field label="Sector">
                <select
                  style={inputStyle}
                  value={newEmployer.sector}
                  onChange={(e) => setNewEmployer({ ...newEmployer, sector: e.target.value })}
                >
                  {['hospitality', 'skilled_trades', 'logistics', 'care', 'other'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
              <Field label="Contact">
                <input
                  style={inputStyle}
                  value={newEmployer.contact_name}
                  onChange={(e) => setNewEmployer({ ...newEmployer, contact_name: e.target.value })}
                />
              </Field>
              <Field label="Status">
                <select
                  style={inputStyle}
                  value={newEmployer.status}
                  onChange={(e) => setNewEmployer({ ...newEmployer, status: e.target.value })}
                >
                  {['prospect', 'loi', 'active', 'paused'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Button onClick={createEmployer} disabled={!newEmployer.legal_name.trim()}>
              Add employer
            </Button>
          </div>
        </Card>

        {/* Selected employer: places + suggestions */}
        <Card>
          {selectedEmployer ? (
            <>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  marginBottom: 12,
                }}
              >
                <H2>{employerName(selectedEmployer)}</H2>
                <div style={{ display: 'flex', gap: 8 }}>
                  {['prospect', 'loi', 'active', 'paused'].map((s) => (
                    <Button
                      key={s}
                      variant="ghost"
                      onClick={() => post(`/api/admin/employers/${selectedEmployer}`, { status: s }, 'PATCH')}
                    >
                      {s}
                    </Button>
                  ))}
                  <Button onClick={() => issueLink(selectedEmployer)}>Invite link</Button>
                </div>
              </div>
              {inviteLink && (
                <Card style={{ marginBottom: 14, borderColor: 'rgba(76,195,138,0.4)' }}>
                  <Muted>Shown once — copy it now and send it to the employer contact:</Muted>
                  <code
                    style={{
                      display: 'block',
                      color: 'var(--green)',
                      fontSize: '0.75rem',
                      wordBreak: 'break-all',
                      marginTop: 6,
                    }}
                  >
                    {inviteLink}
                  </code>
                  <div style={{ marginTop: 8 }}>
                    <Button variant="ghost" onClick={() => navigator.clipboard.writeText(inviteLink)}>
                      Copy
                    </Button>
                  </div>
                </Card>
              )}
              {employerPositions.map((p) => (
                <div key={p.id} style={{ borderTop: `1px solid ${colors.border}`, padding: '12px 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                    <div>
                      <div style={{ color: colors.text, fontWeight: 600 }}>{p.beruf}</div>
                      <Muted>
                        {[
                          p.trade_cluster,
                          p.city,
                          p.start_date && `start ${p.start_date}`,
                          `German ${p.min_german_level}+`,
                          `${p.seats} seat(s)`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Muted>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <StatusPill status={p.status} />
                      {p.status === 'open' && <Button onClick={() => findCandidates(p.id)}>Find candidates</Button>}
                    </div>
                  </div>
                  {suggestions?.positionId === p.id && (
                    <div style={{ marginTop: 10, display: 'grid', gap: 6 }}>
                      {suggestions.items.length === 0 && (
                        <Muted>No eligible, unproposed candidates meet this place&apos;s hard requirements.</Muted>
                      )}
                      {suggestions.items.map((s) => (
                        <div
                          key={s.student.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            gap: 8,
                            alignItems: 'center',
                            background: 'rgba(255,255,255,0.03)',
                            borderRadius: 10,
                            padding: '8px 10px',
                          }}
                        >
                          <div>
                            <span style={{ color: colors.text, fontSize: '0.875rem', fontWeight: 600 }}>
                              {s.student.name} · {s.student.country} · {s.student.german_level}
                            </span>
                            <div style={{ color: colors.faint, fontSize: '0.75rem' }}>{s.match.reasons.join(', ')}</div>
                          </div>
                          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                            <span style={{ color: colors.text, fontWeight: 700 }}>{s.match.score}</span>
                            <Button onClick={() => propose(p.id, s.student.id)}>Propose</Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              <div
                style={{
                  borderTop: `1px solid ${colors.border}`,
                  paddingTop: 12,
                  display: 'grid',
                  gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr auto',
                  gap: 8,
                  alignItems: 'end',
                }}
              >
                <Field label="New place: occupation">
                  <input
                    style={inputStyle}
                    value={newPos.beruf}
                    onChange={(e) => setNewPos({ ...newPos, beruf: e.target.value })}
                  />
                </Field>
                <Field label="Field">
                  <select
                    style={inputStyle}
                    value={newPos.trade_cluster}
                    onChange={(e) => setNewPos({ ...newPos, trade_cluster: e.target.value })}
                  >
                    {['hospitality', 'skilled_trades', 'logistics', 'care', 'other'].map((s) => (
                      <option key={s}>{s}</option>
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
                <Field label="Start">
                  <input
                    type="date"
                    style={inputStyle}
                    value={newPos.start_date}
                    onChange={(e) => setNewPos({ ...newPos, start_date: e.target.value })}
                  />
                </Field>
                <Field label="Min. German">
                  <select
                    style={inputStyle}
                    value={newPos.min_german_level}
                    onChange={(e) => setNewPos({ ...newPos, min_german_level: e.target.value })}
                  >
                    {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </select>
                </Field>
                <Button onClick={createPosition} disabled={!newPos.beruf.trim()}>
                  Add
                </Button>
              </div>
            </>
          ) : (
            <Muted>Add or select an employer.</Muted>
          )}
        </Card>
      </div>

      {/* Introductions */}
      <Card style={{ marginTop: 20 }}>
        <H2>Introductions</H2>
        {intros.length === 0 && <Muted>None yet. Use “Find candidates” on an open place.</Muted>}
        <div style={{ display: 'grid', gap: 6 }}>
          {intros.map((i) => {
            const s = studentsById[i.student_id]
            return (
              <div
                key={i.id}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1.4fr 1.4fr 0.5fr auto auto',
                  gap: 10,
                  alignItems: 'center',
                  borderTop: `1px solid ${colors.border}`,
                  paddingTop: 8,
                }}
              >
                <span style={{ color: colors.text, fontSize: '0.875rem' }}>
                  {s?.name ?? 'Candidate (consent withdrawn)'}
                </span>
                <span style={{ color: colors.muted, fontSize: '0.8125rem' }}>
                  {employerName(i.employer_id)} · {positionName(i.position_id)}
                </span>
                <span style={{ color: colors.text, fontSize: '0.8125rem' }}>{i.match_score ?? '–'}</span>
                <StatusPill status={i.status} />
                <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                  {(ADMIN_NEXT[i.status] ?? []).map((to) => (
                    <Button key={to} variant={to === 'declined' ? 'danger' : 'primary'} onClick={() => move(i.id, to)}>
                      {to.replace(/_/g, ' ')}
                    </Button>
                  ))}
                  {!TERMINAL.includes(i.status) && (
                    <Button variant="ghost" onClick={() => move(i.id, 'closed')}>
                      close
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Fee ledger */}
      <Card style={{ marginTop: 20 }}>
        <H2>Employer fee ledger</H2>
        {fees.length === 0 && <Muted>Fees appear automatically at contract signing, start and probation.</Muted>}
        <div style={{ display: 'grid', gap: 6 }}>
          {fees.map((f) => (
            <div
              key={f.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '1.5fr 1fr 0.8fr auto auto',
                gap: 10,
                alignItems: 'center',
                borderTop: `1px solid ${colors.border}`,
                paddingTop: 8,
              }}
            >
              <span style={{ color: colors.text, fontSize: '0.875rem' }}>{employerName(f.employer_id)}</span>
              <span style={{ color: colors.muted, fontSize: '0.8125rem' }}>{f.milestone.replace(/_/g, ' ')}</span>
              <span style={{ color: colors.text, fontWeight: 600 }}>{euro(f.amount_eur_cents)}</span>
              <StatusPill status={f.status} />
              <div style={{ display: 'flex', gap: 6 }}>
                {f.status === 'due' && (
                  <Button
                    variant="ghost"
                    onClick={() => post(`/api/admin/fees/${f.id}`, { status: 'invoiced' }, 'PATCH')}
                  >
                    invoiced
                  </Button>
                )}
                {['due', 'invoiced'].includes(f.status) && (
                  <Button onClick={() => post(`/api/admin/fees/${f.id}`, { status: 'paid' }, 'PATCH')}>paid</Button>
                )}
                {['due', 'invoiced'].includes(f.status) && (
                  <Button
                    variant="ghost"
                    onClick={() => post(`/api/admin/fees/${f.id}`, { status: 'waived' }, 'PATCH')}
                  >
                    waive
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Pool */}
      <Card style={{ marginTop: 20 }}>
        <H2>Candidate pool (consented)</H2>
        <div style={{ display: 'grid', gap: 6 }}>
          {pool.map((p) => (
            <div
              key={p.student.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '1.2fr 0.6fr 0.4fr 0.4fr 2fr',
                gap: 10,
                alignItems: 'center',
                borderTop: `1px solid ${colors.border}`,
                paddingTop: 8,
              }}
            >
              <span style={{ color: colors.text, fontSize: '0.875rem' }}>{p.student.name}</span>
              <span style={{ color: colors.muted, fontSize: '0.8125rem' }}>{p.student.country}</span>
              <span style={{ color: colors.text, fontSize: '0.8125rem' }}>{p.student.german_level}</span>
              <span style={{ color: colors.text, fontSize: '0.8125rem' }}>{p.diagnostic?.overall_score ?? '–'}</span>
              <span style={{ fontSize: '0.75rem', color: p.eligibility.eligible ? 'var(--green)' : colors.danger }}>
                {p.eligibility.eligible ? 'eligible' : p.eligibility.failed.join(', ')}
                {p.eligibility.flags.length > 0 && (
                  <span style={{ color: 'var(--amber)' }}> · {p.eligibility.flags.join(', ')}</span>
                )}
              </span>
            </div>
          ))}
          {pool.length === 0 && <Muted>No candidate has opted in yet.</Muted>}
        </div>
      </Card>
    </Page>
  )
}
