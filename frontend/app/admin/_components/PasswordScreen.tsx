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
        background: '#1B2229',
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
          color: '#F4F6F8',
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
            color: '#F4F6F8',
            letterSpacing: '-0.02em',
            marginBottom: '4px',
          }}
        >
          Consultant Access
        </h1>
        <p style={{ fontSize: '0.875rem', color: '#8E9BA7', marginBottom: '24px' }}>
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
            borderBottom: `2px solid ${pwError ? '#F87171' : '#2E3842'}`,
            color: '#F4F6F8',
            fontSize: '1.125rem',
            padding: '8px 0',
            width: '100%',
            outline: 'none',
          }}
          onFocus={(e) => (e.target.style.borderBottomColor = 'var(--accent)')}
          onBlur={(e) => (e.target.style.borderBottomColor = pwError ? '#F87171' : '#2E3842')}
        />
        {pwError && (
          <p style={{ fontSize: '0.75rem', color: '#F87171', marginTop: '8px' }}>Invalid access token. Try again.</p>
        )}
        <button
          onClick={handleLogin}
          disabled={busy}
          className="cta-button"
          style={{
            background: 'var(--accent)',
            color: '#0D2440',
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
