'use client'

import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { CVData } from '@/lib/applicationPdf'
import { HighlightedText } from './DocumentText'
import { useLanguage } from '@/lib/LanguageContext'

// ─── Collapsible CV column ────────────────────────────────────────────────────

export function CVColumn({
  cv,
  anschreiben,
  facts,
  setFacts,
  regenerating,
}: {
  cv: CVData
  anschreiben: string
  facts: Record<string, string>
  setFacts: React.Dispatch<React.SetStateAction<Record<string, string>>>
  regenerating: boolean
}) {
  const [open, setOpen] = useState(false)
  const d = useLanguage().t.documents

  return (
    <div style={{ position: 'relative' }}>
      {regenerating && (
        <div
          style={{
            position: 'absolute',
            inset: -18,
            borderRadius: 12,
            background: 'rgba(0,0,0,0.45)',
            zIndex: 10,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backdropFilter: 'blur(2px)',
            animation: 'cvPulse 1.5s ease-in-out infinite',
          }}
        >
          <span style={{ color: 'var(--blue)', fontSize: 13, fontWeight: 500 }}>{d.updating}</span>
        </div>
      )}

      <div style={{ marginBottom: 14 }}>
        <div
          style={{
            fontSize: 10,
            fontWeight: 700,
            color: 'var(--blue)',
            textTransform: 'uppercase',
            letterSpacing: '0.07em',
            marginBottom: 4,
          }}
        >
          {d.profile}
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-soft)', lineHeight: 1.65, margin: 0 }}>
          <HighlightedText text={cv.profil} facts={facts} setFacts={setFacts} />
        </p>
      </div>

      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          background: 'none',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: 8,
          padding: '5px 11px',
          fontSize: 11,
          color: 'var(--text2)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: 5,
          marginBottom: 12,
        }}
      >
        {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        {open ? d.collapse : d.expand}
      </button>

      {open && (
        <div style={{ fontSize: 13, color: 'var(--text-soft)', lineHeight: 1.65, marginBottom: 12 }}>
          {cv.ausbildung?.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <div
                style={{
                  fontWeight: 700,
                  color: 'var(--text2)',
                  marginBottom: 5,
                  fontSize: 10,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                }}
              >
                {d.education}
              </div>
              {cv.ausbildung.map((e, i) => (
                <div
                  key={i}
                  style={{ marginBottom: 5, paddingLeft: 10, borderLeft: '2px solid rgba(141,184,255,0.3)' }}
                >
                  <div style={{ color: 'var(--amber)', fontSize: 11, fontWeight: 600 }}>
                    <HighlightedText text={e.zeitraum} facts={facts} setFacts={setFacts} />
                  </div>
                  <div>
                    <HighlightedText text={e.beschreibung} facts={facts} setFacts={setFacts} />
                  </div>
                </div>
              ))}
            </div>
          )}
          {cv.berufserfahrung?.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <div
                style={{
                  fontWeight: 700,
                  color: 'var(--text2)',
                  marginBottom: 5,
                  fontSize: 10,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                }}
              >
                {d.experience}
              </div>
              {cv.berufserfahrung.map((e, i) => (
                <div
                  key={i}
                  style={{ marginBottom: 5, paddingLeft: 10, borderLeft: '2px solid rgba(141,184,255,0.3)' }}
                >
                  <div style={{ color: 'var(--amber)', fontSize: 11, fontWeight: 600 }}>
                    <HighlightedText text={e.zeitraum} facts={facts} setFacts={setFacts} />
                  </div>
                  <div>
                    <HighlightedText text={e.beschreibung} facts={facts} setFacts={setFacts} />
                  </div>
                </div>
              ))}
            </div>
          )}
          {cv.sprachkenntnisse?.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <div
                style={{
                  fontWeight: 700,
                  color: 'var(--text2)',
                  marginBottom: 5,
                  fontSize: 10,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                }}
              >
                {d.languages}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {cv.sprachkenntnisse.map((s, i) => (
                  <span key={i} style={{ fontSize: 12, color: 'var(--text-soft)' }}>
                    {s.sprache}{' '}
                    <span
                      style={{
                        background: 'rgba(141,184,255,0.2)',
                        color: 'var(--blue)',
                        border: '1px solid rgba(141,184,255,0.3)',
                        borderRadius: 4,
                        padding: '1px 6px',
                        fontSize: 10,
                        fontWeight: 700,
                      }}
                    >
                      {s.niveau}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
          {cv.kompetenzen?.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <div
                style={{
                  fontWeight: 700,
                  color: 'var(--text2)',
                  marginBottom: 5,
                  fontSize: 10,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                }}
              >
                {d.skills}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {cv.kompetenzen.map((k, i) => (
                  <span
                    key={i}
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 9999,
                      padding: '2px 10px',
                      fontSize: 11,
                      color: 'var(--text-soft)',
                    }}
                  >
                    {k}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div>
        <div
          style={{
            fontSize: 10,
            fontWeight: 700,
            color: 'var(--blue)',
            textTransform: 'uppercase',
            letterSpacing: '0.07em',
            marginBottom: 6,
          }}
        >
          {d.coverLetter}
        </div>
        <div
          style={{
            background: 'rgba(255,255,255,0.025)',
            border: '1px solid rgba(255,255,255,0.07)',
            borderRadius: 8,
            padding: '12px 14px',
            fontSize: 12,
            color: 'var(--text-soft)',
            lineHeight: 1.7,
            whiteSpace: 'pre-wrap',
          }}
        >
          <HighlightedText text={anschreiben} facts={facts} setFacts={setFacts} />
        </div>
      </div>
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────
