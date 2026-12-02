'use client'

import { DIMENSION_LABELS, scoreColor, studentDisplayName } from '../_lib/format'
import type { DiagnosticRow } from '../_lib/types'
import { MatchedPositionsSection } from './MatchedPositions'
import { PathwayBadge } from './bits'
import { CheckCircle2, Globe } from 'lucide-react'
import { useState } from 'react'

export function DetailsPanel({
  row,
  notes,
  onNotesChange,
  onClose,
  onApprove,
  onReject,
  onMarkBooked,
  adminToken,
}: {
  row: DiagnosticRow
  notes: string
  onNotesChange: (v: string) => void
  onClose: () => void
  onApprove: (id: string, notes: string) => Promise<void>
  onReject: (id: string, notes: string) => Promise<void>
  onMarkBooked: (id: string) => Promise<void>
  adminToken: string
}) {
  const [busy, setBusy] = useState(false)
  const [bookingBusy, setBookingBusy] = useState(false)
  const [roadmapOpen, setRoadmapOpen] = useState(false)

  async function act(fn: (id: string, n: string) => Promise<void>) {
    setBusy(true)
    await fn(row.id, notes)
    setBusy(false)
  }

  const score = row.overall_score
  return (
    <>
      <div
        onClick={onClose}
        style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
      />
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          right: 0,
          top: 0,
          bottom: 0,
          zIndex: 50,
          width: 'min(520px, 100vw)',
          background: 'var(--bg)',
          borderLeft: '1px solid var(--line)',
          overflowY: 'auto',
          padding: '24px',
          animation: 'slideInPanel 0.3s ease forwards',
        }}
      >
        <button
          onClick={onClose}
          className="glass"
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            width: '32px',
            height: '32px',
            borderRadius: '9999px',
            border: 'none',
            color: 'var(--text)',
            fontSize: '18px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            lineHeight: 1,
          }}
        >
          ×
        </button>

        <div style={{ marginTop: '8px' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', letterSpacing: '-0.02em' }}>
            {studentDisplayName(row.students)}
          </h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--text3)', marginTop: '4px' }}>{row.students?.email}</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
            <Globe size={14} color="var(--text2)" />
            <span style={{ fontSize: '0.875rem', color: 'var(--text2)' }}>{row.students?.country}</span>
            {row.students?.pathway && <PathwayBadge pathway={row.students.pathway} />}
          </div>
        </div>

        {score !== null && score !== undefined && (
          <div className="glass" style={{ borderRadius: '16px', padding: '20px', marginTop: '24px' }}>
            <p
              style={{
                fontSize: '0.75rem',
                color: 'var(--text3)',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                marginBottom: '12px',
              }}
            >
              Overall Score
            </p>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px' }}>
              <span className="gradient-text" style={{ fontSize: '3rem', fontWeight: 700, lineHeight: 1 }}>
                {score}
              </span>
              <span style={{ fontSize: '1.25rem', color: 'var(--text2)', marginBottom: '4px' }}>/100</span>
            </div>
            {row.dimension_scores && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '16px' }}>
                {DIMENSION_LABELS.map(({ key, label }) => {
                  const val = row.dimension_scores![key] ?? 0
                  return (
                    <div key={key}>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text3)', marginBottom: '4px' }}>{label}</p>
                      <p style={{ fontSize: '1.125rem', fontWeight: 700, color: scoreColor(val) }}>{val}</p>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {row.summary && (
          <div className="glass" style={{ borderRadius: '16px', padding: '20px', marginTop: '16px' }}>
            <p
              style={{
                fontSize: '0.75rem',
                color: 'var(--text3)',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                marginBottom: '12px',
              }}
            >
              AI Summary
            </p>
            <p style={{ fontSize: '0.875rem', color: 'var(--text2)', lineHeight: 1.6 }}>{row.summary}</p>
          </div>
        )}

        <div style={{ marginTop: '16px' }}>
          <label style={{ display: 'block', fontSize: '0.875rem', color: 'var(--text2)', marginBottom: '8px' }}>
            Reviewer notes (optional)
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Add any notes for this student..."
            style={{
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid var(--line)',
              borderRadius: '12px',
              color: 'var(--text)',
              fontSize: '0.875rem',
              outline: 'none',
              padding: '12px',
              resize: 'none',
              width: '100%',
            }}
            onFocus={(e) => (e.target.style.borderColor = 'var(--accent)')}
            onBlur={(e) => (e.target.style.borderColor = 'var(--line)')}
          />
        </div>

        {row.status === 'approved' ? (
          <div style={{ marginTop: '24px' }}>
            {row.consultation_booked ? (
              <div
                style={{
                  borderRadius: '12px',
                  border: '1px solid rgba(255,194,14,0.3)',
                  background: 'rgba(255,194,14,0.08)',
                  color: 'var(--accent-light)',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  padding: '12px',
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
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  padding: '12px',
                  width: '100%',
                  cursor: bookingBusy ? 'not-allowed' : 'pointer',
                  opacity: bookingBusy ? 0.5 : 1,
                  minHeight: '44px',
                }}
              >
                ✓ Mark as Booked
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '24px' }}>
            <button
              onClick={() => act(onReject)}
              disabled={busy}
              style={{
                background: 'transparent',
                border: '1px solid rgba(239,68,68,0.3)',
                borderRadius: '12px',
                color: 'var(--red)',
                fontSize: '0.875rem',
                fontWeight: 500,
                padding: '12px',
                cursor: busy ? 'not-allowed' : 'pointer',
                opacity: busy ? 0.5 : 1,
                minHeight: '44px',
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
                fontSize: '0.875rem',
                fontWeight: 600,
                padding: '12px',
                cursor: busy ? 'not-allowed' : 'pointer',
                opacity: busy ? 0.5 : 1,
                minHeight: '44px',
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

        {row.students?.pathway === 'ausbildung' && (
          <MatchedPositionsSection diagnosticId={row.id} adminToken={adminToken} />
        )}

        {row.roadmap && row.roadmap.length > 0 && (
          <div style={{ marginTop: '16px' }}>
            <button
              onClick={() => setRoadmapOpen((o) => !o)}
              className="glass"
              style={{
                borderRadius: '12px',
                padding: '16px',
                width: '100%',
                textAlign: 'left',
                cursor: 'pointer',
                border: 'none',
              }}
            >
              <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text2)' }}>
                {roadmapOpen ? '▲' : '▼'} View roadmap ({row.roadmap.length} steps)
              </span>
            </button>
            {roadmapOpen && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
                {row.roadmap.slice(0, 3).map((step, i) => (
                  <div
                    key={i}
                    className="glass"
                    style={{ borderRadius: '12px', padding: '16px', display: 'flex', gap: '12px' }}
                  >
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '9999px',
                        background: 'var(--accent-dim)',
                        color: 'var(--accent-light)',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      M{step.month}
                    </div>
                    <div>
                      <p style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text)', marginBottom: '4px' }}>
                        {step.title}
                      </p>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text3)' }}>{step.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  )
}

// Narrow-screen single-column layout (original layout)
