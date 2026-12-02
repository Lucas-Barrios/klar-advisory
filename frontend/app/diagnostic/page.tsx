'use client'
import Link from 'next/link'
import { tradeLabel, makeItInGermanyUrl } from '@/lib/tradeLabels'
import type { Lang } from '@/lib/translations'

// Candidate check, intake v2: Ausbildung only, eligibility first.
// Stage 1 asks no name or email and ends with an instant, rule-based answer
// (/api/intake/precheck). Stage 2 collects what the plan and the employer card
// need, then contact details. Employer introductions are offered later, on the
// results page, as a separate choice (docs/12: not bundled with this consent).

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useLanguage } from '@/lib/LanguageContext'
import StagedProgress from '@/components/StagedProgress'
import ErrorMessage from '@/components/ErrorMessage'
import { getErrorMessage } from '@/lib/errors'
import { storeProgressToken } from '@/lib/progressToken'
import { countryList } from '@/lib/countries'
import {
  fetchPrecheck,
  fetchTrades,
  germanIndex,
  joinWaitlist,
  type GermanLevel,
  type Precheck,
  type Trade,
  type TradeCluster,
} from '@/lib/intake'

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

type Goal = 'ausbildung' | 'university' | 'work_visa' | 'unsure'
type Timeline = '6_months' | '1_year' | '2_years_plus'
type Region = 'anywhere' | 'prefer_region' | 'fixed_city'
type Money = 'savings' | 'some' | 'none'

type Answers = {
  goal?: Goal
  age?: string
  countryCode?: string
  cert?: boolean
  german?: GermanLevel
  certified?: boolean
  trade?: string // trade slug, "cluster:<cluster>" (fallback list) or "unsure"
  start?: Timeline
  course?: boolean
  licence?: boolean
  region?: Region
  passport?: boolean
  money?: Money
  education?: string
  experience?: string
  name?: string
  email?: string
}

type StepId =
  | 'goal'
  | 'about'
  | 'cert'
  | 'german'
  | 'certified'
  | 'trade'
  | 'start'
  | 'verdict'
  | 'course'
  | 'licence'
  | 'region'
  | 'passport'
  | 'money'
  | 'education'
  | 'experience'
  | 'contact'

type View = 'steps' | 'unsure' | 'exit' | 'too_young' | 'submitting'

