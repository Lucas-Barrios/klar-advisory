'use client'

// Candidate results: the eight homepage stops with the candidate's position,
// what to prepare before companies see the profile, then the reviewed plan.
// Position and checklist come from the backend (services/journey.py); this page
// only renders codes into copy. Older backends without `journey` get a minimal
// fallback so the page never breaks.

import { useEffect, useState } from 'react'
import { useLanguage } from '@/lib/LanguageContext'
import { landingCopy } from '@/lib/landingCopy'
import PoolConsentCard from '@/components/PoolConsentCard'
import type { Journey, JourneyDetail, ProfileUpdate, StopKey } from '@/lib/journey'
import { readProgressToken } from '@/lib/progressToken'
import AccessLinkRequest from './AccessLinkRequest'
import { STOP_KEYS } from '@/lib/journey'
import CopyLinkButton from './CopyLinkButton'
import DocumentFactoryClient from './DocumentFactoryClient'
import DownloadPdfButton from './DownloadPdfButton'
import JourneyRoute from './JourneyRoute'
import PrepChecklist from './PrepChecklist'

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? 'hello@klaradvisory.de'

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
  journey?: Journey | null
  profile_update?: ProfileUpdate | null
  student?: { name?: string | null } | null
  students: {
    name?: string | null
    full_name?: string | null
    email?: string | null
    pathway?: string | null
  } | null
}

const DIMENSIONS: (keyof DimensionScores)[] = [
  'language', 'education', 'pathway_fit', 'timeline', 'documentation', 'financial',
]

/** Backend without the journey (before this release): position from status and consent only. */
function fallbackJourney(d: Diagnostic, consent: boolean): Journey {
  const approved = d.status === 'approved'
  const current: StopKey = approved ? 'shortlist' : 'review'
  const currentIndex = STOP_KEYS.indexOf(current)
  return {
    current_stop: current,
    detail: approved ? (consent ? 'matching' : 'needs_consent') : 'in_review',
    stops: STOP_KEYS.map((key, i) => ({
      key, state: i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'upcoming',
    })),
    preparation: [],
  }
}

/** Consent changes on this page move the candidate between "needs consent" and the rest. */
function withConsent(journey: Journey, consent: boolean, initialConsent: boolean): Journey {
  if (journey.current_stop !== 'shortlist' || consent === initialConsent) return journey
  if (!consent) return { ...journey, detail: 'needs_consent' }
  return journey.detail === 'needs_consent' ? { ...journey, detail: 'matching' } : journey
}

function headlineKey(journey: Journey): string {
  if (journey.current_stop === null) return 'finished'
  const byDetail: Partial<Record<JourneyDetail, string>> = {
    in_review: 'review', needs_consent: 'needs_consent', needs_preparation: 'needs_preparation',
    matching: 'matching', with_company: 'with_company', company_interested: 'company_interested',
    interviewing: 'interviewing',
  }
  return (journey.detail && byDetail[journey.detail]) || journey.current_stop
}

