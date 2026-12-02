'use client'

import { scoreColor, studentDisplayName, timeAgo } from '../_lib/format'
import type { DiagnosticRow } from '../_lib/types'
import { DetailsPanel } from './DetailsPanel'
import { PathwayBadge } from './bits'
import { CheckCircle2, Gauge, Globe, Inbox } from 'lucide-react'

export function NarrowAdminLayout({
  rows,
  loadingRows,
  selected,
  setSelected,
  notes,
  setNotes,
  stats,
  handleReview,
  handleMarkBooked,
  clearAdminSession,
  adminToken,
  greeting,
  dateStr,
}: {
  rows: DiagnosticRow[]
  loadingRows: boolean
  selected: DiagnosticRow | null
  setSelected: (r: DiagnosticRow | null) => void
  notes: Record<string, string>
  setNotes: React.Dispatch<React.SetStateAction<Record<string, string>>>
  stats: {
    pending: number
    approved_today: number
    total: number
    approved_count: number
    booked_count: number
    conversion_rate: number
  }
  handleReview: (id: string, status: 'approved' | 'rejected', notes: string) => Promise<void>
  handleMarkBooked: (id: string) => Promise<void>
  clearAdminSession: () => void
  adminToken: string
  greeting: string
  dateStr: string
}) {
  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '32px 16px 48px' }}>
        <div
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px' }}
        >
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text)', letterSpacing: '-0.02em' }}>
              {greeting}
            </h1>
            <p style={{ fontSize: '0.875rem', color: 'var(--text3)', marginTop: '4px' }}>{dateStr}</p>
          </div>
          <button
            onClick={clearAdminSession}
            className="glass"
            style={{
              borderRadius: 4,
              padding: '8px 16px',
              fontSize: '0.875rem',
              color: 'var(--text3)',
              cursor: 'pointer',
              minHeight: '44px',
              border: 'none',
            }}
          >
            Sign out
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '32px' }}>
          {[
            {
              icon: <Inbox size={20} color="var(--accent-light)" />,
              value: String(stats.pending),
              label: 'Pending review',
            },
            {
              icon: <CheckCircle2 size={20} color="var(--accent-light)" />,
              value: String(stats.approved_today),
              label: 'Approved today',
            },
            { icon: <Gauge size={20} color="var(--accent-light)" />, value: String(stats.total), label: 'All time' },
            {
              icon: <Gauge size={20} color="var(--accent-light)" />,
              value: `${stats.conversion_rate}%`,
              label: 'Conversion rate',
            },
          ].map((s, i) => (
            <div key={i} className="glass" style={{ borderRadius: '16px', padding: '20px' }}>
              <div style={{ marginBottom: '8px' }}>{s.icon}</div>
              <div className="gradient-text" style={{ fontSize: '1.875rem', fontWeight: 700 }}>
                {loadingRows ? '—' : s.value}
              </div>
              <div style={{ fontSize: '0.875rem', color: 'var(--text3)', marginTop: '4px' }}>{s.label}</div>
            </div>
          ))}
        </div>

        {loadingRows ? (
          <div
            className="glass"
            style={{ borderRadius: '16px', padding: '48px', textAlign: 'center', color: 'var(--text3)' }}
          >
            Loading...
          </div>
        ) : rows.length === 0 ? (
          <div className="glass" style={{ borderRadius: '16px', padding: '64px 32px', textAlign: 'center' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '16px' }}>🎉</div>
            <p style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text)', marginBottom: '8px' }}>
              All caught up!
            </p>
            <p style={{ fontSize: '0.875rem', color: 'var(--text2)' }}>No diagnostics pending review.</p>
          </div>
        ) : (
          <div>
            {rows.map((row) => (
              <div
                key={row.id}
                className="glass"
                style={{ borderRadius: '16px', padding: '20px', marginBottom: '16px' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <p style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--text)' }}>
                      {studentDisplayName(row.students)}
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                      <Globe size={14} color="var(--text2)" />
                      <span style={{ fontSize: '0.875rem', color: 'var(--text2)' }}>{row.students?.country}</span>
                      {row.students?.pathway && <PathwayBadge pathway={row.students.pathway} />}
                    </div>
                  </div>
                  <span
                    className="glass"
                    style={{
                      borderRadius: '9999px',
                      padding: '4px 12px',
                      fontSize: '0.75rem',
                      color: 'var(--text3)',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {timeAgo(row.created_at)}
                  </span>
                </div>
                {row.overall_score !== null && row.overall_score !== undefined && (
                  <div style={{ marginTop: '12px' }}>
                    <div
                      style={{ height: '6px', background: 'var(--line)', borderRadius: '9999px', overflow: 'hidden' }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${row.overall_score}%`,
                          background: scoreColor(row.overall_score),
                          borderRadius: '9999px',
                        }}
                      />
                    </div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text3)', marginTop: '4px', display: 'block' }}>
                      Score: {row.overall_score}/100
                    </span>
                  </div>
                )}
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '16px' }}>
                  <button
                    onClick={() => setSelected(row)}
                    className="glass"
                    style={{
                      borderRadius: 4,
                      padding: '8px 16px',
                      fontSize: '0.875rem',
                      color: 'var(--text2)',
                      cursor: 'pointer',
                      minHeight: '44px',
                      border: 'none',
                    }}
                  >
                    View details
                  </button>
                  <button
                    onClick={() => handleReview(row.id, 'rejected', notes[row.id] ?? '')}
                    style={{
                      background: 'transparent',
                      border: '1px solid rgba(239,68,68,0.3)',
                      borderRadius: 4,
                      color: 'var(--red)',
                      fontSize: '0.875rem',
                      padding: '8px 16px',
                      cursor: 'pointer',
                      minHeight: '44px',
                    }}
                  >
                    ✕ Reject
                  </button>
                  <button
                    onClick={() => handleReview(row.id, 'approved', notes[row.id] ?? '')}
                    style={{
                      background: 'var(--accent)',
                      border: 'none',
                      borderRadius: 4,
                      color: 'var(--ink)',
                      fontSize: '0.875rem',
                      fontWeight: 600,
                      padding: '8px 20px',
                      cursor: 'pointer',
                      minHeight: '44px',
                    }}
                  >
                    ✓ Approve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <DetailsPanel
          row={selected}
          notes={notes[selected.id] ?? ''}
          onNotesChange={(v) => setNotes((prev) => ({ ...prev, [selected.id]: v }))}
          onClose={() => setSelected(null)}
          onApprove={(id, n) => handleReview(id, 'approved', n)}
          onReject={(id, n) => handleReview(id, 'rejected', n)}
          onMarkBooked={handleMarkBooked}
          adminToken={adminToken}
        />
      )}
    </div>
  )
}
