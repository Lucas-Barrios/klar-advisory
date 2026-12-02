'use client'

import KlarLogo from '@/components/KlarLogo'
import { useState } from 'react'

export function PasswordScreen({ onLogin }: { onLogin: (token: string) => Promise<boolean> }) {
  const [token, setToken] = useState('')
  const [pwError, setPwError] = useState(false)
  const [busy, setBusy] = useState(false)

  async function handleLogin() {
    const trimmedToken = token.trim()
    if (!trimmedToken) {
      setPwError(true)
      return
    }
    setBusy(true)
    const ok = await onLogin(trimmedToken)
    setBusy(false)
    if (!ok) setPwError(true)
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--bg)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        style={{
          fontSize: '1.875rem',
          fontWeight: 700,
          color: 'var(--text)',
          letterSpacing: '-0.02em',
          marginBottom: '32px',
        }}
      >
        <KlarLogo size="xl" />
      </div>
      <div className="glass" style={{ borderRadius: '16px', padding: '32px', width: '100%', maxWidth: '380px' }}>
        <h1
          style={{
            fontSize: '1.25rem',
            fontWeight: 700,
            color: 'var(--text)',
            letterSpacing: '-0.02em',
            marginBottom: '4px',
          }}
        >
          Consultant Access
        </h1>
        <p style={{ fontSize: '0.875rem', color: 'var(--text3)', marginBottom: '24px' }}>
          This area is for Klar advisors only.
        </p>
        <input
          type="password"
          value={token}
          onChange={(e) => {
            setToken(e.target.value)
            setPwError(false)
          }}
          onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
          placeholder="Admin access token"
          style={{
            background: 'transparent',
            border: 'none',
            borderBottom: `2px solid ${pwError ? 'var(--red)' : 'var(--line)'}`,
            color: 'var(--text)',
            fontSize: '1.125rem',
            padding: '8px 0',
            width: '100%',
            outline: 'none',
          }}
          onFocus={(e) => (e.target.style.borderBottomColor = 'var(--accent)')}
          onBlur={(e) => (e.target.style.borderBottomColor = pwError ? 'var(--red)' : 'var(--line)')}
        />
        {pwError && (
          <p style={{ fontSize: '0.75rem', color: 'var(--red)', marginTop: '8px' }}>Invalid access token. Try again.</p>
        )}
        <button
          onClick={handleLogin}
          disabled={busy}
          className="cta-button"
          style={{
            background: 'var(--accent)',
            color: 'var(--ink)',
            border: 'none',
            borderRadius: '12px',
            padding: '12px',
            width: '100%',
            fontSize: '0.875rem',
            fontWeight: 600,
            cursor: busy ? 'wait' : 'pointer',
            marginTop: '16px',
            minHeight: '44px',
            opacity: busy ? 0.7 : 1,
          }}
        >
          {busy ? 'Checking...' : 'Access dashboard →'}
        </button>
      </div>
    </div>
  )
}
