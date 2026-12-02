'use client'

// Shown when the candidate wants university or a work visa: Klar is Ausbildung only,
// so point them to Make it in Germany and offer the waitlist.
import { useState } from 'react'
import type { useLanguage } from '@/lib/LanguageContext'
import { joinWaitlist } from '@/lib/intake'
import { makeItInGermanyUrl } from '@/lib/tradeLabels'
import type { Lang } from '@/lib/translations'
import { Heading } from './CheckLayout'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function ExitScreen({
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
