'use client'

import { useEffect, useState } from 'react'
import { useLanguage } from '@/lib/LanguageContext'
import CopyLinkButton from './CopyLinkButton'
import { ShareButton } from './ShareButton'
import DownloadPdfButton from './DownloadPdfButton'
import PoolConsentCard from '@/components/PoolConsentCard'
import DocumentFactoryClient from './DocumentFactoryClient'
import { Dumbbell, TrendingUp, Star, Rocket, ClipboardList, Target } from 'lucide-react'

type RoadmapStep = {
  month: number
  title: string
  description: string
  action_items: string[]
}

type Recommendation = {
  name: string
  type: string
  description: string
  url: string | null
}

type DimensionScores = {
  language: number
  education: number
  pathway_fit: number
  timeline: number
  financial: number
  documentation: number
}

export type Diagnostic = {
  id: string
  status: 'pending' | 'approved' | 'rejected'
  overall_score: number | null
  summary: string | null
  next_step_message?: string | null
  dimension_scores: DimensionScores | null
  roadmap: RoadmapStep[] | null
  recommendations: Recommendation[] | null
  completed_steps: number[] | null
  employer_sharing_consent?: boolean
  student?: {
    name?: string | null
  } | null
  students: {
    name?: string | null
    full_name?: string | null
    email?: string | null
    pathway?: string | null
  } | null
}

function studentDisplayName(diagnostic: Diagnostic): string {
  return (
    diagnostic.students?.name
    ?? diagnostic.students?.full_name
    ?? diagnostic.student?.name
    ?? 'Student'
  )
}

function scoreColor(score: number): string {
  if (score < 40) return '#F87171'
  if (score < 60) return '#F59E57'
  if (score < 80) return '#8DB8FF'
  return '#FFC20E'
}

function ScoreTierIcon({ score }: { score: number }) {
  const color = scoreColor(score)
  if (score < 40) return <Dumbbell size={28} color={color} />
  if (score < 60) return <TrendingUp size={28} color={color} />
  if (score < 80) return <Star size={28} color={color} />
  return <Rocket size={28} color={color} />
}

type ResultsCopy = ReturnType<typeof useLanguage>['t']['results']

function scoreLabel(score: number, r: ResultsCopy): { label: string; sub: string } {
  if (score < 40) return { label: r.tierLow, sub: r.tierLowSub }
  if (score < 60) return { label: r.tierMid, sub: r.tierMidSub }
  if (score < 80) return { label: r.tierGood, sub: r.tierGoodSub }
  return { label: r.tierHigh, sub: r.tierHighSub }
}

