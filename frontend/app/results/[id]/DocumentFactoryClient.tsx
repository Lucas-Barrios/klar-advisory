'use client'
import { useState, useEffect, useMemo } from 'react'
import { FileText, Lock, RefreshCw } from 'lucide-react'
import { useLanguage } from '@/lib/LanguageContext'
import { fill } from '@/lib/i18n/format'
import ErrorMessage from '@/components/ErrorMessage'
import StagedProgress from '@/components/StagedProgress'
import { getErrorMessage } from '@/lib/errors'
import { downloadApplicationPdf, PlaceholderError, type CVData, type PdfLang } from '@/lib/applicationPdf'
import { API_URL } from '@/lib/api'
import { documentHeaders } from '@/lib/progressToken'
import {
  KNOWN_PLACEHOLDERS,
  remainingPlaceholderList,
  type DocumentFacts,
  type Documents,
  type MatchedPosition,
} from './_lib/documents'
import { CVColumn } from './_components/CVColumn'

export default function DocumentFactoryClient({ diagnosticId }: { diagnosticId: string }) {
  const { lang: siteLang, t } = useLanguage()
  const d = t.documents
  const generationStages = [
    { label: d.stageCv, durationMs: 5000 },
    { label: d.stageLetter, durationMs: 8000 },
    { label: d.stageTranslate, durationMs: 0 }, // holds until the API responds
  ]
  // German documents are always produced; a German-speaking visitor gets English as the second copy.
  const lang: 'en' | 'es' | 'fr' | 'pt' = siteLang === 'de' ? 'en' : siteLang
  const [loading, setLoading] = useState(false)
  const [documents, setDocuments] = useState<Documents | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Fact editor state
  const [facts, setFacts] = useState<Record<string, string>>({})
  const [selectedPositionIds, setSelectedPositionIds] = useState<string[]>([])
  const [matchedPositions, setMatchedPositions] = useState<MatchedPosition[]>([])
  const [regenerating, setRegenerating] = useState(false)
  const [regenError, setRegenError] = useState<string | null>(null)
  const [pdfError, setPdfError] = useState<string | null>(null)

  const langFlag = { en: '🇬🇧', es: '🇪🇸', fr: '🇫🇷', pt: '🇧🇷' }[lang]
  const langLabel = d[`lang_${lang}` as const]

  // Remaining (unfilled) placeholders for QA gate
  const remaining = useMemo(() => {
    if (!documents) return []
    return remainingPlaceholderList(documents)
  }, [documents])

  const downloadsLocked = remaining.length > 0

  // Fetch matched public listings once documents exist (free for every candidate)
  useEffect(() => {
    if (!documents) return
    fetch(`${API_URL}/api/diagnostic/${diagnosticId}/matches`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.matched_positions?.length) {
          setMatchedPositions(data.matched_positions)
        }
      })
      .catch(() => {})
  }, [documents, diagnosticId])

  // ── Generate ──────────────────────────────────────────────────────────────
  const generate = async () => {
    setLoading(true)
    setError(null)
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 60000)
    try {
      const res = await fetch(`${API_URL}/api/diagnostic/${diagnosticId}/generate-documents`, {
        method: 'POST',
        headers: documentHeaders(diagnosticId),
        body: JSON.stringify({ target_language: lang }),
        signal: controller.signal,
      })
      clearTimeout(timeout)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setDocuments(await res.json())
    } catch (err) {
      setError(getErrorMessage(err, 'documents', t.errors))
    } finally {
      setLoading(false)
    }
  }

  // ── Regenerate ────────────────────────────────────────────────────────────
  const handleRegenerate = async () => {
    setRegenerating(true)
    setRegenError(null)
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 90000)

    // Build DocumentFacts from the facts dict (placeholder text → value)
    const builtFacts: DocumentFacts = {}
    const placeholderValues: Record<string, string> = {}
    for (const [inner, value] of Object.entries(facts)) {
      if (!value || !value.trim()) continue
      const known = KNOWN_PLACEHOLDERS[inner]
      if (known) {
        builtFacts[known.factsKey] = value.trim()
      } else {
        placeholderValues[inner] = value.trim()
      }
    }
    if (Object.keys(placeholderValues).length > 0) {
      builtFacts.placeholder_values = placeholderValues
    }

    try {
      const res = await fetch(`${API_URL}/api/diagnostic/${diagnosticId}/regenerate-documents`, {
        method: 'POST',
        headers: documentHeaders(diagnosticId),
        body: JSON.stringify({
          target_language: lang,
          facts: Object.keys(builtFacts).length > 0 ? builtFacts : undefined,
          target_position_ids: selectedPositionIds.length > 0 ? selectedPositionIds : undefined,
        }),
        signal: controller.signal,
      })
      clearTimeout(timeout)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setDocuments(await res.json())
    } catch (err) {
      setRegenError(getErrorMessage(err, 'documents', t.errors))
    } finally {
      setRegenerating(false)
    }
  }

  // ── PDF download ──────────────────────────────────────────────────────────
  const handleDownload = async (cv: CVData, letter: string, pdfLang: PdfLang, filename: string) => {
    if (downloadsLocked) return
    setPdfError(null)
    try {
      await downloadApplicationPdf({ cv, letter, lang: pdfLang, facts }, filename)
    } catch (err) {
      if (err instanceof PlaceholderError) {
        setPdfError(fill(t.errors.missingFields, { fields: err.remaining.join(', ') }))
      } else {
        setPdfError(getErrorMessage(err, 'documents', t.errors))
      }
    }
  }

  // ── Documents generated — show editor + preview ───────────────────────────
  if (documents) {
    const cvDe = documents.cv_de ?? documents.cv
    const anschDe = documents.anschreiben_de ?? documents.anschreiben
    const cvTarget = documents.cv_target ?? null
    const anschTarget = documents.anschreiben_target ?? null

    const hasFacts = Object.values(facts).some((v) => v.trim().length > 0)

    return (
      <div style={{ marginTop: 24 }}>
        <style>{`
          @keyframes cvPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } }
          @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        `}</style>

        {/* Quiet instruction */}
        <p style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 16, marginTop: 0 }}>
          {d.editHint.split('{field}')[0]}
          <span style={{ color: 'var(--amber)' }}>{d.editHintField}</span>
          {d.editHint.split('{field}')[1]}
        </p>

        {/* ── Tailor to a Position ─────────────────────────────────────────── */}
        {matchedPositions.length > 0 && (
          <div
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 12,
              padding: 16,
              marginBottom: 20,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>{d.tailorTitle}</div>
            <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 10 }}>{d.tailorBody}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {matchedPositions.map((p) => {
                const sel = selectedPositionIds.includes(p.refnr)
                return (
                  <button
                    key={p.refnr}
                    onClick={() =>
                      setSelectedPositionIds((ids) => (sel ? ids.filter((id) => id !== p.refnr) : [...ids, p.refnr]))
                    }
                    style={{
                      background: sel ? 'rgba(141,184,255,0.25)' : 'rgba(255,255,255,0.04)',
                      border: sel ? '1px solid rgba(141,184,255,0.5)' : '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 4,
                      padding: '5px 12px',
                      fontSize: 11,
                      color: sel ? 'var(--blue)' : 'var(--text2)',
                      cursor: 'pointer',
                    }}
                  >
                    {p.titel ?? p.beruf ?? p.refnr}
                    {p.arbeitgeber ? ` · ${p.arbeitgeber}` : ''}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* ── QA gate status ───────────────────────────────────────────────── */}
        {downloadsLocked ? (
          <div
            style={{
              background: 'rgba(245,158,87,0.08)',
              border: '1px solid rgba(245,158,87,0.25)',
              borderRadius: 8,
              padding: '12px 16px',
              marginBottom: 16,
              fontSize: 13,
              color: 'var(--amber)',
            }}
          >
            <strong>{remaining.length === 1 ? d.missingOne : fill(d.missingMany, { n: remaining.length })}</strong>
            <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {remaining.map((ph) => (
                <span
                  key={ph}
                  style={{
                    background: 'rgba(245,158,87,0.15)',
                    color: 'var(--amber)',
                    padding: '1px 8px',
                    borderRadius: 4,
                    fontSize: 12,
                  }}
                >
                  {ph}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div
            style={{
              background: 'rgba(255,194,14,0.08)',
              border: '1px solid rgba(255,194,14,0.25)',
              borderRadius: 8,
              padding: '12px 16px',
              marginBottom: 16,
              fontSize: 13,
              color: 'var(--accent-light)',
            }}
          >
            {d.allComplete}
          </div>
        )}

        {/* ── Document preview ─────────────────────────────────────────────── */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: cvTarget ? '1fr 1fr' : '1fr',
            gap: 16,
            marginBottom: 20,
          }}
        >
          <div
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 12,
              padding: 18,
            }}
          >
            <div
              style={{
                fontSize: 13,
                fontWeight: 700,
                color: 'var(--text)',
                marginBottom: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              🇩🇪 <span>DE</span>
            </div>
            <CVColumn cv={cvDe} anschreiben={anschDe} facts={facts} setFacts={setFacts} regenerating={regenerating} />
          </div>

          {cvTarget && anschTarget && (
            <div
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: 12,
                padding: 18,
              }}
            >
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: 'var(--text)',
                  marginBottom: 14,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                {langFlag} <span>{lang.toUpperCase()}</span>
              </div>
              <CVColumn
                cv={cvTarget}
                anschreiben={anschTarget}
                facts={facts}
                setFacts={setFacts}
                regenerating={regenerating}
              />
            </div>
          )}
        </div>

        {/* ── Download buttons — gated ─────────────────────────────────────── */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            onClick={() => handleDownload(cvDe, anschDe, 'de', 'Bewerbung_DE.pdf')}
            disabled={downloadsLocked}
            title={downloadsLocked ? fill(d.fillFirst, { n: remaining.length }) : fill(d.download, { lang: 'DE' })}
            style={{
              background: downloadsLocked ? 'rgba(255,255,255,0.04)' : 'rgba(141,184,255,0.12)',
              border: downloadsLocked ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(141,184,255,0.3)',
              borderRadius: 9999,
              padding: '10px 22px',
              fontSize: 13,
              color: downloadsLocked ? 'var(--text4)' : 'var(--blue)',
              cursor: downloadsLocked ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <FileText size={14} /> {fill(d.download, { lang: 'DE' })}
            {downloadsLocked && <Lock size={12} style={{ opacity: 0.5 }} />}
          </button>
          {cvTarget && anschTarget && (
            <button
              onClick={() => handleDownload(cvTarget, anschTarget, lang, `Bewerbung_${lang.toUpperCase()}.pdf`)}
              disabled={downloadsLocked}
              title={
                downloadsLocked
                  ? fill(d.fillFirst, { n: remaining.length })
                  : fill(d.download, { lang: lang.toUpperCase() })
              }
              style={{
                background: downloadsLocked ? 'rgba(255,255,255,0.04)' : 'rgba(141,184,255,0.12)',
                border: downloadsLocked ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(141,184,255,0.3)',
                borderRadius: 9999,
                padding: '10px 22px',
                fontSize: 13,
                color: downloadsLocked ? 'var(--text4)' : 'var(--blue)',
                cursor: downloadsLocked ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <FileText size={14} /> {fill(d.download, { lang: lang.toUpperCase() })}
              {downloadsLocked && <Lock size={12} style={{ opacity: 0.5 }} />}
            </button>
          )}
        </div>

        {/* PDF download error (e.g. blocked by unfilled placeholders) */}
        {pdfError && (
          <div style={{ marginTop: 16 }}>
            <ErrorMessage message={pdfError} onDismiss={() => setPdfError(null)} />
          </div>
        )}

        {/* Regenerate error */}
        {regenError && (
          <div style={{ marginTop: 16 }}>
            <ErrorMessage message={regenError} onRetry={handleRegenerate} onDismiss={() => setRegenError(null)} />
          </div>
        )}

        {/* ── Floating "Update My CV" — visible once any placeholder is filled */}
        {hasFacts && (
          <div style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 100 }}>
            <button
              onClick={handleRegenerate}
              disabled={regenerating}
              style={{
                background: regenerating ? 'var(--k-hairline)' : 'var(--accent)',
                color: 'var(--ink)',
                padding: '12px 28px',
                borderRadius: 4,
                fontWeight: 700,
                fontSize: 14,
                border: 'none',
                cursor: regenerating ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                boxShadow: '0 4px 24px rgba(0,0,0,0.5), 0 1px 8px rgba(141,184,255,0.4)',
                opacity: regenerating ? 0.85 : 1,
              }}
            >
              <RefreshCw size={15} style={{ animation: regenerating ? 'spin 1s linear infinite' : 'none' }} />
              {regenerating ? d.updating : d.update}
            </button>
          </div>
        )}
      </div>
    )
  }

  // ── Unlocked — not yet generated ──────────────────────────────────────────
  return (
    <div style={{ marginTop: 24 }}>
      {loading ? (
        <div style={{ maxWidth: 400 }}>
          <StagedProgress stages={generationStages} />
        </div>
      ) : (
        <>
          <button
            onClick={generate}
            style={{
              background: 'var(--accent)',
              color: 'var(--ink)',
              padding: '12px 28px',
              borderRadius: 4,
              fontWeight: 600,
              fontSize: 14,
              border: 'none',
              cursor: 'pointer',
            }}
          >
            <FileText size={16} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
            {d.generate}
          </button>
          <p style={{ color: 'var(--text3)', fontSize: 12, marginTop: 8 }}>
            {fill(d.generatedIn, { lang: langLabel })} {langFlag}
          </p>
        </>
      )}
      {error && (
        <div style={{ marginTop: 8 }}>
          <ErrorMessage message={error} onRetry={generate} onDismiss={() => setError(null)} />
        </div>
      )}
    </div>
  )
}