const STAGE_1: StepId[] = ['goal', 'about', 'cert', 'german', 'certified', 'trade', 'start', 'verdict']
const FALLBACK_CLUSTERS = ['hospitality', 'skilled_trades', 'logistics'] as const
// What the AI agent reads; kept in English regardless of the UI language.
const MONEY_TEXT: Record<Money, string> = {
  savings: 'Has savings to cover several months',
  some: 'Has a little saved',
  none: 'Would rely on Ausbildung training pay only',
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function DiagnosticPage() {
  const router = useRouter()
  const { t, lang } = useLanguage()
  const c = t.intake

  const [answers, setAnswers] = useState<Answers>({})
  const [index, setIndex] = useState(0)
  const [view, setView] = useState<View>('steps')
  const [trades, setTrades] = useState<Trade[] | null>(null)
  const [precheck, setPrecheck] = useState<Precheck | null>(null)
  const [precheckUnavailable, setPrecheckUnavailable] = useState(false)
  const [checking, setChecking] = useState(false)
  const [consent, setConsent] = useState(false)
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState('')
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    fetchTrades().then(setTrades)
  }, [])

  const countries = useMemo(() => countryList(lang), [lang])
  const selectedTrade = trades?.find((tr) => tr.slug === answers.trade) ?? null

  const steps = useMemo<StepId[]>(() => {
    const stage1 = STAGE_1.filter((s) => {
      if (s === 'certified') return answers.german !== undefined && answers.german !== 'none'
      if (s === 'verdict') return !precheckUnavailable
      return true
    })
    const stage2: StepId[] = []
    if (germanIndex(answers.german) < germanIndex('B1')) stage2.push('course')
    if (selectedTrade?.needs_driving_licence) stage2.push('licence')
    stage2.push('region', 'passport', 'money', 'education', 'experience', 'contact')
    return [...stage1, ...stage2]
  }, [answers.german, precheckUnavailable, selectedTrade])

  const step = steps[Math.min(index, steps.length - 1)]
  const stage = steps.indexOf(step) <= steps.indexOf('start') || step === 'verdict' ? 0 : step === 'contact' ? 2 : 1

  // Move focus to the new question so screen readers announce it.
  useEffect(() => {
    if (view === 'steps') headingRef.current?.focus()
  }, [step, view])

  const set = <K extends keyof Answers>(key: K, value: Answers[K]) => setAnswers((prev) => ({ ...prev, [key]: value }))

  const next = useCallback(() => {
    setTouched(false)
    setError('')
    setIndex((i) => Math.min(i + 1, steps.length - 1))
  }, [steps.length])

  const back = () => {
    setTouched(false)
    setError('')
    if (index === 0) return
    setIndex((i) => i - 1)
  }

  async function runPrecheck(current: Answers) {
    setChecking(true)
    const trade = trades?.find((tr) => tr.slug === current.trade)
    const result = await fetchPrecheck({
      age: current.age ? Number(current.age) : null,
      has_school_leaving_certificate: current.cert ?? null,
      german_level: current.german ?? 'none',
      german_certified: current.german === 'none' ? null : (current.certified ?? null),
      target_occupation: trade?.slug ?? null,
    })
    setChecking(false)
    if (result?.verdict === 'too_young') {
      setAnswers({}) // nothing was sent beyond the anonymous precheck; drop it all
      setIndex(0)
      setView('too_young')
      return
    }
    setPrecheck(result)
    setPrecheckUnavailable(result === null)
    next()
  }

  // Choice steps advance on selection; a short delay lets people see the tick.
  const choose = <K extends keyof Answers>(key: K, value: Answers[K]) => {
    const updated = { ...answers, [key]: value }
    setAnswers(updated)
    if (key === 'goal') {
      if (value === 'unsure') return setView('unsure')
      if (value === 'university' || value === 'work_visa') return setView('exit')
    }
    window.setTimeout(() => {
      if (key === 'start') runPrecheck(updated)
      else next()
    }, 220)
  }

  async function submit() {
    setTouched(true)
    if (!answers.name?.trim() || !EMAIL_RE.test(answers.email ?? '') || !consent) return
    setView('submitting')
    setError('')
    const country = countries.find((co) => co.code === answers.countryCode)
    const cluster: TradeCluster | null =
      selectedTrade?.trade_cluster ??
      (answers.trade?.startsWith('cluster:') ? (answers.trade.slice(8) as TradeCluster) : null)
    const payload = {
      name: answers.name.trim(),
      email: answers.email!.trim(),
      country: country?.englishName ?? answers.countryCode ?? '',
      age: answers.age ? Number(answers.age) : null,
      pathway: 'ausbildung',
      german_level: answers.german ?? 'none',
      education_level: answers.education ?? 'high_school',
      field_of_study: '',
      work_experience_years: Number(answers.experience ?? '0'),
      timeline: answers.start ?? '1_year',
      financial_situation: answers.money ? MONEY_TEXT[answers.money] : null,
      current_location: '',
      additional_info: '',
      consent_given: true,
      consent_timestamp: new Date().toISOString(),
      employer_sharing_consent: false,
      trade_interests: cluster ? [cluster] : [],
      has_school_leaving_certificate: answers.cert ?? null,
      german_course_enrolled: answers.course ?? null,
      intake_version: 'v2',
      target_occupation: selectedTrade?.slug ?? null,
      german_certified: answers.german === 'none' ? null : (answers.certified ?? null),
      region_flexibility: answers.region ?? null,
      driving_licence: selectedTrade?.needs_driving_licence ? (answers.licence ?? null) : null,
      passport_valid: answers.passport ?? null,
      preferred_language: lang,
    }
    try {
      const res = await fetch(`${API_URL}/api/diagnostic/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`)
      const data = await res.json()
      const id = String(data.diagnostic_id)
      if (data.progress_token) storeProgressToken(id, data.progress_token)
      router.push(`/results/${encodeURIComponent(id)}`)
    } catch (err) {
      console.error('Submission error:', err)
      setError(getErrorMessage(err, 'diagnostic'))
      setView('steps')
    }
  }

  // ---------------------------------------------------------------- views
  if (view === 'submitting') {
    return (
      <Shell stage={2} labels={[c.stageCheck, c.stageDetails, c.stageSend]}>
        <div className="k-dark rounded-xl p-8" aria-live="polite">
          <StagedProgress
            stages={[
              { label: c.loading1, durationMs: 3000 },
              { label: c.loading2, durationMs: 9000 },
              { label: c.loading3, durationMs: 0 },
            ]}
          />
        </div>
      </Shell>
    )
  }

  if (view === 'too_young') {
    return (
      <Shell stage={0} labels={[c.stageCheck, c.stageDetails, c.stageSend]}>
        <Heading>{c.verdict_too_young}</Heading>
        <p className="m-0 mb-8 max-w-[36em] text-[19px]">{c.verdict_too_youngBody}</p>
        <Link className="k-btn k-btn-secondary" href="/">
          {c.homeLink}
        </Link>
      </Shell>
    )
  }

  if (view === 'exit') {
    return (
      <Shell stage={0} labels={[c.stageCheck, c.stageDetails, c.stageSend]}>
        <ExitScreen
          c={c}
          lang={lang}
          pathway={answers.goal ?? 'other'}
          countryCode={answers.countryCode}
          onBack={() => {
            set('goal', undefined)
            setView('steps')
          }}
        />
      </Shell>
    )
  }

  if (view === 'unsure') {
    return (
      <Shell stage={0} labels={[c.stageCheck, c.stageDetails, c.stageSend]}>
        <Heading>{c.unsureTitle}</Heading>
        <ul className="m-0 mb-8 grid max-w-[36em] gap-2 pl-5 text-[19px]">
          <li>{c.unsure1}</li>
          <li>{c.unsure2}</li>
          <li>{c.unsure3}</li>
          <li>{c.unsure4}</li>
        </ul>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="k-btn k-btn-primary"
            onClick={() => {
              set('goal', 'ausbildung')
              setView('steps')
              next()
            }}
          >
            {c.unsureYes}
          </button>
          <button
            type="button"
            className="k-btn k-btn-secondary"
            onClick={() => {
              set('goal', 'unsure')
              setView('exit')
            }}
          >
            {c.unsureNo}
          </button>
        </div>
      </Shell>
    )
  }

  // ---------------------------------------------------------------- steps
  const position = steps.indexOf(step) + 1
  const level = (l: GermanLevel) => c[`level_${l}` as const]
  const yesNo = (
    key: 'cert' | 'certified' | 'course' | 'licence' | 'passport',
    yesLabel = c.yes,
    noLabel = c.notYet,
  ) => (
    <Options
      labelledBy="q-title"
      value={answers[key] === undefined ? undefined : String(answers[key])}
      onSelect={(v) => choose(key, v === 'true')}
      options={[
        { value: 'true', label: yesLabel },
        { value: 'false', label: noLabel },
      ]}
    />
  )

  let title: string = ''
  let hint: string | null = null
  let body: ReactNode = null
  let canContinue = true
  let onContinue: (() => void) | null = null

  switch (step) {
    case 'goal':
      title = c.goalQ
      hint = c.goalHint
      body = (
        <Options
          labelledBy="q-title"
          value={answers.goal}
          onSelect={(v) => choose('goal', v as Goal)}
          options={[
            { value: 'ausbildung', label: c.goalYes, description: c.goalYesDesc },
            { value: 'university', label: c.goalUni },
            { value: 'work_visa', label: c.goalWork },
            { value: 'unsure', label: c.goalUnsure, description: c.goalUnsureDesc },
          ]}
        />
      )
      canContinue = answers.goal === 'ausbildung'
      break
    case 'about': {
      title = c.aboutQ
      const ageNum = Number(answers.age)
      const ageOk = Boolean(answers.age) && Number.isInteger(ageNum) && ageNum >= 10 && ageNum <= 80
      const countryOk = Boolean(answers.countryCode)
      canContinue = ageOk && countryOk
      onContinue = () => {
        setTouched(true)
        if (ageOk && countryOk) next()
      }
      body = (
        <div className="grid max-w-[480px] gap-6">
          <div className="k-field">
            <label htmlFor="age">{c.ageLabel}</label>
            <input
              id="age"
              type="number"
              inputMode="numeric"
              min={10}
              max={80}
              value={answers.age ?? ''}
              aria-invalid={touched && !ageOk}
              aria-describedby={touched && !ageOk ? 'age-err' : undefined}
              onChange={(e) => set('age', e.target.value)}
              style={{ maxWidth: 140 }}
            />
            {touched && !ageOk && (
              <p id="age-err" className="k-error">
                {c.ageError}
              </p>
            )}
          </div>
          <div className="k-field">
            <label htmlFor="country">{c.countryLabel}</label>
            <select
              id="country"
              value={answers.countryCode ?? ''}
              aria-invalid={touched && !countryOk}
              aria-describedby={touched && !countryOk ? 'country-err' : undefined}
              onChange={(e) => set('countryCode', e.target.value || undefined)}
            >
              <option value="">{c.countryPlaceholder}</option>
              {countries.map((co) => (
                <option key={co.code} value={co.code}>
                  {co.name}
                </option>
              ))}
            </select>
            {touched && !countryOk && (
              <p id="country-err" className="k-error">
                {c.countryError}
              </p>
            )}
          </div>
        </div>
      )
      break
    }
    case 'cert':
      title = c.certQ
      hint = c.certHint
      body = yesNo('cert', c.certYes)
      canContinue = answers.cert !== undefined
      break
    case 'german':
      title = c.germanQ
      hint = c.germanHint
      body = (
        <Options
          labelledBy="q-title"
          value={answers.german}
          onSelect={(v) => choose('german', v as GermanLevel)}
          options={(['none', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as GermanLevel[]).map((l) => ({
            value: l,
            label: l === 'none' ? level(l) : l,
            description: l === 'none' ? undefined : level(l),
          }))}
        />
      )
      canContinue = answers.german !== undefined
      break
    case 'certified':
      title = c.certifiedQ
      hint = c.certifiedHint
      body = yesNo('certified')
      canContinue = answers.certified !== undefined
      break
    case 'trade': {
      title = c.tradeQ
      hint = c.tradeHint
      const options = trades
        ? trades.map((tr) => ({
            value: tr.slug,
            label: tradeLabel(tr, lang),
            description: lang === 'de' ? undefined : tr.beruf,
            lang: 'de' as const,
            meta: c.tradeGerman.replace('{level}', tr.min_german_level),
          }))
        : FALLBACK_CLUSTERS.map((cl) => ({
            value: `cluster:${cl}`,
            label: c[`cluster_${cl}` as const],
            description: c[`cluster_${cl}Desc` as const],
          }))
      body = (
        <Options
          labelledBy="q-title"
          value={answers.trade}
          onSelect={(v) => choose('trade', v)}
          options={[...options, { value: 'unsure', label: c.tradeUnsure, description: c.tradeUnsureDesc }]}
        />
      )
      canContinue = answers.trade !== undefined
      break
    }
    case 'start':
      title = c.startQ
      hint = c.startHint
      body = (
        <Options
          labelledBy="q-title"
          value={answers.start}
          onSelect={(v) => choose('start', v as Timeline)}
          options={[
            { value: '6_months', label: c.start6 },
            { value: '1_year', label: c.start1y },
            { value: '2_years_plus', label: c.start2y },
          ]}
        />
      )
      canContinue = answers.start !== undefined
      onContinue = answers.start ? () => runPrecheck(answers) : null
      break
    case 'verdict': {
      const verdict = precheck?.verdict ?? 'on_track'
      title = c[`verdict_${verdict}` as const] as string
      hint = c[`verdict_${verdict}Body` as const] as string
      const target = precheck?.target_german_level ?? 'B1'
      body = (
        <ul className="m-0 grid max-w-[560px] list-none gap-0 p-0" aria-label={c.stageCheck}>
          {precheck?.items.map((item) => (
            <li
              key={item.code}
              className="flex items-center justify-between gap-4 py-3"
              style={{ borderTop: '1px solid var(--k-hairline)' }}
            >
              <span className="font-bold">{c[`item_${item.code}` as const].replace('{level}', target)}</span>
              <span className={`k-tag ${TAG_CLASS[item.status]}`}>{c[`status_${item.status}` as const]}</span>
            </li>
          ))}
        </ul>
      )
      onContinue = next
      break
    }
    case 'course':
      title = c.courseQ
      body = yesNo('course', c.yes, c.notYet)
      canContinue = answers.course !== undefined
      break
    case 'licence':
      title = c.licenceQ
      hint = c.licenceHint
      body = yesNo('licence', c.yes, c.notYet)
      canContinue = answers.licence !== undefined
      break
    case 'region':
      title = c.regionQ
      body = (
        <Options
          labelledBy="q-title"
          value={answers.region}
          onSelect={(v) => choose('region', v as Region)}
          options={[
            { value: 'anywhere', label: c.regionAnywhere, description: c.regionAnywhereDesc },
            { value: 'prefer_region', label: c.regionPrefer },
            { value: 'fixed_city', label: c.regionFixed, description: c.regionFixedDesc },
          ]}
        />
      )
      canContinue = answers.region !== undefined
      break
    case 'passport':
      title = c.passportQ
      hint = c.passportHint
      body = yesNo('passport', c.yes, c.passportNo)
      canContinue = answers.passport !== undefined
      break
    case 'money':
      title = c.moneyQ
      hint = c.moneyHint
      body = (
        <Options
          labelledBy="q-title"
          value={answers.money}
          onSelect={(v) => choose('money', v as Money)}
          options={[
            { value: 'savings', label: c.moneySavings },
            { value: 'some', label: c.moneySome },
            { value: 'none', label: c.moneyNone },
          ]}
        />
      )
      canContinue = answers.money !== undefined
      break
    case 'education':
      title = c.educationQ
      body = (
        <Options
          labelledBy="q-title"
          value={answers.education}
          onSelect={(v) => choose('education', v)}
          options={(['high_school', 'vocational', 'bachelor', 'master'] as const).map((e) => ({
            value: e,
            label: c[`edu_${e}` as const],
          }))}
        />
      )
      canContinue = answers.education !== undefined
      break
    case 'experience':
      title = c.experienceQ
      body = (
        <Options
          labelledBy="q-title"
          value={answers.experience}
          onSelect={(v) => choose('experience', v)}
          options={(['0', '1', '3', '5'] as const).map((e) => ({ value: e, label: c[`exp_${e}` as const] }))}
        />
      )
      canContinue = answers.experience !== undefined
      break
    case 'contact': {
      title = c.contactQ
      hint = c.contactHint
      const nameOk = Boolean(answers.name?.trim())
      const emailOk = EMAIL_RE.test(answers.email ?? '')
      onContinue = submit
      body = (
        <div className="grid max-w-[480px] gap-6">
          <div className="k-field">
            <label htmlFor="name">{c.nameLabel}</label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              value={answers.name ?? ''}
              aria-invalid={touched && !nameOk}
              aria-describedby="name-hint"
              onChange={(e) => set('name', e.target.value)}
            />
            <p id="name-hint" className="k-muted m-0 mt-1.5 text-[16px]">
              {c.nameHint}
            </p>
            {touched && !nameOk && <p className="k-error">{c.nameError}</p>}
          </div>
          <div className="k-field">
            <label htmlFor="email">{c.emailLabel}</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={answers.email ?? ''}
              aria-invalid={touched && !emailOk}
              onChange={(e) => set('email', e.target.value)}
            />
            {touched && !emailOk && <p className="k-error">{c.emailError}</p>}
          </div>
          <label className="flex items-start gap-3 text-[16px]">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 h-5 w-5 shrink-0"
              style={{ accentColor: 'var(--k-ink)' }}
            />
            <span>
              {c.consentPre}
              <a className="k-link" href="/terms" target="_blank">
                {c.consentTerms}
              </a>
              {c.consentMid}
              <a className="k-link" href="/privacy" target="_blank">
                {c.consentPrivacy}
              </a>
              {c.consentPost}
            </span>
          </label>
          {touched && !consent && (
            <p className="k-error m-0" role="alert" style={{ color: '#B4471A' }}>
              {c.consentError}
            </p>
          )}
        </div>
      )
      break
    }
  }

  return (
    <Shell stage={stage} labels={[c.stageCheck, c.stageDetails, c.stageSend]} progress={position / steps.length}>
      {step === 'goal' && <p className="k-muted m-0 mb-6 max-w-[40em] text-[16px]">{c.aiDisclosure}</p>}
      <Heading ref={headingRef} id="q-title">
        {title}
      </Heading>
      {hint && <p className="k-muted m-0 mb-6 max-w-[38em] text-[18px]">{hint}</p>}
      {!hint && <div className="mb-6" />}
      {body}
      {checking && (
        <p className="k-muted mt-4" aria-live="polite">
          {c.checking}
        </p>
      )}
      {error && (
        <div className="mt-6 max-w-[560px]">
          <ErrorMessage message={error} onDismiss={() => setError('')} />
        </div>
      )}
      <div className="mt-10 flex max-w-[560px] items-center justify-between gap-4">
        {index > 0 ? (
          <button type="button" className="k-btn k-btn-secondary" onClick={back}>
            {c.back}
          </button>
        ) : (
          <span />
        )}
        {(onContinue || canContinue) && step !== 'goal' && (
          <button
            type="button"
            className="k-btn k-btn-primary"
            disabled={checking}
            onClick={() => {
              if (onContinue) return onContinue()
              if (canContinue) next()
            }}
          >
            {step === 'contact' ? c.submit : step === 'verdict' ? c.verdictCta : c.continue}
          </button>
        )}
      </div>
    </Shell>
  )
}

