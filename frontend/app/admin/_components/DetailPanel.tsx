'use client'

import { DIMENSION_LABELS, countryFlag, scoreColor, scoreLabel, studentDisplayName } from '../_lib/format'
import type { DiagnosticRow } from '../_lib/types'
import { MatchedPositionsSection } from './MatchedPositions'
import { PathwayBadge, ScoreBar, ScoreRing } from './bits'
import { CheckCircle2 } from 'lucide-react'
import { useRef, useState } from 'react'

export function DetailPanel({
  row,
  notes,
  onNotesChange,
  onApprove,
  onReject,
  onMarkBooked,
  adminToken,
}: {
  row: DiagnosticRow
  notes: string
  onNotesChange: (v: string) => void
  onApprove: (id: string, notes: string) => Promise<void>
  onReject: (id: string, notes: string) => Promise<void>
  onMarkBooked: (id: string) => Promise<void>
  adminToken: string
}) {
  const [busy, setBusy] = useState(false)
  const [bookingBusy, setBookingBusy] = useState(false)
  const [roadmapOpen, setRoadmapOpen] = useState(true)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Reset roadmap open state when row changes
  // Parent renders with key={row.id}, so each report opens with the roadmap expanded.

  async function act(fn: (id: string, n: string) => Promise<void>) {
    setBusy(true)
    await fn(row.id, notes)
    setBusy(false)
  }

  const score = row.overall_score

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Scrollable content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '24px 28px' }}>
        {/* Profile header */}
        <div
          className="glass"
          style={{
            borderRadius: '16px',
            padding: '20px',
            marginBottom: '24px',
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          {score !== null && score !== undefined && <ScoreRing score={score} size={72} />}
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2
              style={{
                fontSize: '1.5rem',
                fontWeight: 700,
                color: 'var(--text)',
                letterSpacing: '-0.02em',
                marginBottom: '4px',
              }}
            >
              {studentDisplayName(row.students)}
            </h2>
            {row.students?.email && (
              <p
                style={{
                  fontSize: '0.8125rem',
                  color: 'var(--text3)',
                  marginBottom: '8px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {row.students.email}
              </p>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {row.students?.country && (
                <span style={{ fontSize: '0.875rem', color: 'var(--text2)' }}>
                  {countryFlag(row.students.country)} {row.students.country}
                </span>
              )}
              {row.students?.pathway && <PathwayBadge pathway={row.students.pathway} />}
              {score !== null && score !== undefined && (
                <span style={{ fontSize: '0.75rem', fontWeight: 500, color: scoreColor(score) }}>
                  {scoreLabel(score)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Two-column grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '60% 40%', gap: '20px', alignItems: 'start' }}>
          {/* Left column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {row.summary && (
              <div className="glass" style={{ borderRadius: '12px', padding: '16px' }}>
                <p
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--text3)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    marginBottom: '8px',
                  }}
                >
                  AI Summary
                </p>
                <p style={{ fontSize: '0.875rem', color: 'var(--text2)', lineHeight: 1.6 }}>{row.summary}</p>
              </div>
            )}

            {row.next_step_message && (
              <div
                className="glass"
                style={{ borderRadius: '12px', padding: '16px', borderLeft: '3px solid var(--accent)' }}
              >
                <p
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--text3)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    marginBottom: '8px',
                  }}
                >
                  Next Step
                </p>
                <p style={{ fontSize: '0.875rem', color: 'var(--text2)', lineHeight: 1.6 }}>{row.next_step_message}</p>
              </div>
            )}

            {row.roadmap && row.roadmap.length > 0 && (
              <div className="glass" style={{ borderRadius: '12px', padding: '16px' }}>
                <button
                  onClick={() => setRoadmapOpen((o) => !o)}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    marginBottom: roadmapOpen ? '12px' : 0,
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.75rem',
                      color: 'var(--text3)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                    }}
                  >
                    Roadmap ({row.roadmap.length} steps)
                  </span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text3)' }}>{roadmapOpen ? '▲' : '▼'}</span>
                </button>

                {roadmapOpen && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {row.roadmap.map((step, i) => (
                      <div key={i} style={{ display: 'flex', gap: '10px' }}>
                        <div
                          style={{
                            width: '30px',
                            height: '30px',
                            borderRadius: '9999px',
                            background: 'var(--accent-dim)',
                            color: 'var(--accent-light)',
                            fontSize: '0.6875rem',
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          M{step.month}
                        </div>
                        <div style={{ flex: 1 }}>
                          <p
                            style={{
                              fontSize: '0.8125rem',
                              fontWeight: 600,
                              color: 'var(--text)',
                              marginBottom: '2px',
                            }}
                          >
                            {step.title}
                          </p>
                          <p style={{ fontSize: '0.75rem', color: 'var(--text3)', lineHeight: 1.5 }}>
                            {step.description}
                          </p>
                          {step.action_items && step.action_items.length > 0 && (
                            <ul
                              style={{
                                marginTop: '4px',
                                paddingLeft: '14px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '2px',
                              }}
                            >
                              {step.action_items.map((item, j) => (
                                <li key={j} style={{ fontSize: '0.75rem', color: 'var(--text2)' }}>
                                  {item}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {row.recommendations && row.recommendations.length > 0 && (
              <div className="glass" style={{ borderRadius: '12px', padding: '16px' }}>
                <p
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--text3)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    marginBottom: '12px',
                  }}
                >
                  Recommendations
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {row.recommendations.map((rec, i) => (
                    <div
                      key={i}
                      style={{
                        borderRadius: '8px',
                        border: '1px solid var(--line)',
                        padding: '10px',
                        background: 'rgba(255,255,255,0.02)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '8px',
                        }}
                      >
                        <div>
                          <p style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text)' }}>{rec.name}</p>
                          <p style={{ fontSize: '0.75rem', color: 'var(--text3)', marginTop: '2px' }}>{rec.type}</p>
                        </div>
                        {rec.url && (
                          <a
                            href={rec.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: '0.75rem', color: 'var(--accent-light)', flexShrink: 0 }}
                          >
                            View →
                          </a>
                        )}
                      </div>
                      {rec.description && (
                        <p style={{ fontSize: '0.75rem', color: 'var(--text2)', lineHeight: 1.5, marginTop: '6px' }}>
                          {rec.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {row.students?.pathway === 'ausbildung' && (
              <MatchedPositionsSection diagnosticId={row.id} adminToken={adminToken} />
            )}
          </div>

          {/* Right column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {row.dimension_scores && (
              <div className="glass" style={{ borderRadius: '12px', padding: '16px' }}>
                <p
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--text3)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    marginBottom: '12px',
                  }}
                >
                  Dimension Scores
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {DIMENSION_LABELS.map(({ key, label }) => (
                    <ScoreBar key={key} label={label} value={row.dimension_scores![key] ?? 0} />
                  ))}
                </div>
              </div>
            )}

            <div className="glass" style={{ borderRadius: '12px', padding: '16px' }}>
              <label style={{ fontSize: '0.75rem', color: 'var(--text3)', display: 'block', marginBottom: '8px' }}>
                Reviewer Notes
              </label>
              <textarea
                ref={textareaRef}
                value={notes}
                onChange={(e) => {
                  onNotesChange(e.target.value)
                  e.target.style.height = 'auto'
                  e.target.style.height = `${e.target.scrollHeight}px`
                }}
                placeholder="Add review notes (required for rejection)..."
                style={{
                  width: '100%',
                  minHeight: '80px',
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid var(--line)',
                  borderRadius: '8px',
                  color: 'var(--text)',
                  fontSize: '0.875rem',
                  padding: '10px',
                  resize: 'none',
                  overflow: 'hidden',
                  outline: 'none',
                }}
                onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')}
                onBlur={(e) => (e.target.style.borderColor = 'var(--line)')}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Sticky action bar */}
      <div style={{ flexShrink: 0, padding: '16px 28px', borderTop: '1px solid var(--line)', background: 'var(--bg)' }}>
        {row.status === 'approved' ? (
          row.consultation_booked ? (
            <div
              style={{
                borderRadius: '12px',
                border: '1px solid rgba(255,194,14,0.3)',
                background: 'rgba(255,194,14,0.08)',
                color: 'var(--accent-light)',
                fontSize: '0.875rem',
                fontWeight: 600,
                padding: '14px',
                textAlign: 'center',
              }}
            >
              <CheckCircle2 size={16} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '6px' }} />
              Booked ✓
            </div>
          ) : (
            <button
              onClick={async () => {
                setBookingBusy(true)
                await onMarkBooked(row.id)
                setBookingBusy(false)
              }}
              disabled={bookingBusy}
              style={{
                background: 'rgba(255,194,14,0.12)',
                border: '1px solid rgba(255,194,14,0.35)',
                borderRadius: '12px',
                color: 'var(--accent-light)',
                fontSize: '0.9375rem',
                fontWeight: 600,
                padding: '14px',
                width: '100%',
                cursor: bookingBusy ? 'not-allowed' : 'pointer',
                opacity: bookingBusy ? 0.5 : 1,
                minHeight: '48px',
                transition: 'filter 0.15s ease',
              }}
              onMouseEnter={(e) => {
                if (!bookingBusy) e.currentTarget.style.filter = 'brightness(1.12)'
              }}
              onMouseLeave={(e) => {
                if (!bookingBusy) e.currentTarget.style.filter = 'brightness(1)'
              }}
            >
              ✓ Mark as Booked
            </button>
          )
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <button
              onClick={() => act(onReject)}
              disabled={busy}
              style={{
                background: 'transparent',
                border: '1px solid rgba(239,68,68,0.3)',
                borderRadius: '12px',
                color: 'var(--red)',
                fontSize: '0.9375rem',
                fontWeight: 500,
                padding: '14px',
                cursor: busy ? 'not-allowed' : 'pointer',
                opacity: busy ? 0.5 : 1,
                minHeight: '48px',
                transition: 'background 0.15s ease',
                width: '100%',
              }}
              onMouseEnter={(e) => {
                if (!busy) e.currentTarget.style.background = 'rgba(239,68,68,0.1)'
              }}
              onMouseLeave={(e) => {
                if (!busy) e.currentTarget.style.background = 'transparent'
              }}
            >
              ✕ Reject
            </button>
            <button
              onClick={() => act(onApprove)}
              disabled={busy}
              style={{
                background: 'var(--accent)',
                border: 'none',
                borderRadius: '12px',
                color: 'var(--ink)',
                fontSize: '0.9375rem',
                fontWeight: 600,
                padding: '14px',
                cursor: busy ? 'not-allowed' : 'pointer',
                opacity: busy ? 0.5 : 1,
                minHeight: '48px',
                transition: 'background 0.15s ease',
                width: '100%',
              }}
              onMouseEnter={(e) => {
                if (!busy) e.currentTarget.style.background = 'var(--accent-light)'
              }}
              onMouseLeave={(e) => {
                if (!busy) e.currentTarget.style.background = 'var(--accent)'
              }}
            >
              ✓ Approve
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// Legacy drawer for narrow screens — keeps original UX on mobile
