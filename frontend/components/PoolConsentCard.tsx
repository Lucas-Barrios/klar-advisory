'use client'

import { useState } from 'react'
import { Building2 } from 'lucide-react'
import { useLanguage } from '@/lib/LanguageContext'
import { useProgressToken } from '@/lib/progressToken'
import { API_URL } from '@/lib/api'

import { CONTACT_EMAIL } from '@/lib/site'

// Raise this whenever `pool.outBody` changes what it says companies see, and
// keep FULL_CARD_CONSENT_VERSION in backend/services/introductions.py in step.
const CONSENT_TEXT_VERSION = 2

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
  const token = useProgressToken(diagnosticId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const update = async (next: boolean) => {
    if (!token) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`${API_URL}/api/diagnostic/${diagnosticId}/pool-consent`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ employer_sharing_consent: next, consent_version: CONSENT_TEXT_VERSION }),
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
        <Building2
          size={22}
          color={consent ? 'var(--accent-light)' : 'var(--text2)'}
          style={{ flexShrink: 0, marginTop: 2 }}
        />
        <div style={{ flex: 1 }}>
          <h3 style={{ margin: '0 0 6px', fontSize: '1rem', fontWeight: 700, color: 'var(--text)' }}>
            {consent ? p.inTitle : p.outTitle}
          </h3>
          <p style={{ margin: '0 0 14px', fontSize: '0.875rem', color: 'var(--text2)', lineHeight: 1.6 }}>
            {consent ? p.inBody : p.outBody}
          </p>
          {token ? (
            <button
              onClick={() => update(!consent)}
              disabled={busy}
              style={{
                background: consent ? 'transparent' : 'var(--accent)',
                color: consent ? 'var(--text2)' : 'var(--ink)',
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
            <p style={{ margin: 0, fontSize: '0.8125rem', color: 'var(--text3)' }}>
              {p.noToken}{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: 'var(--accent-light)' }}>
                {CONTACT_EMAIL}
              </a>
            </p>
          )}
          {error && <p style={{ margin: '10px 0 0', fontSize: '0.8125rem', color: 'var(--red)' }}>{error}</p>}
        </div>
      </div>
    </div>
  )
}
