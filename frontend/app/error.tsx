'use client'
import { useEffect } from 'react'
import Link from 'next/link'
import { Zap } from 'lucide-react'

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--bg)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
        textAlign: 'center',
        padding: '24px',
      }}
    >
      <div style={{ marginBottom: '16px' }}>
        <Zap size={64} color="var(--amber)" />
      </div>
      <h1
        style={{
          fontSize: '32px',
          fontWeight: 700,
          color: 'var(--text)',
          letterSpacing: '-0.02em',
          margin: 0,
        }}
      >
        Something went wrong
      </h1>
      <p
        style={{
          fontSize: '16px',
          color: 'var(--text2)',
          marginTop: '12px',
          marginBottom: '32px',
          maxWidth: '400px',
        }}
      >
        An unexpected error occurred. Your diagnostic data is safe — try refreshing or go back to the homepage.
      </p>
      <div style={{ display: 'flex', gap: '12px' }}>
        <button
          onClick={reset}
          style={{
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.08)',
            color: 'var(--text)',
            padding: '10px 24px',
            borderRadius: 4,
            cursor: 'pointer',
            fontSize: '14px',
          }}
        >
          Try again
        </button>
        <Link
          href="/"
          style={{
            background: 'var(--accent)',
            color: 'var(--ink)',
            padding: '10px 24px',
            borderRadius: 4,
            fontWeight: 600,
            textDecoration: 'none',
            fontSize: '14px',
          }}
        >
          Back to Klar
        </Link>
      </div>
    </div>
  )
}