export default function ResultsContent({
  diagnostic,
  id,
  notFound,
  demo = false,
}: {
  diagnostic: Diagnostic | null
  id: string
  notFound: boolean
  demo?: boolean
}) {
  const { t, lang } = useLanguage()
  const j = t.journey
  const initialConsent = diagnostic?.employer_sharing_consent ?? false
  const [consent, setConsent] = useState(initialConsent)
  // null until checked on the client; reading also consumes an emailed #access= link
  const [hasToken, setHasToken] = useState<boolean | null>(null)
  useEffect(() => {
    setHasToken(Boolean(readProgressToken(id)))
    // An emailed link pasted into a tab that already shows this page only changes
    // the #fragment (no reload): take the token and reload so every part sees it.
    const onHash = () => {
      if (window.location.hash.includes('access=') && readProgressToken(id)) window.location.reload()
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [id])

  if (notFound || !diagnostic) {
    return (
      <Simple title={j.notFoundTitle} body={j.notFoundBody}>
        <a className="k-btn k-btn-primary" href="/diagnostic">{j.newCheck}</a>
      </Simple>
    )
  }

  if (diagnostic.status === 'rejected') {
    return (
      <Simple title={j.rejectedTitle} body={j.rejectedBody}>
        <a className="k-btn k-btn-primary" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </Simple>
    )
  }

  const approved = diagnostic.status === 'approved'
  const ausbildung = diagnostic.students?.pathway === 'ausbildung'
  const journey = withConsent(diagnostic.journey ?? fallbackJourney(diagnostic, initialConsent), consent, initialConsent)
  const key = headlineKey(journey)
  const name = diagnostic.students?.name ?? diagnostic.student?.name ?? ''
  const firstName = name.trim().split(/\s+/)[0]
  const currentIndex = journey.current_stop ? STOP_KEYS.indexOf(journey.current_stop) : STOP_KEYS.length - 1
  const stopName = `${j.stopOf.replace('{n}', String(currentIndex + 1))} · ${landingCopy[lang].route.stops[currentIndex]?.name ?? ''}`
  const score = diagnostic.overall_score
  const dims = diagnostic.dimension_scores
  const cta =
    journey.detail === 'needs_consent' && ausbildung ? { href: '#introductions', label: j.ctaConsent }
      : journey.detail === 'needs_preparation' && journey.preparation.length ? { href: '#prepare', label: j.ctaPrepare }
        : null

  return (
    <div className="k-light min-h-screen">
      {demo && (
        <p className="k-dark m-0 px-4 py-3 text-center text-[16px] md:px-12" role="note">{j.demoBanner}</p>
      )}

      {/* Where you are */}
      <header className="mx-auto max-w-[1200px] px-4 pb-10 pt-12 md:px-12 md:pt-16">
        <p className="k-muted m-0 mb-3 font-bold">
          {firstName && approved ? `${j.hello.replace('{name}', firstName)} ` : ''}{stopName}
        </p>
        <h1 className="k-display m-0 max-w-[18ch] text-[44px] md:text-[64px]" style={{ lineHeight: 0.95 }}>
          {j[`h_${key}` as keyof typeof j]}
        </h1>
        <p className="m-0 mt-5 max-w-[40em] text-[19px]">{j[`b_${key}` as keyof typeof j]}</p>
        {cta && <a className="k-btn k-btn-primary mt-7" href={cta.href}>{cta.label}</a>}
      </header>

      <div className="mx-auto max-w-[1200px] px-4 pb-16 md:px-12">
        <JourneyRoute journey={journey} />
      </div>

      <div className="mx-auto grid max-w-[880px] gap-16 px-4 pb-20 md:px-6">
        {!demo && hasToken === false && <AccessLinkRequest diagnosticId={id} />}

        {ausbildung && (
          <section id="introductions" aria-label={j.introTitle} className="scroll-mt-24">
            <PoolConsentCard diagnosticId={id} initialConsent={initialConsent} onChange={setConsent} demo={demo} />
          </section>
        )}

        {journey.preparation.length > 0 && (
          <PrepChecklist diagnosticId={id} tasks={journey.preparation} demo={demo}
            profileUpdate={diagnostic.profile_update ?? null} />
        )}

        {approved && diagnostic.roadmap && diagnostic.roadmap.length > 0 && (
          <section id="plan" aria-labelledby="plan-title" className="scroll-mt-24">
            <h2 id="plan-title" className="k-display m-0 text-[32px] md:text-[40px]" style={{ lineHeight: 1 }}>
              {j.planTitle}
            </h2>
            <p className="k-muted m-0 mb-6 mt-2">{j.planSub}</p>
            {diagnostic.summary && <p className="m-0 mb-8 max-w-[44em] text-[19px]">{diagnostic.summary}</p>}
            <ol className="m-0 grid list-none gap-0 p-0">
              {diagnostic.roadmap.map((step, i) => (
                <li key={`${step.month}-${i}`} className="grid gap-2 py-5 md:grid-cols-[140px_1fr] md:gap-6"
                  style={{ borderTop: '1px solid var(--k-hairline)' }}>
                  <p className="k-display m-0 text-[22px]" style={{ lineHeight: 1.1 }}>
                    {j.month.replace('{n}', String(step.month))}
                  </p>
                  <div>
                    <h3 className="m-0 text-[19px] font-bold">{step.title}</h3>
                    <p className="m-0 mt-1 max-w-[42em]">{step.description}</p>
                    {step.action_items?.length > 0 && (
                      <ul className="m-0 mt-3 grid gap-1 pl-5 text-[16px]">
                        {step.action_items.map((item, k) => <li key={k}>{item}</li>)}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {approved && score !== null && dims && (
          <section aria-labelledby="readiness-title">
            <h2 id="readiness-title" className="k-display m-0 text-[32px] md:text-[40px]" style={{ lineHeight: 1 }}>
              {j.readinessTitle}
            </h2>
            <p className="k-muted m-0 mb-6 mt-2">{j.readinessSub.replace('{score}', String(score))}</p>
            <dl className="m-0 grid gap-4 sm:grid-cols-2">
              {DIMENSIONS.map((dim) => {
                const value = dims[dim] ?? 0
                return (
                  <div key={dim}>
                    <div className="flex justify-between gap-3 text-[16px]">
                      <dt>{j[`dim_${dim}`]}</dt>
                      <dd className="m-0 font-bold">{value}</dd>
                    </div>
                    <div aria-hidden="true" className="mt-1.5 h-2 rounded" style={{ background: 'var(--k-hairline)' }}>
                      <div className="h-2 rounded" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: 'var(--k-ink)' }} />
                    </div>
                  </div>
                )
              })}
            </dl>
          </section>
        )}
      </div>

      {approved && !demo && (
        <section aria-labelledby="docs-title" className="k-dark px-4 py-16 md:px-12">
          <div className="mx-auto max-w-[880px]">
            <h2 id="docs-title" className="k-display m-0 text-[32px] md:text-[40px]" style={{ lineHeight: 1 }}>
              {j.docsTitle}
            </h2>
            <DocumentFactoryClient diagnosticId={id} />
            {ausbildung && (
              <a className="k-link mt-8 inline-block" href={`/matches/${encodeURIComponent(id)}`}>{j.matchesLink}</a>
            )}
          </div>
        </section>
      )}

      <div className="mx-auto grid max-w-[880px] gap-12 px-4 py-16 md:px-6">
        {approved && diagnostic.recommendations && diagnostic.recommendations.length > 0 && (
          <details className="rounded-xl p-6" style={{ background: 'var(--k-ground-raised)', border: '1px solid var(--k-hairline)' }}>
            <summary className="cursor-pointer text-[19px] font-bold">{j.resourcesTitle}</summary>
            <p className="k-muted m-0 mb-4 mt-3 text-[16px]">{j.resourcesNote}</p>
            <ul className="m-0 grid list-none gap-4 p-0">
              {diagnostic.recommendations.map((rec, i) => (
                <li key={i}>
                  <p className="m-0 font-bold">
                    {rec.url
                      ? <a className="k-link" href={rec.url} target="_blank" rel="noopener noreferrer">{rec.name}</a>
                      : rec.name}
                    <span className="k-muted font-normal"> · {rec.type}</span>
                  </p>
                  <p className="m-0 mt-1 text-[16px]">{rec.description}</p>
                </li>
              ))}
            </ul>
          </details>
        )}

        <div className="flex flex-wrap items-center gap-4">
          {!demo && <CopyLinkButton id={id} />}
          {approved && !demo && <DownloadPdfButton studentName={name || 'Klar'} diagnostic={diagnostic} />}
        </div>
        <p className="m-0">
          <strong>{j.helpTitle}</strong> {j.helpBody}{' '}
          <a className="k-link" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </p>
        <p className="k-muted m-0 text-[15px]">{t.results.disclaimer}</p>
      </div>
    </div>
  )
}

function Simple({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="k-light min-h-screen">
      <div className="mx-auto max-w-[720px] px-4 py-20 md:py-28">
        <h1 className="k-display m-0 text-[44px] md:text-[60px]" style={{ lineHeight: 0.95 }}>{title}</h1>
        <p className="m-0 mb-8 mt-5 max-w-[36em] text-[19px]">{body}</p>
        {children}
      </div>
    </div>
  )
}
