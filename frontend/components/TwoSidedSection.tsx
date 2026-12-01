'use client'

import Link from 'next/link'
import { CheckCircle, Building2, UserRound } from 'lucide-react'
import { useLanguage } from '@/lib/LanguageContext'

/** Landing-page section: what candidates get for free, and what employers pay for. */
export default function TwoSidedSection({ isWide }: { isWide: boolean }) {
  const { t } = useLanguage()
  const s = t.twoSided

  const card = (highlight: boolean): React.CSSProperties => ({
    flex: 1,
    background: highlight ? 'rgba(37,99,235,0.07)' : 'rgba(255,255,255,0.03)',
    border: `1px solid ${highlight ? 'rgba(37,99,235,0.3)' : 'rgba(255,255,255,0.08)'}`,
    borderRadius: 20,
    padding: '32px 28px',
    display: 'flex',
    flexDirection: 'column',
  })

  const list = (items: string[]) => (
    <ul style={{ listStyle: 'none', padding: 0, margin: '20px 0 28px', display: 'grid', gap: 12 }}>
      {items.map((item) => (
        <li key={item} style={{ display: 'flex', gap: 10, fontSize: '0.9375rem', color: '#D1D5DB', lineHeight: 1.5 }}>
          <CheckCircle size={18} color="var(--accent-light)" style={{ flexShrink: 0, marginTop: 2 }} />
          {item}
        </li>
      ))}
    </ul>
  )

  return (
    <section id="pricing" style={{ padding: '96px 24px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        <h2 style={{ fontSize: 'clamp(1.5rem, 3vw, 2rem)', fontWeight: 700, color: '#F9FAFB', textAlign: 'center', margin: '0 0 12px', letterSpacing: '-0.02em' }}>
          {s.title}
        </h2>
        <p style={{ textAlign: 'center', color: '#9CA3AF', maxWidth: 620, margin: '0 auto 48px', lineHeight: 1.6 }}>
          {s.sub}
        </p>
        <div style={{ display: 'flex', flexDirection: isWide ? 'row' : 'column', gap: 24 }}>
          <div style={card(false)}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <UserRound size={22} color="var(--accent-light)" />
              <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--accent-light)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                {s.candidateBadge}
              </span>
            </div>
            <h3 style={{ fontSize: '1.375rem', fontWeight: 700, color: '#F9FAFB', margin: '14px 0 0' }}>{s.candidateTitle}</h3>
            {list([s.candidate1, s.candidate2, s.candidate3, s.candidate4])}
            <Link href="/diagnostic" style={{ marginTop: 'auto', alignSelf: 'flex-start', background: 'var(--accent)', color: '#fff', padding: '12px 24px', borderRadius: 9999, fontWeight: 700, textDecoration: 'none', fontSize: '0.9375rem' }}>
              {s.candidateCta}
            </Link>
          </div>
          <div style={card(true)}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Building2 size={22} color="#60A5FA" />
              <span style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#60A5FA', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                {s.employerBadge}
              </span>
            </div>
            <h3 style={{ fontSize: '1.375rem', fontWeight: 700, color: '#F9FAFB', margin: '14px 0 0' }}>{s.employerTitle}</h3>
            {list([s.employer1, s.employer2, s.employer3, s.employer4])}
            <Link href="/employers" style={{ marginTop: 'auto', alignSelf: 'flex-start', background: '#2563EB', color: '#fff', padding: '12px 24px', borderRadius: 9999, fontWeight: 700, textDecoration: 'none', fontSize: '0.9375rem' }}>
              {s.employerCta}
            </Link>
          </div>
        </div>
        <p style={{ textAlign: 'center', color: '#6B7280', fontSize: '0.8125rem', marginTop: 28, lineHeight: 1.6 }}>
          {s.legalNote}
        </p>
      </div>
    </section>
  )
}
