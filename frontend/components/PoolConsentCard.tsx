'use client'

import { useEffect, useState } from 'react'
import { useLanguage } from '@/lib/LanguageContext'
import { readProgressToken } from '@/lib/progressToken'

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'
const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? 'hello@klaradvisory.de'

/**
 * Lets an Ausbildung candidate join or leave the employer pool.
 * Withdrawal must be as easy as giving consent (GDPR Art 7(3)).
 * In demo mode the choice stays on the page and nothing is sent.
 */
export default function PoolConsentCard({
  diagnosticId,
  initialConsent,
  onChange,
  demo = false,
}: {
  diagnosticId: string
  initialConsent: boolean
  onChange?: (consent: boolean) => void
  demo?: boolean
}) {
  const { t } = useLanguage()
  const p = t.pool
  const [consent, setConsent] = useState(initialConsent)
  const [token, setToken] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setToken(readProgressToken(diagnosticId))
  }, [diagnosticId])

  const apply = (next: boolean) => {
    setConsent(next)
    onChange?.(next)
  }

  const update = async (next: boolean) => {
    if (demo) return apply(next)
    if (!token) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`${API_URL}/api/diagnostic/${encodeURIComponent(diagnosticId)}/pool-consent`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ employer_sharing_consent: next }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      apply(next)
    } catch {
      setError(p.error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="rounded-xl p-6"
      style={{
        background: consent ? '#FFF6D6' : 'var(--k-ground-raised)',
        border: `2px solid ${consent ? 'var(--k-ink)' : 'var(--k-hairline)'}`,
      }}
    >
      <h3 className="m-0 mb-2 text-[22px] font-bold" style={{ lineHeight: 1.25 }}>
        {consent ? p.inTitle : p.outTitle}
      </h3>
      <p className="m-0 mb-5 max-w-[40em]">{consent ? p.inBody : p.outBody}</p>
      {token || demo ? (
        <button
          type="button"
          className={consent ? 'k-btn k-btn-secondary' : 'k-btn k-btn-primary'}
          onClick={() => update(!consent)}
          disabled={busy}
          aria-busy={busy}
        >
          {consent ? p.leave : p.join}
        </button>
      ) : (
        <p className="k-muted m-0 text-[16px]">
          {p.noToken} <a className="k-link" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </p>
      )}
      {error && <p className="m-0 mt-3 text-[16px]" role="alert" style={{ color: '#B4471A' }}>{error}</p>}
    </div>
  )
}
