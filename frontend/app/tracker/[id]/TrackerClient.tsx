'use client'
import { useProgressToken } from '@/lib/progressToken'
import { useState } from 'react'
import { useLanguage } from '@/lib/LanguageContext'
import { fill } from '@/lib/i18n/format'
import { useReportTranslation } from '@/lib/useReportTranslation'

interface RoadmapStep {
  month: number
  title: string
  description: string
  action_items: string[]
}

interface TrackerClientProps {
  diagnosticId: string
  studentName: string
  roadmap: RoadmapStep[]
  initialCompleted: number[]
  apiUrl: string
}

export default function TrackerClient({
  diagnosticId,
  studentName,
  roadmap,
  initialCompleted,
  apiUrl,
}: TrackerClientProps) {
  const { t, lang } = useLanguage()
  // The page only renders approved reports, so a translation may exist.
  const { translation } = useReportTranslation(diagnosticId, true, lang)
  const steps = translation?.roadmap?.length === roadmap.length ? translation.roadmap : roadmap
  const tr = t.tracker
  const firstName = studentName.split(' ')[0]
  const [completed, setCompleted] = useState<number[]>(initialCompleted)
  const [saving, setSaving] = useState(false)
  const progressToken = useProgressToken(diagnosticId)
  const [authError, setAuthError] = useState(false)

  const progressPct = roadmap.length > 0 ? Math.round((completed.length / roadmap.length) * 100) : 0

  const toggleStep = async (month: number) => {
    const updated = completed.includes(month) ? completed.filter((m) => m !== month) : [...completed, month]

    const previous = completed
    setCompleted(updated)
    setSaving(true)

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (progressToken) {
        headers.Authorization = `Bearer ${progressToken}`
      }
      const res = await fetch(`${apiUrl}/api/diagnostic/${diagnosticId}/progress`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ completed_steps: updated }),
      })
      if (res.status === 401) {
        setCompleted(previous)
        setAuthError(true)
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
    } catch (err) {
      console.error('Failed to save progress:', err)
      setCompleted(previous)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '24px' }}>
      <div style={{ maxWidth: '720px', margin: '0 auto', paddingTop: '48px' }}>
        {/* Back link */}
        <a
          href={`/results/${diagnosticId}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            color: 'var(--text3)',
            fontSize: '14px',
            textDecoration: 'none',
            marginBottom: '32px',
          }}
        >
          ← {tr.back}
        </a>

        <h1
          style={{
            fontSize: '32px',
            fontWeight: 700,
            color: 'var(--text)',
            letterSpacing: '-0.02em',
            marginBottom: '8px',
          }}
        >
          {firstName ? fill(tr.title, { name: firstName }) : tr.overall}
        </h1>
        <p style={{ color: 'var(--text2)', marginBottom: '32px' }}>{tr.subtitle}</p>
        {translation && (
          <p style={{ color: 'var(--text3)', fontSize: '13px', marginTop: '-20px', marginBottom: '32px' }}>
            {t.results.translatedNote}
          </p>
        )}

        {/* Progress card */}
        <div
          style={{
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '16px',
            padding: '24px',
            marginBottom: '32px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: '12px',
            }}
          >
            <span style={{ color: 'var(--text)', fontWeight: 600 }}>{tr.overall}</span>
            <span
              style={{
                color: 'var(--accent-light)',
                fontWeight: 700,
              }}
            >
              {progressPct}%
            </span>
          </div>
          <div
            style={{
              height: '10px',
              background: 'var(--line)',
              borderRadius: '9999px',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${progressPct}%`,
                background: 'var(--accent)',
                borderRadius: '9999px',
                transition: 'width 0.4s ease',
              }}
            />
          </div>
          <p style={{ color: 'var(--text3)', fontSize: '13px', marginTop: '10px' }}>
            {fill(tr.stepsDone, { done: completed.length, total: roadmap.length })}
            {progressPct === 100 && ` · 🎉 ${tr.allDone}`}
          </p>
        </div>

        {/* Step cards */}
        {steps.map((step) => {
          const isDone = completed.includes(step.month)
          return (
            <div
              key={step.month}
              onClick={() => toggleStep(step.month)}
              style={{
                background: isDone ? 'rgba(255,194,14,0.08)' : 'rgba(255,255,255,0.04)',
                border: isDone ? '1px solid rgba(255,194,14,0.3)' : '1px solid rgba(255,255,255,0.08)',
                borderRadius: '16px',
                padding: '20px',
                marginBottom: '12px',
                cursor: 'pointer',
                transition: 'all 0.2s',
                display: 'flex',
                gap: '16px',
                alignItems: 'flex-start',
              }}
              onMouseEnter={(e) => {
                if (!isDone) {
                  e.currentTarget.style.borderColor = 'rgba(141,184,255,0.4)'
                  e.currentTarget.style.background = 'rgba(141,184,255,0.06)'
                }
              }}
              onMouseLeave={(e) => {
                if (!isDone) {
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'
                  e.currentTarget.style.background = 'rgba(255,255,255,0.04)'
                }
              }}
            >
              {/* Checkbox circle */}
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  border: isDone ? 'none' : '2px solid var(--line)',
                  background: isDone ? 'var(--accent)' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  marginTop: '2px',
                  color: isDone ? 'var(--ink)' : 'var(--text)',
                  fontSize: '14px',
                  fontWeight: 700,
                  transition: 'all 0.2s',
                }}
              >
                {isDone ? '✓' : step.month}
              </div>

              {/* Content */}
              <div style={{ flex: 1 }}>
                <p
                  style={{
                    fontSize: '12px',
                    color: 'var(--text3)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    marginBottom: '4px',
                  }}
                >
                  {fill(tr.month, { n: step.month })}
                </p>
                <h3
                  style={{
                    fontSize: '17px',
                    fontWeight: 600,
                    color: isDone ? 'var(--text3)' : 'var(--text)',
                    textDecoration: isDone ? 'line-through' : 'none',
                    marginBottom: '6px',
                    transition: 'all 0.2s',
                  }}
                >
                  {step.title}
                </h3>
                <p style={{ fontSize: '14px', color: 'var(--text2)', lineHeight: 1.6 }}>{step.description}</p>
                {!isDone && step.action_items && step.action_items.length > 0 && (
                  <ul style={{ marginTop: '10px', paddingLeft: 0, listStyle: 'none' }}>
                    {step.action_items.map((item, j) => (
                      <li
                        key={j}
                        style={{
                          display: 'flex',
                          gap: '8px',
                          alignItems: 'flex-start',
                          fontSize: '13px',
                          color: 'var(--text3)',
                          marginBottom: '4px',
                        }}
                      >
                        <span
                          style={{
                            width: '5px',
                            height: '5px',
                            borderRadius: '50%',
                            background: 'var(--accent)',
                            marginTop: '6px',
                            flexShrink: 0,
                          }}
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )
        })}

        {saving && (
          <p
            style={{
              textAlign: 'center',
              color: 'var(--text3)',
              fontSize: '12px',
              marginTop: '16px',
            }}
          >
            {tr.saving}
          </p>
        )}

        {authError && (
          <div
            style={{
              marginTop: '24px',
              padding: '16px',
              background: 'rgba(239,68,68,0.08)',
              border: '1px solid rgba(239,68,68,0.25)',
              borderRadius: '12px',
              color: 'var(--red)',
              fontSize: '14px',
              lineHeight: 1.6,
            }}
          >
            {tr.otherDevice}
          </div>
        )}
      </div>
    </div>
  )
}