const DIMENSION_KEYS: (keyof DimensionScores)[] = ['language', 'education', 'pathway_fit', 'timeline', 'financial', 'documentation']

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'
type TranslatedReport = Pick<Diagnostic, 'summary' | 'next_step_message' | 'roadmap' | 'recommendations'> & {
  lang: string
  translated: boolean
}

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
  // Translations fetched so far, per language; null means "not available, show English".
  const [translations, setTranslations] = useState<Partial<Record<string, TranslatedReport | null>>>({})
  const approved = diagnostic?.status === 'approved'
  const wantsTranslation = approved && lang !== 'en'
  const translation = wantsTranslation ? (translations[lang] ?? null) : null
  const translating = wantsTranslation && !(lang in translations)

  // The report was reviewed in English; other languages are machine translations
  // made after approval. English stays on screen until the translation arrives.
  useEffect(() => {
    if (!wantsTranslation || lang in translations) return
    let cancelled = false
    fetch(`${API_URL}/api/diagnostic/${encodeURIComponent(id)}/translation?lang=${lang}`)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((data: TranslatedReport | null) => {
        if (!cancelled) setTranslations((prev) => ({ ...prev, [lang]: data && data.translated ? data : null }))
      })
    return () => {
      cancelled = true
    }
  }, [wantsTranslation, lang, id, translations])

  if (notFound || !diagnostic) {
    return (
      <div style={{
        minHeight: '100vh',
        background: '#1B2229',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
        textAlign: 'center',
        padding: '24px'
      }}>
        <div style={{ marginBottom: '16px' }}>
          <Rocket size={48} color="#8E9BA7" />
        </div>
        <h2 style={{ fontSize: '24px', fontWeight: 700, color: '#F4F6F8', margin: 0 }}>
          {r.notFoundTitle}
        </h2>
        <p style={{
          color: '#A9B6C1',
          marginTop: '12px',
          marginBottom: '8px',
          maxWidth: '360px',
          lineHeight: 1.6
        }}>
          {r.notFoundBody}
        </p>
        <p style={{ color: '#8E9BA7', fontSize: '12px', marginBottom: '32px', fontFamily: 'monospace' }}>
          ID: {id}
        </p>
        <a href="/diagnostic" style={{
          background: 'var(--accent)',
          color: '#0D2440',
          padding: '12px 28px',
          borderRadius: 4,
          fontWeight: 600,
          textDecoration: 'none',
          fontSize: '15px'
        }}>
          {r.startNew}
        </a>
      </div>
    )
  }

  if (diagnostic.status === 'pending') {
    return (
      <div
        className="min-h-screen flex items-center justify-center px-4"
        style={{ background: '#1B2229' }}
      >
        <div className="text-center" style={{ maxWidth: '420px' }}>
          <div
            className="mx-auto mb-6 flex items-center justify-center"
            style={{
              width: '80px',
              height: '80px',
              borderRadius: '9999px',
              background: 'var(--accent-dim)',
              border: '1px solid rgba(255,194,14,0.3)',
            }}
          >
            <span style={{ color: 'var(--accent)', fontSize: '1.875rem' }}>✓</span>
          </div>

          <h1
            className="font-bold"
            style={{
              fontSize: '1.875rem',
              color: '#F4F6F8',
              letterSpacing: '-0.02em',
              marginTop: '24px',
            }}
          >
            {r.pendingTitle}
          </h1>

          <p
            className="mt-4 leading-relaxed"
            style={{ color: '#A9B6C1', fontSize: '0.9375rem', maxWidth: '420px' }}
          >
            {r.pendingBody}
          </p>

          <div
            className="inline-block glass rounded-full mt-8"
            style={{ padding: '8px 16px', fontSize: '0.75rem', color: '#8E9BA7' }}
          >
            ID: {id}
          </div>

          <div className="flex justify-center">
            <CopyLinkButton />
          </div>

          {diagnostic.students?.pathway === 'ausbildung' && (
            <div className="text-left">
              <PoolConsentCard diagnosticId={id} initialConsent={diagnostic.employer_sharing_consent ?? false} />
            </div>
          )}

          <div className="flex items-center justify-center gap-2 mt-6">
            <span className="dot-pulse" />
            <span className="dot-pulse" />
            <span className="dot-pulse" />
          </div>
        </div>
      </div>
    )
  }

  if (diagnostic.status === 'rejected') {
    return (
      <div
        className="min-h-screen flex items-center justify-center px-4"
        style={{ background: '#1B2229' }}
      >
        <div className="text-center" style={{ maxWidth: '420px' }}>
          <div
            className="mx-auto mb-6 flex items-center justify-center"
            style={{
              width: '80px',
              height: '80px',
              borderRadius: '9999px',
              background: 'rgba(245,158,87,0.1)',
              border: '1px solid rgba(245,158,87,0.3)',
            }}
          >
            <span style={{ color: '#F59E57', fontSize: '1.875rem' }}>!</span>
          </div>

          <h1
            className="font-bold"
            style={{
              fontSize: '1.875rem',
              color: '#F4F6F8',
              letterSpacing: '-0.02em',
              marginTop: '24px',
            }}
          >
            Results not available
          </h1>

          <p
            className="mt-4 leading-relaxed"
            style={{ color: '#A9B6C1', fontSize: '0.9375rem', maxWidth: '420px' }}
          >
            This diagnostic was reviewed and cannot be released as a completed report.
          </p>

          <div
            className="inline-block glass rounded-full mt-8"
            style={{ padding: '8px 16px', fontSize: '0.75rem', color: '#8E9BA7' }}
          >
            ID: {id}
          </div>
        </div>
      </div>
    )
  }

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
    <div style={{ background: '#1B2229', minHeight: '100vh' }}>
      <div className="max-w-3xl mx-auto px-4 py-16">

        {/* Section 1 — Hero score */}
        <div style={{
          background: 'radial-gradient(circle at 50% 0%, rgba(255,194,14,0.07) 0%, transparent 55%)',
          padding: '40px 0',
        }}>
        <div className="text-center animate-fade-up" style={{ paddingBottom: '64px' }}>
          <p className="animate-fade-up" style={{ color: '#A9B6C1', fontSize: '1.125rem' }}>
            {r.greeting} {displayName.split(' ')[0]}.
          </p>

          <div className="flex justify-center mt-8 animate-fade-up delay-1">
            <svg width="180" height="180" viewBox="0 0 120 120">
              <defs>
                <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFC20E" />
                  <stop offset="100%" stopColor="#FFC20E" />
                </linearGradient>
              </defs>
              <circle cx="60" cy="60" r="54" fill="none" stroke="#232D36" strokeWidth="8" />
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
                fill="#F4F6F8"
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
                fill="#A9B6C1"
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
            <p className="text-sm mt-1" style={{ color: '#A9B6C1' }}>
              {sub}
            </p>
          </div>

          {report.summary && (
            <p
              className="mx-auto mt-6 leading-relaxed animate-fade-up delay-3"
              style={{ color: '#A9B6C1', fontSize: '1.0625rem', maxWidth: '560px' }}
            >
              {report.summary}
            </p>
          )}
          {(translation || translating) && (
            <p className="mx-auto mt-3" style={{ color: '#8E9BA7', fontSize: '0.8125rem', maxWidth: '560px' }}>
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
                color: '#0D2440',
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
                  color: '#F59E57',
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
            <PoolConsentCard
              diagnosticId={id}
              initialConsent={diagnostic.employer_sharing_consent ?? false}
            />
          )}

          <DocumentFactoryClient diagnosticId={id} />
        </div>
        </div>

        {/* Section 2 — Dimension scores */}
        {dims && (
          <div style={{ paddingBottom: '64px' }}>
            <h2
              className="font-bold mb-8 animate-fade-up delay-2"
              style={{ fontSize: '1.5rem', color: '#F4F6F8', letterSpacing: '-0.02em' }}
            >
              {r.yourScores}
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {DIMENSION_KEYS.map((key, index) => {
                const dimLabel = r[`dim_${key}` as const]
                const val = dims[key] ?? 0
                const c = scoreColor(val)
                const delayClass = `delay-${index + 1}` as
                  | 'delay-1' | 'delay-2' | 'delay-3' | 'delay-4' | 'delay-5' | 'delay-6'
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
                    <div
                      className="font-bold mt-2"
                      style={{ fontSize: '1.875rem', color: c }}
                    >
                      {val}
                    </div>
                    <div className="text-sm mt-1" style={{ color: '#A9B6C1' }}>
                      {dimLabel}
                    </div>
                    <div
                      className="rounded-full overflow-hidden mt-3"
                      style={{ height: '6px', background: '#232D36' }}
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
              style={{ fontSize: '1.5rem', color: '#F4F6F8', letterSpacing: '-0.02em' }}
            >
              {r.yourRoadmap}
            </h2>
            <p className="mb-8 animate-fade-up" style={{ color: '#A9B6C1' }}>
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
                        background: '#232D36',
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
                      color: '#0D2440',
                      fontSize: '0.65rem',
                    }}
                  >
                    {step.month}
                  </div>

                  <div className="glass rounded-xl" style={{ padding: '20px' }}>
                    <div
                      className="uppercase tracking-wider"
                      style={{ fontSize: '0.6875rem', color: '#8E9BA7', marginBottom: '4px' }}
                    >
                      Month {step.month}
                    </div>
                    <h3
                      className="font-semibold"
                      style={{ color: '#F4F6F8', fontSize: '1.0625rem' }}
                    >
                      {step.title}
                    </h3>
                    <p
                      className="mt-2 leading-relaxed"
                      style={{ color: '#A9B6C1', fontSize: '0.9375rem' }}
                    >
                      {step.description}
                    </p>
                    {step.action_items && step.action_items.length > 0 && (
                      <ul className="mt-3 space-y-1">
                        {step.action_items.map((item, j) => (
                          <li
                            key={j}
                            className="flex gap-2 text-sm"
                            style={{ color: '#A9B6C1' }}
                          >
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
              style={{ fontSize: '1.5rem', color: '#F4F6F8', letterSpacing: '-0.02em' }}
            >
              {r.recommended}
            </h2>
            <p
              style={{
                fontSize: '0.8125rem',
                color: '#8E9BA7',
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
                  <h3 className="font-semibold" style={{ color: '#F4F6F8', fontSize: '1rem' }}>
                    {rec.name}
                  </h3>
                  <p
                    className="mt-2 leading-relaxed flex-1"
                    style={{ color: '#A9B6C1', fontSize: '0.875rem' }}
                  >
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
        <div
          className="text-center animate-fade-up"
          style={{ paddingTop: '48px', paddingBottom: '48px' }}
        >
          <h2
            className="font-bold"
            style={{ fontSize: '1.5rem', color: '#F4F6F8', letterSpacing: '-0.02em' }}
          >
            {r.ctaTitle}
          </h2>
          <p className="mt-2 mb-6" style={{ color: '#A9B6C1' }}>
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
                color: '#0D2440',
                padding: '12px 24px',
                textDecoration: 'none',
              }}
            >
              {r.bookBtn}
            </a>
            <DownloadPdfButton
              studentName={displayName}
              diagnostic={diagnostic}
            />
          </div>
        </div>

        <p
          className="text-xs text-center mt-8 pb-8"
          style={{ color: '#8E9BA7' }}
        >
          {r.disclaimer}
        </p>
      </div>
    </div>
  )
}
