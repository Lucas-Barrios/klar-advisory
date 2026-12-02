'use client'

import { useState, useEffect } from 'react'

export type ProgressStage = {
  label: string
  durationMs: number
}

// Timer-driven staged progress list. Advances through stages on each stage's
// durationMs; the LAST stage holds (pulsing) until the parent unmounts this
// component when the real response arrives — it never claims completion.
export default function StagedProgress({ stages }: { stages: ProgressStage[] }) {
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    if (current >= stages.length - 1) return
    const timer = setTimeout(() => setCurrent((c) => c + 1), stages[current].durationMs)
    return () => clearTimeout(timer)
  }, [current, stages])

  return (
    <div>
      <style>{`@keyframes stagedPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }`}</style>
      {stages.map((stage, i) => {
        const done = i < current
        const active = i === current
        return (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 0',
              opacity: done || active ? 1 : 0.3,
              transition: 'opacity 0.4s ease',
            }}
          >
            <span
              style={{
                width: '14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {done ? (
                <span style={{ color: 'var(--accent)', fontSize: '0.8rem', fontWeight: 700 }}>✓</span>
              ) : (
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: active ? 'var(--accent)' : 'rgba(255,255,255,0.15)',
                    animation: active ? 'stagedPulse 1.5s ease-in-out infinite' : 'none',
                  }}
                />
              )}
            </span>
            <span
              style={{
                fontSize: '0.9rem',
                color: done || active ? 'var(--text)' : 'var(--text2)',
                animation: active ? 'stagedPulse 1.5s ease-in-out infinite' : 'none',
              }}
            >
              {stage.label}
            </span>
          </div>
        )
      })}
    </div>
  )
}
