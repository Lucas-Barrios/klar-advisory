'use client'

// Full-page notice for the tracker and matches pages when there is nothing to
// show yet. A client component because the language choice lives in the browser.
import { Search } from 'lucide-react'
import { useLanguage } from '@/lib/LanguageContext'

type Kind = 'trackerNotFound' | 'trackerPending' | 'matchesPending'

export default function CandidateNotice({ kind, id }: { kind: Kind; id: string }) {
  const { t } = useLanguage()
  const copy =
    kind === 'trackerNotFound'
      ? { title: t.tracker.notFoundTitle, body: t.tracker.notFoundBody, link: t.tracker.startNew, href: '/diagnostic' }
      : kind === 'trackerPending'
        ? { title: t.tracker.pendingTitle, body: t.tracker.pendingBody, link: t.tracker.back, href: `/results/${id}` }
        : { title: t.matches.pendingTitle, body: t.matches.pendingBody, link: t.matches.back, href: `/results/${id}` }
  const primary = kind === 'trackerNotFound'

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
      <div style={{ marginBottom: '16px', fontSize: '48px' }}>
        {primary ? <Search size={48} color="var(--text3)" /> : '⏳'}
      </div>
      <h2 style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text)', margin: 0 }}>{copy.title}</h2>
      <p style={{ color: 'var(--text2)', marginTop: '12px', maxWidth: '400px', lineHeight: 1.6 }}>{copy.body}</p>
      <a
        href={copy.href}
        style={
          primary
            ? {
                marginTop: '32px',
                background: 'var(--accent)',
                color: 'var(--ink)',
                padding: '12px 28px',
                borderRadius: 4,
                fontWeight: 600,
                textDecoration: 'none',
                fontSize: '15px',
              }
            : {
                marginTop: '32px',
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: 'var(--text)',
                padding: '12px 28px',
                borderRadius: '9999px',
                fontWeight: 600,
                textDecoration: 'none',
                fontSize: '15px',
              }
        }
      >
        {primary ? `${copy.link} →` : `← ${copy.link}`}
      </a>
    </div>
  )
}
