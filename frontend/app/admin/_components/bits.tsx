'use client'

import { barColor } from '../_lib/format'
import { useEffect } from 'react'

export function PathwayBadge({ pathway }: { pathway: string }) {
  const map: Record<string, { bg: string; color: string; border: string; label: string }> = {
    ausbildung: {
      bg: 'rgba(245,158,87,0.1)',
      color: 'var(--amber)',
      border: 'rgba(245,158,87,0.2)',
      label: 'Ausbildung',
    },
    university: {
      bg: 'var(--accent-dim)',
      color: 'var(--accent-light)',
      border: 'rgba(255,194,14,0.2)',
      label: 'University',
    },
    work_visa: {
      bg: 'rgba(141,184,255,0.1)',
      color: 'var(--blue)',
      border: 'rgba(141,184,255,0.2)',
      label: 'Work Visa',
    },
  }
  // university and work_visa only appear on reports from before the Ausbildung focus.
  const s = map[pathway] ?? map.ausbildung
  return (
    <span
      style={{
        background: s.bg,
        color: s.color,
        border: `1px solid ${s.border}`,
        borderRadius: '9999px',
        padding: '2px 8px',
        fontSize: '0.75rem',
        fontWeight: 500,
      }}
    >
      {s.label}
    </span>
  )
}

export function Toast({ message, type, onDone }: { message: string; type: 'success' | 'error'; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000)
    return () => clearTimeout(t)
  }, [onDone])
  return (
    <div
      style={{
        position: 'fixed',
        top: '24px',
        right: '24px',
        zIndex: 60,
        background: type === 'success' ? 'rgba(255,194,14,0.15)' : 'rgba(239,68,68,0.15)',
        border: `1px solid ${type === 'success' ? 'rgba(255,194,14,0.4)' : 'rgba(239,68,68,0.4)'}`,
        color: type === 'success' ? 'var(--accent-light)' : 'var(--red)',
        padding: '12px 20px',
        borderRadius: '12px',
        backdropFilter: 'blur(12px)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
        animation: 'slideInToast 0.3s ease forwards',
        fontSize: '0.875rem',
        minWidth: '240px',
      }}
    >
      {message}
    </div>
  )
}

export function ScoreRing({ score, size = 72 }: { score: number; size?: number }) {
  const sw = 5
  const r = (size - sw) / 2
  const circ = 2 * Math.PI * r
  const offset = circ * (1 - score / 100)
  const color = barColor(score)
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={sw} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={sw}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '1rem',
          fontWeight: 700,
          color,
        }}
      >
        {score}
      </div>
    </div>
  )
}

export function ScoreBar({ label, value }: { label: string; value: number }) {
  const color = barColor(value)
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
        <span style={{ fontSize: '0.75rem', color: 'var(--text2)' }}>{label}</span>
        <span style={{ fontSize: '0.75rem', fontWeight: 700, color, minWidth: '28px', textAlign: 'right' }}>
          {value}
        </span>
      </div>
      <div style={{ height: '6px', background: 'var(--line)', borderRadius: '9999px', overflow: 'hidden' }}>
        <div
          style={{
            height: '100%',
            width: `${value}%`,
            background: color,
            borderRadius: '9999px',
            transition: 'width 0.4s ease',
          }}
        />
      </div>
    </div>
  )
}
