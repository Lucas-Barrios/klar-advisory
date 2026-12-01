'use client'

import { useEffect, useState } from 'react'
import { Building2 } from 'lucide-react'
import { useLanguage } from '@/lib/LanguageContext'
import { readProgressToken } from '@/lib/progressToken'

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'
const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? 'hello@klaradvisory.de'

/**
 * Lets an Ausbildung candidate join or leave the employer pool.
 * Withdrawal must be as easy as giving consent (GDPR Art 7(3)).
 */
export default function PoolConsentCard({
  diagnosticId,
  initialConsent,
}: {
  diagnosticId: string
  initialConsent: boolean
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

  const update = async (next: boolean) => {
    if (!token) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`${API_URL}/api/diagnostic/${diagnosticId}/pool-consent`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ employer_sharing_consent: next }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setConsent(next)
    } catch {
      setError(p.error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      style={{
        marginTop: 24,
        background: consent ? 'rgba(255,194,14,0.08)' : 'rgba(255,255,255,0.03)',
        border: `1px solid ${consent ? 'rgba(255,194,14,0.3)' : 'rgba(255,255,255,0.08)'}`,
        borderRadius: 16,
        padding: '20px 22px',
      }}
    >
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <Building2 size={22} color={consent ? 'var(--accent-light)' : '#A9B6C1'} style={{ flexShrink: 0, marginTop: 2 }} />
        <div style={{ flex: 1 }}>
          <h3 style={{ margin: '0 0 6px', fontSize: '1rem', fontWeight: 700, color: '#F4F6F8' }}>
            {consent ? p.inTitle : p.outTitle}
          </h3>
          <p style={{ margin: '0 0 14px', fontSize: '0.875rem', color: '#A9B6C1', lineHeight: 1.6 }}>
            {consent ? p.inBody : p.outBody}
          </p>
          {token ? (
            <button
              onClick={() => update(!consent)}
              disabled={busy}
              style={{
                background: consent ? 'transparent' : 'var(--accent)',
                color: consent ? '#A9B6C1' : '#0D2440',
                border: consent ? '1px solid rgba(255,255,255,0.15)' : 'none',
                padding: '10px 20px',
                borderRadius: 4,
                fontWeight: 600,
                fontSize: '0.875rem',
                cursor: busy ? 'wait' : 'pointer',
              }}
            >
              {consent ? p.leave : p.join}
            </button>
          ) : (
            <p style={{ margin: 0, fontSize: '0.8125rem', color: '#8E9BA7' }}>
              {p.noToken}{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: 'var(--accent-light)' }}>{CONTACT_EMAIL}</a>
            </p>
          )}
          {error && <p style={{ margin: '10px 0 0', fontSize: '0.8125rem', color: '#F87171' }}>{error}</p>}
        </div>
      </div>
    </div>
  )
}
