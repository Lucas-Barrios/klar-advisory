'use client'
import Link from 'next/link'

export default function NotFound() {
  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#1B2229',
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
          color: '#F4F6F8',
          letterSpacing: '-0.03em',
          margin: 0,
        }}
      >
        404
      </h1>
      <p
        style={{
          fontSize: '18px',
          color: '#A9B6C1',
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
          color: '#0D2440',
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
