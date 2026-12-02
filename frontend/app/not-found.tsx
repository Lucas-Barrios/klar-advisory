'use client'
import Link from 'next/link'

export default function NotFound() {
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
      <div style={{ fontSize: '64px', marginBottom: '16px' }}>🗺️</div>
      <h1
        style={{
          fontSize: '48px',
          fontWeight: 700,
          color: 'var(--text)',
          letterSpacing: '-0.03em',
          margin: 0,
        }}
      >
        404
      </h1>
      <p
        style={{
          fontSize: '18px',
          color: 'var(--text2)',
          marginTop: '12px',
          marginBottom: '32px',
        }}
      >
        This page does not exist — but Germany does.
      </p>
      <Link
        href="/"
        style={{
          background: 'var(--accent)',
          color: 'var(--ink)',
          padding: '12px 28px',
          borderRadius: 4,
          fontWeight: 600,
          textDecoration: 'none',
          fontSize: '15px',
        }}
      >
        Back to Klar →
      </Link>
    </div>
  )
}
