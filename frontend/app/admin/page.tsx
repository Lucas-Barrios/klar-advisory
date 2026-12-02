'use client'

import { useEffect } from 'react'
import { CheckCircle2, Gauge, Inbox } from 'lucide-react'
import { useIsWide } from '@/lib/useIsWide'
import { DetailPanel } from './_components/DetailPanel'
import { NarrowAdminLayout } from './_components/NarrowAdminLayout'
import { PasswordScreen } from './_components/PasswordScreen'
import { QueueItem } from './_components/QueueItem'
import { Toast } from './_components/bits'
import { AiStatsPanel } from './_components/AiStatsPanel'
import { isReviewed } from './_lib/format'
import { useAdminDashboard } from './_lib/useAdminDashboard'

/**
 * Consultant review dashboard. Data and actions live in useAdminDashboard;
 * this file only lays out the wide (two-panel) and narrow (single-column) views.
 */
export default function AdminPage() {
  const {
    token,
    loading,
    rows,
    stats,
    tco,
    latestExperiment,
    selected,
    setSelected,
    notes,
    setNotes,
    toast,
    setToast,
    signIn,
    signOut,
    review,
    markBooked,
  } = useAdminDashboard()
  const isWide = useIsWide()

  // Keyboard navigation through pending reports (wide layout only).
  useEffect(() => {
    if (!isWide) return
    function handleKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return
      const pending = rows.filter((r) => !isReviewed(r))
      const idx = selected ? pending.findIndex((r) => r.id === selected.id) : -1
      if (e.key === 'ArrowRight' || e.key === 'k') {
        if (idx < pending.length - 1) setSelected(pending[idx + 1])
        else if (idx === -1 && pending.length > 0) setSelected(pending[0])
      }
      if ((e.key === 'ArrowLeft' || e.key === 'j') && idx > 0) setSelected(pending[idx - 1])
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [selected, rows, isWide, setSelected])

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const dateStr = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  if (!token) return <PasswordScreen onLogin={signIn} />

  if (!isWide) {
    return (
      <>
        <NarrowAdminLayout
          rows={rows}
          loadingRows={loading}
          selected={selected}
          setSelected={setSelected}
          notes={notes}
          setNotes={setNotes}
          stats={stats}
          handleReview={review}
          handleMarkBooked={markBooked}
          clearAdminSession={signOut}
          adminToken={token}
          greeting={greeting}
          dateStr={dateStr}
        />
        {toast && <Toast message={toast.message} type={toast.type} onDone={() => setToast(null)} />}
      </>
    )
  }

  // Wide layout — two-panel master-detail
  const pendingRows = rows.filter((r) => !isReviewed(r))
  const reviewedRows = rows.filter((r) => isReviewed(r))
  const pendingCount = rows.filter((r) => !isReviewed(r)).length

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', background: 'var(--bg)' }}
    >
      {/* Top bar */}
      <div
        style={{
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
          padding: '12px 24px',
          borderBottom: '1px solid var(--line)',
          background: 'var(--bg)',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ marginRight: 'auto' }}>
          <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)' }}>{greeting}</span>
          <span style={{ fontSize: '0.8125rem', color: 'var(--text3)', marginLeft: '12px' }}>{dateStr}</span>
        </div>
        {/* Inline stats */}
        {[
          {
            icon: <Inbox size={14} color="var(--accent-light)" />,
            value: loading ? '—' : String(stats.pending),
            label: 'pending',
          },
          {
            icon: <CheckCircle2 size={14} color="var(--accent-light)" />,
            value: loading ? '—' : String(stats.approved_today),
            label: 'approved today',
          },
          {
            icon: <Gauge size={14} color="var(--accent-light)" />,
            value: loading ? '—' : `${stats.conversion_rate}%`,
            label: 'conversion',
          },
        ].map((s, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '9999px',
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.06)',
            }}
          >
            {s.icon}
            <span style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text)' }}>{s.value}</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text3)' }}>{s.label}</span>
          </div>
        ))}
        <a
          href="/admin/pipeline"
          style={{
            borderRadius: '9999px',
            padding: '6px 14px',
            fontSize: '0.8125rem',
            fontWeight: 600,
            color: 'var(--blue)',
            border: '1px solid rgba(141,184,255,0.35)',
            textDecoration: 'none',
          }}
        >
          Employer pipeline →
        </a>
        <button
          onClick={signOut}
          className="glass"
          style={{
            borderRadius: 4,
            padding: '6px 14px',
            fontSize: '0.8125rem',
            color: 'var(--text3)',
            cursor: 'pointer',
            minHeight: '36px',
            border: 'none',
          }}
        >
          Sign out
        </button>
      </div>

      {/* Two-panel layout */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Left panel — queue */}
        <div
          style={{
            width: '280px',
            flexShrink: 0,
            borderRight: '1px solid var(--line)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Sticky header */}
          <div
            style={{
              flexShrink: 0,
              padding: '16px',
              borderBottom: '1px solid var(--line)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'var(--bg)',
            }}
          >
            <span style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text)' }}>Review Queue</span>
            {pendingCount > 0 && (
              <span
                style={{
                  background: 'var(--accent)',
                  color: 'var(--ink)',
                  borderRadius: 4,
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '2px 8px',
                  minWidth: '24px',
                  textAlign: 'center',
                }}
              >
                {pendingCount}
              </span>
            )}
          </div>

          {/* Scrollable list */}
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {loading ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text3)', fontSize: '0.875rem' }}>
                Loading…
              </div>
            ) : pendingRows.length === 0 && reviewedRows.length === 0 ? (
              <div style={{ padding: '32px 16px', textAlign: 'center' }}>
                <div style={{ fontSize: '1.5rem', marginBottom: '8px' }}>🎉</div>
                <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text)' }}>All caught up!</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text3)', marginTop: '4px' }}>No diagnostics pending.</p>
              </div>
            ) : (
              <>
                {pendingRows.map((row) => (
                  <QueueItem
                    key={row.id}
                    row={row}
                    selected={selected?.id === row.id}
                    onClick={() => setSelected(row)}
                  />
                ))}

                {reviewedRows.length > 0 && (
                  <>
                    <div style={{ padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ flex: 1, height: '1px', background: 'var(--line)' }} />
                      <span
                        style={{
                          fontSize: '0.625rem',
                          color: 'var(--text4)',
                          textTransform: 'uppercase',
                          letterSpacing: '0.08em',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        reviewed
                      </span>
                      <div style={{ flex: 1, height: '1px', background: 'var(--line)' }} />
                    </div>
                    {reviewedRows.map((row) => (
                      <QueueItem
                        key={row.id}
                        row={row}
                        selected={selected?.id === row.id}
                        onClick={() => setSelected(row)}
                      />
                    ))}
                  </>
                )}

                <AiStatsPanel tco={tco} latestExperiment={latestExperiment} />
              </>
            )}
          </div>
        </div>

        {/* Right panel — detail or empty state */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {selected ? (
            <DetailPanel
              key={selected.id}
              row={selected}
              notes={notes[selected.id] ?? ''}
              onNotesChange={(v) => setNotes((prev) => ({ ...prev, [selected.id]: v }))}
              onApprove={(id, n) => review(id, 'approved', n)}
              onReject={(id, n) => review(id, 'rejected', n)}
              onMarkBooked={markBooked}
              adminToken={token}
            />
          ) : (
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '12px',
                color: 'var(--text3)',
              }}
            >
              <div style={{ fontSize: '2rem' }}>📋</div>
              <p style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text2)' }}>Select a diagnostic to review</p>
              <p style={{ fontSize: '0.875rem', color: 'var(--text3)' }}>
                {pendingCount > 0 ? `${pendingCount} pending · use ← → or J/K to navigate` : 'No pending diagnostics'}
              </p>
            </div>
          )}
        </div>
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onDone={() => setToast(null)} />}
    </div>
  )
}
