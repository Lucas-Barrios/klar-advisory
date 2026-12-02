'use client'

import { useState } from 'react'
import { useLanguage } from '@/lib/LanguageContext'

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Shown when this device has no token: emails a link that unlocks changes here.
 *  The server answers the same whether or not the email matches. */
export default function AccessLinkRequest({ diagnosticId }: { diagnosticId: string }) {
  const { t } = useLanguage()
  const j = t.journey
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [touched, setTouched] = useState(false)
  const valid = EMAIL_RE.test(email.trim())

  async function send() {
    setTouched(true)
    if (!valid) return
    setState('sending')
    try {
      const res = await fetch(`${API_URL}/api/diagnostic/${encodeURIComponent(diagnosticId)}/access-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      setState(res.ok ? 'sent' : 'error')
    } catch {
      setState('error')
    }
  }

  return (
    <section aria-labelledby="access-title" className="rounded-xl p-6"
      style={{ background: 'var(--k-ground-raised)', border: '1px solid var(--k-hairline)' }}>
      <h2 id="access-title" className="m-0 mb-2 text-[22px] font-bold">{j.accessTitle}</h2>
      <p className="m-0 mb-5 max-w-[40em]">{j.accessBody}</p>
      {state === 'sent' ? (
        <p className="m-0 font-bold" role="status">{j.accessSent}</p>
      ) : (
        <div className="k-field">
          <label htmlFor="access-email">{j.accessEmailLabel}</label>
          <div className="flex flex-wrap gap-3">
            <input id="access-email" type="email" autoComplete="email" value={email} style={{ flex: '1 1 240px' }}
              aria-invalid={touched && !valid} onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') send() }} />
            <button type="button" className="k-btn k-btn-primary" onClick={send} disabled={state === 'sending'}
              aria-busy={state === 'sending'}>
              {j.accessSend}
            </button>
          </div>
          {state === 'error' && <p className="k-error" role="alert">{j.accessError}</p>}
        </div>
      )}
    </section>
  )
}