const TAG_CLASS = {
  met: 'k-tag-met',
  in_progress: 'k-tag-progress',
  missing: 'k-tag-missing',
  unconfirmed: 'k-tag-unconfirmed',
} as const

// ---------------------------------------------------------------- pieces

function Shell({
  stage,
  labels,
  children,
  progress,
}: {
  stage: number
  labels: string[]
  children: ReactNode
  progress?: number
}) {
  return (
    <div className="k-light min-h-screen">
      <div className="k-dark px-4 py-4 md:px-12">
        <ol className="mx-auto m-0 flex max-w-[680px] list-none gap-6 px-0 md:px-4" aria-label="Progress">
          {labels.map((label, i) => (
            <li key={label} className="flex items-center gap-2" aria-current={i === stage ? 'step' : undefined}>
              <span
                aria-hidden="true"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full font-bold"
                style={{
                  background: i <= stage ? 'var(--k-signal)' : 'transparent',
                  color: i <= stage ? 'var(--k-ink)' : 'var(--k-flap-muted)',
                  border: i <= stage ? 'none' : '2px solid var(--k-board-line)',
                  fontSize: 15,
                }}
              >
                {i + 1}
              </span>
              <span className={i === stage ? 'font-bold' : 'k-muted hidden sm:inline'} style={{ fontSize: 16 }}>
                {label}
              </span>
            </li>
          ))}
        </ol>
      </div>
      {progress !== undefined && (
        <div aria-hidden="true" style={{ height: 4, background: 'var(--k-hairline)' }}>
          <div
            style={{
              height: 4,
              width: `${Math.round(progress * 100)}%`,
              background: 'var(--k-ink)',
              transition: 'width 300ms ease-out',
            }}
          />
        </div>
      )}
      <div className="mx-auto max-w-[680px] px-4 pb-24 pt-12 md:pt-16">{children}</div>
    </div>
  )
}

