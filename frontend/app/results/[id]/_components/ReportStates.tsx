'use client'

// The screens shown instead of a report: unknown link, still in review, or rejected.
import { Rocket } from 'lucide-react'
import PoolConsentCard from '@/components/PoolConsentCard'
import CopyLinkButton from '../CopyLinkButton'
import type { ResultsCopy } from '../_lib/report'

export function ReportNotFound({ id, r }: { id: string; r: ResultsCopy }) {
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
        <Rocket size={48} color="var(--text3)" />
      </div>
      <h2 style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text)', margin: 0 }}>{r.notFoundTitle}</h2>
      <p
        style={{
          color: 'var(--text2)',
          marginTop: '12px',
          marginBottom: '8px',
          maxWidth: '360px',
          lineHeight: 1.6,
        }}
      >
        {r.notFoundBody}
      </p>
      <p style={{ color: 'var(--text3)', fontSize: '12px', marginBottom: '32px', fontFamily: 'monospace' }}>ID: {id}</p>
      <a
        href="/diagnostic"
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
        {r.startNew}
      </a>
    </div>
  )
}

export function ReportPending({
  id,
  r,
  showPoolConsent,
  initialConsent,
}: {
  id: string
  r: ResultsCopy
  showPoolConsent: boolean
  initialConsent: boolean
}) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg)' }}>
      <div className="text-center" style={{ maxWidth: '420px' }}>
        <div
          className="mx-auto mb-6 flex items-center justify-center"
          style={{
            width: '80px',
            height: '80px',
            borderRadius: '9999px',
            background: 'var(--accent-dim)',
            border: '1px solid rgba(255,194,14,0.3)',
          }}
        >
          <span style={{ color: 'var(--accent)', fontSize: '1.875rem' }}>✓</span>
        </div>

        <h1
          className="font-bold"
          style={{
            fontSize: '1.875rem',
            color: 'var(--text)',
            letterSpacing: '-0.02em',
            marginTop: '24px',
          }}
        >
          {r.pendingTitle}
        </h1>

        <p className="mt-4 leading-relaxed" style={{ color: 'var(--text2)', fontSize: '0.9375rem', maxWidth: '420px' }}>
          {r.pendingBody}
        </p>

        <div
          className="inline-block glass rounded-full mt-8"
          style={{ padding: '8px 16px', fontSize: '0.75rem', color: 'var(--text3)' }}
        >
          ID: {id}
        </div>

        <div className="flex justify-center">
          <CopyLinkButton />
        </div>

        {showPoolConsent && (
          <div className="text-left">
            <PoolConsentCard diagnosticId={id} initialConsent={initialConsent} />
          </div>
        )}

        <div className="flex items-center justify-center gap-2 mt-6">
          <span className="dot-pulse" />
          <span className="dot-pulse" />
          <span className="dot-pulse" />
        </div>
      </div>
    </div>
  )
}

export function ReportRejected({ id, r }: { id: string; r: ResultsCopy }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--bg)' }}>
      <div className="text-center" style={{ maxWidth: '420px' }}>
        <div
          className="mx-auto mb-6 flex items-center justify-center"
          style={{
            width: '80px',
            height: '80px',
            borderRadius: '9999px',
            background: 'rgba(245,158,87,0.1)',
            border: '1px solid rgba(245,158,87,0.3)',
          }}
        >
          <span style={{ color: 'var(--amber)', fontSize: '1.875rem' }}>!</span>
        </div>

        <h1
          className="font-bold"
          style={{
            fontSize: '1.875rem',
            color: 'var(--text)',
            letterSpacing: '-0.02em',
            marginTop: '24px',
          }}
        >
          {r.rejectedTitle}
        </h1>

        <p className="mt-4 leading-relaxed" style={{ color: 'var(--text2)', fontSize: '0.9375rem', maxWidth: '420px' }}>
          {r.rejectedBody}
        </p>

        <div
          className="inline-block glass rounded-full mt-8"
          style={{ padding: '8px 16px', fontSize: '0.75rem', color: 'var(--text3)' }}
        >
          ID: {id}
        </div>
      </div>
    </div>
  )
}
