'use client'

import { barColor, isReviewed, studentDisplayName, timeAgo } from '../_lib/format'
import type { DiagnosticRow } from '../_lib/types'
import { PathwayBadge } from './bits'

export function QueueItem({ row, selected, onClick }: { row: DiagnosticRow; selected: boolean; onClick: () => void }) {
  const reviewed = isReviewed(row)
  const score = row.overall_score
  return (
    <button
      onClick={onClick}
      style={{
        display: 'block',
        width: '100%',
        textAlign: 'left',
        padding: '12px 16px',
        border: 'none',
        cursor: 'pointer',
        background: selected ? 'rgba(255,194,14,0.08)' : 'transparent',
        borderLeft: selected ? '3px solid var(--accent)' : '3px solid transparent',
        opacity: reviewed ? 0.45 : 1,
        transition: 'background 0.15s ease, opacity 0.15s ease',
      }}
      onMouseEnter={(e) => {
        if (!selected) e.currentTarget.style.background = 'rgba(255,255,255,0.03)'
      }}
      onMouseLeave={(e) => {
        if (!selected) e.currentTarget.style.background = 'transparent'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
        <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text)', lineHeight: 1.3, flex: 1 }}>
          {studentDisplayName(row.students)}
        </span>
        {score !== null && score !== undefined && (
          <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: barColor(score), flexShrink: 0 }}>{score}</span>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
        {row.students?.pathway && <PathwayBadge pathway={row.students.pathway} />}
        <span style={{ fontSize: '0.6875rem', color: 'var(--text3)' }}>{timeAgo(row.created_at)}</span>
      </div>
      {reviewed && (
        <span
          style={{
            display: 'inline-block',
            fontSize: '0.625rem',
            fontWeight: 600,
            color: row.status === 'approved' ? 'var(--green)' : 'var(--red)',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            marginTop: '4px',
          }}
        >
          {row.status}
        </span>
      )}
    </button>
  )
}

// Detail panel — right side of the split layout