function Heading({ children, id, ref }: { children: ReactNode; id?: string; ref?: React.Ref<HTMLHeadingElement> }) {
  return (
    <h1
      ref={ref}
      id={id}
      tabIndex={-1}
      className="k-display m-0 mb-3 text-[40px] md:text-[52px]"
      style={{ lineHeight: 1, outline: 'none' }}
    >
      {children}
    </h1>
  )
}

type Option = { value: string; label: string; description?: string; lang?: 'de'; meta?: string }

function Options({
  options,
  value,
  onSelect,
  labelledBy,
}: {
  options: Option[]
  value?: string
  onSelect: (value: string) => void
  labelledBy: string
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="grid max-w-[560px] gap-3">
      {options.map((opt) => {
        const checked = value === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={checked}
            className="k-option"
            onClick={() => onSelect(opt.value)}
          >
            <span className="k-option-mark" aria-hidden="true">
              {checked ? '✓' : ''}
            </span>
            <span className="flex flex-col">
              <span className="font-bold">{opt.label}</span>
              {opt.description && (
                <span className="k-muted text-[16px]" lang={opt.lang}>
                  {opt.description}
                </span>
              )}
              {opt.meta && <span className="k-muted text-[15px]">{opt.meta}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function ExitScreen({
  c,
  lang,
  pathway,
  countryCode,
  onBack,
}: {
  c: ReturnType<typeof useLanguage>['t']['intake']
  lang: string
  pathway: string
  countryCode?: string
  onBack: () => void
}) {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const portal = makeItInGermanyUrl(lang as Lang)

  async function send() {
    if (!EMAIL_RE.test(email)) return setState('error')
    setState('sending')
    const ok = await joinWaitlist({ email: email.trim(), pathway, country: countryCode })
    setState(ok ? 'done' : 'error')
  }

  return (
    <>
      <Heading>{c.exitTitle}</Heading>
      <p className="m-0 mb-6 max-w-[36em] text-[19px]">{c.exitBody}</p>
      <a className="k-btn k-btn-primary" href={portal} target="_blank" rel="noopener noreferrer">
        {c.exitLink}
      </a>

      <section
        className="mt-12 max-w-[480px] rounded-xl p-6"
        style={{ background: 'var(--k-ground-raised)', border: '1px solid var(--k-hairline)' }}
      >
        <h2 className="m-0 mb-4 text-[20px] font-bold">{c.exitWaitTitle}</h2>
        {state === 'done' ? (
          <p className="m-0" role="status">
            {c.exitDone}
          </p>
        ) : (
          <div className="k-field">
            <label htmlFor="wait-email">{c.exitEmailLabel}</label>
            <div className="flex flex-wrap gap-3">
              <input
                id="wait-email"
                type="email"
                autoComplete="email"
                value={email}
                style={{ flex: '1 1 220px' }}
                aria-invalid={state === 'error'}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button type="button" className="k-btn k-btn-secondary" disabled={state === 'sending'} onClick={send}>
                {c.exitSubmit}
              </button>
            </div>
            {state === 'error' && (
              <p className="k-error" role="alert">
                {c.exitError}
              </p>
            )}
          </div>
        )}
      </section>

      <button
        type="button"
        className="k-link mt-10 border-0 bg-transparent p-0"
        style={{ font: 'inherit', cursor: 'pointer' }}
        onClick={onBack}
      >
        {c.exitBack}
      </button>
    </>
  )
}
