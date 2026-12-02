'use client'

import type { AusbildungMatch } from '../_lib/types'
import { API_URL } from '@/lib/api'
import { useEffect, useState } from 'react'

export function MatchedPositionsSection({ diagnosticId, adminToken }: { diagnosticId: string; adminToken: string }) {
  const [match, setMatch] = useState<AusbildungMatch | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`${API_URL}/api/admin/diagnostics/${diagnosticId}/matches`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        })
        if (res.ok) setMatch(await res.json())
      } catch {
        /* silently fail */
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [diagnosticId, adminToken])

  if (loading)
    return (
      <div
        className="glass"
        style={{ borderRadius: '12px', padding: '16px', color: 'var(--text3)', fontSize: '0.875rem' }}
      >
        Loading matched positions…
      </div>
    )

  if (!match || !match.matched_positions || match.matched_positions.length === 0)
    return (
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
          Matched Positions
        </p>
        <p style={{ fontSize: '0.875rem', color: 'var(--text3)' }}>No positions matched yet.</p>
      </div>
    )

  return (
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
        Matched Positions
      </p>
      {match.reasoning_summary && (
        <p style={{ fontSize: '0.8125rem', color: 'var(--text2)', lineHeight: 1.6, marginBottom: '12px' }}>
          {match.reasoning_summary}
        </p>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {match.matched_positions.map((pos, i) => {
          const hasConcern = pos.german_level_concern === true || pos.german_level_concern === 'true'
          return (
            <div
              key={pos.refnr ?? i}
              style={{
                borderRadius: '8px',
                border: '1px solid var(--line)',
                padding: '12px',
                background: 'rgba(255,255,255,0.02)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                <div>
                  <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text)', margin: 0 }}>
                    {pos.arbeitgeber ?? '—'}
                  </p>
                  <p style={{ fontSize: '0.8125rem', color: 'var(--text2)', marginTop: '2px' }}>
                    {pos.titel ?? '—'} · {pos.ort ?? '—'}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                  <span
                    style={{
                      borderRadius: '9999px',
                      fontSize: '0.6875rem',
                      fontWeight: 500,
                      padding: '2px 8px',
                      background: 'var(--accent-dim)',
                      color: 'var(--accent-light)',
                      border: '1px solid rgba(255,194,14,0.2)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {pos.estimated_german_level_needed}+
                  </span>
                  {hasConcern && (
                    <span
                      style={{
                        borderRadius: '9999px',
                        fontSize: '0.6875rem',
                        fontWeight: 600,
                        padding: '2px 8px',
                        background: 'rgba(239,68,68,0.12)',
                        color: 'var(--red)',
                        border: '1px solid rgba(239,68,68,0.25)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      Level concern
                    </span>
                  )}
                </div>
              </div>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text2)', lineHeight: 1.5, marginTop: '8px' }}>
                {pos.fit_explanation}
              </p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}>
                {pos.eintrittsdatum && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--text3)' }}>Start: {pos.eintrittsdatum}</span>
                )}
                {pos.application_url && (
                  <a
                    href={pos.application_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: '0.75rem', color: 'var(--accent-light)' }}
                  >
                    View on BA →
                  </a>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// Left panel queue item
