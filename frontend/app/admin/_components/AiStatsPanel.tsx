'use client'

import { useState } from 'react'
import { formatStat, formatUsd } from '../_lib/format'
import type { EvaluationExperimentSummary, TcoStats } from '../_lib/types'

/** Collapsible AI cost and evaluation summary under the review queue. */
export function AiStatsPanel({
  tco,
  latestExperiment,
}: {
  tco: TcoStats | null
  latestExperiment: EvaluationExperimentSummary | null
}) {
  const [tcoOpen, setTcoOpen] = useState(false)
  return (
    <div style={{ borderTop: '1px solid var(--line)', marginTop: '8px' }}>
      <button
        onClick={() => setTcoOpen((o) => !o)}
        style={{
          width: '100%',
          textAlign: 'left',
          padding: '12px 16px',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span
          style={{ fontSize: '0.75rem', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}
        >
          AI Stats
        </span>
        <span style={{ fontSize: '0.75rem', color: 'var(--text3)' }}>{tcoOpen ? '▲' : '▼'}</span>
      </button>

      {tcoOpen && tco && (
        <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {[
            { label: 'AI cost', value: formatUsd(tco.estimated_cost) },
            { label: 'Forecast', value: formatUsd(tco.forecasted_month_end_cost) },
            { label: 'Calls', value: String(tco.current_month_ai_calls) },
            { label: 'Failures', value: String(tco.failed_calls) },
            { label: 'Avg cost', value: formatUsd(tco.average_cost_per_diagnostic) },
            { label: 'Avg latency', value: `${Math.round(tco.average_latency_ms)}ms` },
          ].map((item) => (
            <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text3)' }}>{item.label}</span>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text)' }}>{item.value}</span>
            </div>
          ))}

          {latestExperiment && (
            <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--line)' }}>
              <p style={{ fontSize: '0.75rem', color: 'var(--text3)', marginBottom: '6px' }}>
                Experiment: <span style={{ color: 'var(--text2)' }}>{latestExperiment.name}</span>
              </p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.6875rem', color: 'var(--accent-light)' }}>
                  p={formatStat(latestExperiment.latest_comparison?.p_value ?? latestExperiment.summary?.p_value, 4)}
                </span>
                <span style={{ fontSize: '0.6875rem', color: 'var(--text2)' }}>
                  effect=
                  {formatStat(latestExperiment.latest_comparison?.effect_size ?? latestExperiment.summary?.effect_size)}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
