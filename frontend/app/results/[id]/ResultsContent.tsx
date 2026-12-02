'use client'

import { useLanguage } from '@/lib/LanguageContext'
import { ShareButton } from './ShareButton'
import DownloadPdfButton from './DownloadPdfButton'
import DocumentFactoryClient from './DocumentFactoryClient'
import PoolConsentCard from '@/components/PoolConsentCard'
import { ClipboardList, Target } from 'lucide-react'
import { DIMENSION_KEYS, scoreColor, scoreLabel, studentDisplayName, type Diagnostic } from './_lib/report'
import { useReportTranslation } from './_lib/useReportTranslation'
import { ReportNotFound, ReportPending, ReportRejected } from './_components/ReportStates'
import { ScoreTierIcon } from './_components/ScoreTierIcon'

export type { Diagnostic } from './_lib/report'

export default function ResultsContent({
  diagnostic,
  id,
  notFound,
}: {
  diagnostic: Diagnostic | null
  id: string
  notFound: boolean
}) {
  const { t, lang } = useLanguage()
  const r = t.results
  const { translation, translating } = useReportTranslation(id, diagnostic?.status === 'approved', lang)
  if (notFound || !diagnostic) return <ReportNotFound id={id} r={r} />
  if (diagnostic.status === 'pending') {
    return (
      <ReportPending
        id={id}
        r={r}
        showPoolConsent={diagnostic.students?.pathway === 'ausbildung'}
        initialConsent={diagnostic.employer_sharing_consent ?? false}
      />
    )
  }
  if (diagnostic.status === 'rejected') return <ReportRejected id={id} r={r} />

  const score = diagnostic.overall_score ?? 0
  const dims = diagnostic.dimension_scores
  const { label, sub } = scoreLabel(score, r)
  const report = translation
    ? {
        summary: translation.summary,
        next_step_message: translation.next_step_message,
        roadmap: translation.roadmap,
        recommendations: translation.recommendations,
      }
    : diagnostic
  const color = scoreColor(score)
  const displayName = studentDisplayName(diagnostic)

  const circumference = 2 * Math.PI * 54
  const dashOffset = circumference * (1 - score / 100)

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div className="max-w-3xl mx-auto px-4 py-16">
        {/* Section 1 — Hero score */}
        <div
          style={{
            background: 'radial-gradient(circle at 50% 0%, rgba(255,194,14,0.07) 0%, transparent 55%)',
            padding: '40px 0',
          }}
        >
          <div className="text-center animate-fade-up" style={{ paddingBottom: '64px' }}>
            <p className="animate-fade-up" style={{ color: 'var(--text2)', fontSize: '1.125rem' }}>
              {r.greeting} {displayName.split(' ')[0]}.
            </p>

            <div className="flex justify-center mt-8 animate-fade-up delay-1">
              <svg width="180" height="180" viewBox="0 0 120 120">
                <defs>
                  <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="var(--accent)" />
                    <stop offset="100%" stopColor="var(--accent)" />
                  </linearGradient>
                </defs>
                <circle cx="60" cy="60" r="54" fill="none" stroke="var(--bg2)" strokeWidth="8" />
                <circle
                  cx="60"
                  cy="60"
                  r="54"
                  fill="none"
                  stroke="url(#scoreGradient)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${circumference}`}
                  strokeDashoffset={`${dashOffset}`}
                  style={{ transform: 'rotate(-90deg)', transformOrigin: '60px 60px' }}
                />
                <text
                  x="60"
                  y="56"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="var(--text)"
                  fontSize="22"
                  fontWeight="700"
                  fontFamily="system-ui"
                >
                  {score}
                </text>
                <text
                  x="60"
                  y="74"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="var(--text2)"
                  fontSize="11"
                  fontFamily="system-ui"
                >
                  /100
                </text>
              </svg>
            </div>

            <div className="mt-4 animate-fade-up delay-2">
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
                <ScoreTierIcon score={score} />
              </div>
              <p className="font-bold text-2xl mt-2" style={{ color, letterSpacing: '-0.02em' }}>
                {label}
              </p>
              <p className="text-sm mt-1" style={{ color: 'var(--text2)' }}>
                {sub}
              </p>
            </div>

            {report.summary && (
              <p
                className="mx-auto mt-6 leading-relaxed animate-fade-up delay-3"
                style={{ color: 'var(--text2)', fontSize: '1.0625rem', maxWidth: '560px' }}
              >
                {report.summary}
              </p>
            )}
            {(translation || translating) && (
              <p className="mx-auto mt-3" style={{ color: 'var(--text3)', fontSize: '0.8125rem', maxWidth: '560px' }}>
                {translation ? r.translatedNote : r.translating}
              </p>
            )}

            <div
              className="animate-fade-up delay-3"
              style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '20px' }}
            >
              <a
                href={`/tracker/${id}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'var(--accent)',
                  color: 'var(--ink)',
                  padding: '12px 28px',
                  borderRadius: 4,
                  fontWeight: 600,
                  textDecoration: 'none',
                  fontSize: '14px',
                }}
              >
                <ClipboardList size={18} /> Open my tracker →
              </a>
              {diagnostic.students?.pathway === 'ausbildung' && (
                <a
                  href={`/matches/${id}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    background: 'rgba(245,158,87,0.12)',
                    border: '1px solid rgba(245,158,87,0.35)',
                    color: 'var(--amber)',
                    padding: '12px 28px',
                    borderRadius: '9999px',
                    fontWeight: 600,
                    textDecoration: 'none',
                    fontSize: '14px',
                  }}
                >
                  <Target size={18} /> View matched positions →
                </a>
              )}
            </div>

            {diagnostic.students?.pathway === 'ausbildung' && (
              <PoolConsentCard diagnosticId={id} initialConsent={diagnostic.employer_sharing_consent ?? false} />
            )}

            <DocumentFactoryClient diagnosticId={id} />
          </div>
        </div>

        {/* Section 2 — Dimension scores */}
        {dims && (
          <div style={{ paddingBottom: '64px' }}>
            <h2
              className="font-bold mb-8 animate-fade-up delay-2"
              style={{ fontSize: '1.5rem', color: 'var(--text)', letterSpacing: '-0.02em' }}
            >
              {r.yourScores}
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {DIMENSION_KEYS.map((key, index) => {
                const dimLabel = r[`dim_${key}` as const]
                const val = dims[key] ?? 0
                const c = scoreColor(val)
                const delayClass = `delay-${index + 1}` as
                  'delay-1' | 'delay-2' | 'delay-3' | 'delay-4' | 'delay-5' | 'delay-6'
                return (
                  <div
                    key={key}
                    className={`glass animate-fade-up ${delayClass}`}
                    style={{
                      padding: '24px',
                      borderLeft: `3px solid ${c}`,
                      borderRadius: '0 12px 12px 0',
                    }}
                  >
                    <div className="font-bold mt-2" style={{ fontSize: '1.875rem', color: c }}>
                      {val}
                    </div>
                    <div className="text-sm mt-1" style={{ color: 'var(--text2)' }}>
                      {dimLabel}
                    </div>
                    <div
                      className="rounded-full overflow-hidden mt-3"
                      style={{ height: '6px', background: 'var(--bg2)' }}
                    >
                      <div
                        style={
                          {
                            height: '100%',
                            borderRadius: '9999px',
                            background: c,
                            '--target-width': `${val}%`,
                            animation: `fillBar 1s ease forwards`,
                            animationDelay: `${0.3 + index * 0.1}s`,
                            width: '0%',
                          } as React.CSSProperties
                        }
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Section 3 — Roadmap */}
        {report.roadmap && report.roadmap.length > 0 && (
          <div style={{ paddingBottom: '64px' }}>
            <h2
              className="font-bold mb-2 animate-fade-up"
              style={{ fontSize: '1.5rem', color: 'var(--text)', letterSpacing: '-0.02em' }}
            >
              {r.yourRoadmap}
            </h2>
            <p className="mb-8 animate-fade-up" style={{ color: 'var(--text2)' }}>
              {r.roadmapSub}
            </p>

            <div style={{ position: 'relative' }}>
              {report.roadmap.map((step, i) => (
                <div
                  key={i}
                  className={`animate-fade-up delay-${Math.min(i + 1, 8) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`}
                  style={{ position: 'relative', paddingLeft: '48px', paddingBottom: '32px' }}
                >
                  {i < (report.roadmap?.length ?? 0) - 1 && (
                    <div
                      style={{
                        position: 'absolute',
                        left: '15px',
                        top: '28px',
                        bottom: 0,
                        width: '2px',
                        background: 'var(--bg2)',
                      }}
                    />
                  )}

                  <div
                    className="flex items-center justify-center font-bold"
                    style={{
                      position: 'absolute',
                      left: '4px',
                      top: '4px',
                      width: '24px',
                      height: '24px',
                      borderRadius: '9999px',
                      background: 'var(--accent)',
                      color: 'var(--ink)',
                      fontSize: '0.65rem',
                    }}
                  >
                    {step.month}
                  </div>

                  <div className="glass rounded-xl" style={{ padding: '20px' }}>
                    <div
                      className="uppercase tracking-wider"
                      style={{ fontSize: '0.6875rem', color: 'var(--text3)', marginBottom: '4px' }}
                    >
                      Month {step.month}
                    </div>
                    <h3 className="font-semibold" style={{ color: 'var(--text)', fontSize: '1.0625rem' }}>
                      {step.title}
                    </h3>
                    <p className="mt-2 leading-relaxed" style={{ color: 'var(--text2)', fontSize: '0.9375rem' }}>
                      {step.description}
                    </p>
                    {step.action_items && step.action_items.length > 0 && (
                      <ul className="mt-3 space-y-1">
                        {step.action_items.map((item, j) => (
                          <li key={j} className="flex gap-2 text-sm" style={{ color: 'var(--text2)' }}>
                            <span
                              style={{
                                width: '6px',
                                height: '6px',
                                borderRadius: '9999px',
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
              ))}
            </div>
          </div>
        )}

        {/* Section 4 — Recommendations */}
        {report.recommendations && report.recommendations.length > 0 && (
          <div style={{ paddingBottom: '64px' }}>
            <h2
              className="font-bold mb-8 animate-fade-up"
              style={{ fontSize: '1.5rem', color: 'var(--text)', letterSpacing: '-0.02em' }}
            >
              {r.recommended}
            </h2>
            <p
              style={{
                fontSize: '0.8125rem',
                color: 'var(--text3)',
                marginBottom: '20px',
                lineHeight: 1.6,
              }}
            >
              AI-suggested resources — verify program names and links independently before applying.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {report.recommendations.map((rec, i) => (
                <div
                  key={i}
                  className={`glass rounded-2xl animate-fade-up delay-${Math.min(i + 1, 3) as 1 | 2 | 3}`}
                  style={{ padding: '24px', display: 'flex', flexDirection: 'column' }}
                >
                  <span
                    className="rounded-full text-xs font-medium inline-block self-start mb-4"
                    style={{
                      background: 'var(--accent-dim)',
                      color: 'var(--accent-light)',
                      border: '1px solid rgba(255,194,14,0.2)',
                      padding: '3px 12px',
                    }}
                  >
                    {rec.type}
                  </span>
                  <h3 className="font-semibold" style={{ color: 'var(--text)', fontSize: '1rem' }}>
                    {rec.name}
                  </h3>
                  <p className="mt-2 leading-relaxed flex-1" style={{ color: 'var(--text2)', fontSize: '0.875rem' }}>
                    {rec.description}
                  </p>
                  {rec.url && (
                    <a
                      href={rec.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 block text-sm hover:underline"
                      style={{ color: 'var(--accent-light)' }}
                    >
                      Visit →
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Section 5 — CTA */}
        <div className="text-center animate-fade-up" style={{ paddingTop: '48px', paddingBottom: '48px' }}>
          <h2 className="font-bold" style={{ fontSize: '1.5rem', color: 'var(--text)', letterSpacing: '-0.02em' }}>
            {r.ctaTitle}
          </h2>
          <p className="mt-2 mb-6" style={{ color: 'var(--text2)' }}>
            {report.next_step_message ?? r.ctaBody}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <ShareButton id={id} />
            <a
              href="https://cal.com/lucas-barrios-qlrx5k/free-15-min-germany-pathway-consultation"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold rounded transition-all cta-button"
              style={{
                background: 'var(--accent)',
                color: 'var(--ink)',
                padding: '12px 24px',
                textDecoration: 'none',
              }}
            >
              {r.bookBtn}
            </a>
            <DownloadPdfButton studentName={displayName} diagnostic={diagnostic} />
          </div>
        </div>

        <p className="text-xs text-center mt-8 pb-8" style={{ color: 'var(--text3)' }}>
          {r.disclaimer}
        </p>
      </div>
    </div>
  )
}
