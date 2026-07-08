'use client'
import Link from 'next/link'
import { useState } from 'react'
import { BarChart2, Briefcase, ShieldCheck, Lock, CheckCircle, ChevronDown } from 'lucide-react'
import { useLanguage } from '@/lib/LanguageContext'
import KlarLogo from '@/components/KlarLogo'
import { useIsWide } from '@/lib/useIsWide'
import DiagnosticPreviewCard from '@/components/DiagnosticPreviewCard'
import { EARLY_ACCESS_MODE } from '@/lib/earlyAccess'

const KLAR_BLUE = '#2563EB'
const BLUE_DIM = 'rgba(37,99,235,0.12)'

export default function HomePage() {
  const { t } = useLanguage()
  const l = t.landing
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  const isWide = useIsWide()

  const [eaName, setEaName] = useState('')
  const [eaEmail, setEaEmail] = useState('')
  const [eaPathway, setEaPathway] = useState('')
  const [eaBlocker, setEaBlocker] = useState('')
  const [eaSubmitting, setEaSubmitting] = useState(false)
  const [eaSuccess, setEaSuccess] = useState(false)
  const [eaError, setEaError] = useState('')

  async function handleEarlyAccessSubmit(e: React.FormEvent) {
    e.preventDefault()
    setEaSubmitting(true)
    setEaError('')
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? ''
      const res = await fetch(`${apiUrl}/api/early-access`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: eaName, email: eaEmail, pathway: eaPathway, blocker: eaBlocker || undefined }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data?.detail ?? 'Something went wrong')
      }
      setEaSuccess(true)
    } catch (err: unknown) {
      setEaError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setEaSubmitting(false)
    }
  }

  const stats = [
    { num: l.stat1Num, label: l.stat1Label },
    { num: l.stat2Num, label: l.stat2Label },
    { num: l.stat3Num, label: l.stat3Label },
  ]

  const steps = [
    { num: '01', title: l.step1Title, desc: l.step1Desc },
    { num: '02', title: l.step2Title, desc: l.step2Desc },
    { num: '03', title: l.step3Title, desc: l.step3Desc },
  ]

  const trust = [
    { icon: <ShieldCheck size={20} color='#6B7280' />, title: l.trust1Title, desc: l.trust1Desc },
    { icon: <Lock size={20} color='#6B7280' />, title: l.trust2Title, desc: l.trust2Desc },
    { icon: <CheckCircle size={20} color='#6B7280' />, title: l.trust3Title, desc: l.trust3Desc },
  ]

  const faqs = [
    // faq1 covers the €39 Germany Application Kit — hidden while early access is on
    ...(EARLY_ACCESS_MODE ? [] : [{ q: l.faq1Q, a: l.faq1A }]),
    { q: l.faq2Q, a: l.faq2A },
    { q: l.faq3Q, a: l.faq3A },
    { q: l.faq4Q, a: l.faq4A },
    { q: l.faq5Q, a: l.faq5A },
  ]

  /* Shared hero text content — rendered in both mobile and desktop layouts */
  const heroText = (desktop: boolean) => (
    <>
      {/* Wordmark */}
      <div style={{ marginBottom: '24px' }}>
        <KlarLogo size="lg" />
      </div>

      {/* Pill badge */}
      <div
        className="inline-flex items-center rounded-full text-sm px-4 mb-3"
        style={{
          background: 'var(--accent-dim)',
          border: '1px solid rgba(13,148,136,0.3)',
          color: 'var(--accent-light)',
          paddingTop: '6px',
          paddingBottom: '6px',
        }}
      >
        ✦ {l.badge}
      </div>

      {/* Slogan */}
      <p
        style={{
          fontSize: '11px',
          letterSpacing: '0.15em',
          textTransform: 'uppercase',
          color: '#6B7280',
          marginTop: 0,
          marginBottom: '12px',
        }}
      >
        {l.slogan}
      </p>

      {/* Headline */}
      <h1
        className="font-bold"
        style={{
          fontSize: desktop ? 'clamp(2.5rem, 5vw, 4.5rem)' : 'clamp(3rem, 8vw, 6rem)',
          letterSpacing: '-0.04em',
          lineHeight: 0.95,
          color: '#F9FAFB',
          maxWidth: desktop ? '560px' : '700px',
        }}
      >
        {l.headline1}
        <br />
        {l.headline2}
        <br />
        <span style={{ color: '#F9FAFB', letterSpacing: '-0.06em' }}>{l.headline3}</span>
      </h1>

      {/* Subheadline */}
      <p
        className="mt-6"
        style={{
          color: '#9CA3AF',
          fontSize: '1.125rem',
          maxWidth: '480px',
          lineHeight: 1.6,
        }}
      >
        {l.subheadline}
      </p>

      {/* CTA */}
      <Link
        href="/diagnostic"
        className="cta-button inline-block mt-10 font-semibold"
        style={{
          background: 'var(--accent)',
          color: 'white',
          padding: '16px 32px',
          borderRadius: '9999px',
          fontSize: '1.125rem',
          letterSpacing: '-0.01em',
        }}
      >
        {l.cta}
      </Link>

      <Link
        href="/results/demo"
        className="block text-sm hover:text-white underline"
        style={{ color: '#9CA3AF', marginTop: '12px' }}
      >
        {l.demoLink}
      </Link>

      <p className="mt-4 text-sm" style={{ color: '#6B7280' }}>
        {l.ctaSub}
      </p>
    </>
  )

  return (
    <div className="flex flex-col min-h-screen" style={{ background: '#0A0E1A' }}>

      {/* ── HERO ───────────────────────────────────────────────── */}
      <section
        className="relative flex flex-col items-center justify-center overflow-hidden"
        style={{ minHeight: '100vh', padding: isWide ? '0 48px' : '0 24px' }}
      >
        {/* Gradient mesh blobs */}
        <div
          aria-hidden
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            pointerEvents: 'none',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              position: 'absolute',
              width: '600px',
              height: '600px',
              borderRadius: '9999px',
              background: 'radial-gradient(circle, rgba(37,99,235,0.12) 0%, transparent 70%)',
              top: '-100px',
              left: '-100px',
              animation: 'driftBlob1 12s ease-in-out infinite alternate',
            }}
          />
          <div
            style={{
              position: 'absolute',
              width: '500px',
              height: '500px',
              borderRadius: '9999px',
              background: 'radial-gradient(circle, rgba(13,148,136,0.08) 0%, transparent 70%)',
              bottom: '-100px',
              right: '-50px',
              animation: 'driftBlob2 15s ease-in-out infinite alternate',
            }}
          />
        </div>

        {isWide ? (
          /* Desktop: two-column grid */
          <div
            style={{
              position: 'relative',
              zIndex: 1,
              display: 'grid',
              gridTemplateColumns: '55% 45%',
              maxWidth: '1200px',
              width: '100%',
              alignItems: 'center',
              gap: '48px',
            }}
          >
            {/* Left column: text */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
              {heroText(true)}
            </div>
            {/* Right column: floating card */}
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              <DiagnosticPreviewCard />
            </div>
          </div>
        ) : (
          /* Mobile: single column, centered */
          <div
            style={{ position: 'relative', zIndex: 1, textAlign: 'center' }}
            className="flex flex-col items-center"
          >
            {heroText(false)}
          </div>
        )}
      </section>

      {/* ── STATS BAR ──────────────────────────────────────────── */}
      <div style={{ borderTop: '1px solid #1F2937', borderBottom: '1px solid #1F2937' }}>
        <div
          className="max-w-3xl mx-auto px-6 flex items-center justify-center gap-16 flex-wrap"
          style={{ paddingTop: '32px', paddingBottom: '32px' }}
        >
          {stats.map(({ num, label }) => (
            <div key={label} className="text-center">
              <div className="font-bold" style={{ fontSize: '1.875rem', color: '#F9FAFB' }}>
                {num}
              </div>
              <div className="text-sm mt-1" style={{ color: '#9CA3AF' }}>
                {label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── SECTION 2: HOW IT WORKS ────────────────────────────── */}
      <section
        id="how-it-works"
        style={{ padding: '96px 24px', maxWidth: '960px', margin: '0 auto', width: '100%' }}
      >
        <h2
          style={{
            fontSize: 'clamp(1.5rem, 3vw, 2rem)',
            fontWeight: 700,
            color: '#F9FAFB',
            marginBottom: '64px',
            letterSpacing: '-0.03em',
          }}
        >
          {l.howItWorksTitle}
        </h2>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '0',
            position: 'relative',
          }}
        >
          {/* Connecting line — desktop only via inline style trick */}
          <div
            aria-hidden
            style={{
              position: 'absolute',
              top: '28px',
              left: '60px',
              right: '60px',
              height: '1px',
              background: 'rgba(37,99,235,0.25)',
              pointerEvents: 'none',
            }}
          />

          {steps.map(({ num, title, desc }) => (
            <div
              key={num}
              style={{
                padding: '0 32px 0 0',
                position: 'relative',
              }}
            >
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background: BLUE_DIM,
                  border: `1px solid rgba(37,99,235,0.3)`,
                  marginBottom: '20px',
                  position: 'relative',
                  zIndex: 1,
                }}
              >
                <span
                  style={{
                    fontSize: '1rem',
                    fontWeight: 700,
                    color: KLAR_BLUE,
                    letterSpacing: '-0.02em',
                  }}
                >
                  {num}
                </span>
              </div>
              <h3
                style={{
                  fontSize: '1.125rem',
                  fontWeight: 600,
                  color: '#F9FAFB',
                  marginBottom: '8px',
                  letterSpacing: '-0.02em',
                }}
              >
                {title}
              </h3>
              <p style={{ fontSize: '0.9375rem', color: '#9CA3AF', lineHeight: 1.6 }}>
                {desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── SECTION 3: WHAT YOU GET / EARLY ACCESS ─────────────── */}
      <section
        id="pricing"
        style={{
          padding: '96px 24px',
          borderTop: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <div style={{ maxWidth: '960px', margin: '0 auto' }}>

          {EARLY_ACCESS_MODE ? (
            /* ── Early-access sign-up form ── */
            <>
              <h2
                style={{
                  fontSize: 'clamp(1.5rem, 3vw, 2rem)',
                  fontWeight: 700,
                  color: '#F9FAFB',
                  marginBottom: '12px',
                  letterSpacing: '-0.03em',
                }}
              >
                Get early access
              </h2>
              <p style={{ color: '#9CA3AF', fontSize: '1rem', marginBottom: '40px', lineHeight: 1.6 }}>
                We're opening spots by invitation. Join the list and we'll email you when yours is ready.
              </p>

              {eaSuccess ? (
                <div
                  style={{
                    maxWidth: '480px',
                    padding: '32px',
                    borderRadius: '16px',
                    background: 'rgba(13,148,136,0.08)',
                    border: '1px solid rgba(13,148,136,0.3)',
                    color: '#6EE7B7',
                    fontSize: '1rem',
                    lineHeight: 1.6,
                  }}
                >
                  You're on the list — we'll email you when your spot opens.
                </div>
              ) : (
                <form
                  onSubmit={handleEarlyAccessSubmit}
                  style={{ maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '16px' }}
                >
                  <input
                    required
                    type="text"
                    placeholder="Your name"
                    value={eaName}
                    onChange={(e) => setEaName(e.target.value)}
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '10px',
                      padding: '14px 16px',
                      color: '#F9FAFB',
                      fontSize: '0.9375rem',
                      outline: 'none',
                      fontFamily: 'inherit',
                    }}
                  />
                  <input
                    required
                    type="email"
                    placeholder="Email address"
                    value={eaEmail}
                    onChange={(e) => setEaEmail(e.target.value)}
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '10px',
                      padding: '14px 16px',
                      color: '#F9FAFB',
                      fontSize: '0.9375rem',
                      outline: 'none',
                      fontFamily: 'inherit',
                    }}
                  />
                  <select
                    required
                    value={eaPathway}
                    onChange={(e) => setEaPathway(e.target.value)}
                    style={{
                      background: '#0A0E1A',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '10px',
                      padding: '14px 16px',
                      color: eaPathway ? '#F9FAFB' : '#6B7280',
                      fontSize: '0.9375rem',
                      outline: 'none',
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                    }}
                  >
                    <option value="" disabled>Your pathway</option>
                    <option value="student">Student</option>
                    <option value="professional">Professional</option>
                    <option value="employer">Employer</option>
                  </select>
                  <textarea
                    placeholder="What's blocking you from Germany right now? (optional)"
                    value={eaBlocker}
                    onChange={(e) => setEaBlocker(e.target.value)}
                    rows={3}
                    style={{
                      background: 'rgba(255,255,255,0.05)',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '10px',
                      padding: '14px 16px',
                      color: '#F9FAFB',
                      fontSize: '0.9375rem',
                      outline: 'none',
                      fontFamily: 'inherit',
                      resize: 'vertical',
                    }}
                  />
                  {eaError && (
                    <p style={{ color: '#F87171', fontSize: '0.875rem', margin: 0 }}>{eaError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={eaSubmitting}
                    style={{
                      background: KLAR_BLUE,
                      color: 'white',
                      border: 'none',
                      borderRadius: '9999px',
                      padding: '16px 32px',
                      fontSize: '1rem',
                      fontWeight: 600,
                      cursor: eaSubmitting ? 'not-allowed' : 'pointer',
                      opacity: eaSubmitting ? 0.7 : 1,
                      fontFamily: 'inherit',
                      letterSpacing: '-0.01em',
                    }}
                  >
                    {eaSubmitting ? 'Submitting…' : 'Request early access'}
                  </button>
                </form>
              )}
            </>
          ) : (
            /* ── Default pricing cards (unchanged) ── */
            <>
              <h2
                style={{
                  fontSize: 'clamp(1.5rem, 3vw, 2rem)',
                  fontWeight: 700,
                  color: '#F9FAFB',
                  marginBottom: '48px',
                  letterSpacing: '-0.03em',
                }}
              >
                {l.whatYouGetTitle}
              </h2>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: '20px',
                  alignItems: 'stretch',
                }}
              >
                {/* Card 1 — Free diagnostic */}
                <div
                  className="glass"
                  style={{
                    borderRadius: '16px',
                    padding: '28px',
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      top: '20px',
                      right: '20px',
                      background: BLUE_DIM,
                      color: '#93C5FD',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      border: '1px solid rgba(37,99,235,0.25)',
                      letterSpacing: '0.02em',
                    }}
                  >
                    {l.card1Badge}
                  </span>
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '10px',
                      background: BLUE_DIM,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <BarChart2 size={24} color={KLAR_BLUE} />
                  </div>
                  <h3
                    style={{
                      fontSize: '1.0625rem',
                      fontWeight: 600,
                      color: '#F9FAFB',
                      letterSpacing: '-0.02em',
                      marginTop: '4px',
                      paddingRight: '40px',
                    }}
                  >
                    {l.card1Title}
                  </h3>
                  <p style={{ fontSize: '0.875rem', color: '#9CA3AF', lineHeight: 1.65 }}>
                    {l.card1Desc}
                  </p>
                </div>

                {/* Card 2 — Germany Application Kit (bundle, highlighted) */}
                <div
                  style={{
                    borderRadius: '16px',
                    padding: '28px',
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    background: 'rgba(37,99,235,0.06)',
                    border: '1px solid rgba(37,99,235,0.4)',
                    boxShadow: '0 0 24px rgba(37,99,235,0.12)',
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      top: '20px',
                      right: '20px',
                      background: KLAR_BLUE,
                      color: 'white',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      letterSpacing: '0.02em',
                    }}
                  >
                    {l.bundleBadge}
                  </span>
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: '10px',
                      background: KLAR_BLUE,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Briefcase size={24} color="white" />
                  </div>
                  <h3
                    style={{
                      fontSize: '1.0625rem',
                      fontWeight: 700,
                      color: '#F9FAFB',
                      letterSpacing: '-0.02em',
                      marginTop: '4px',
                      paddingRight: '48px',
                    }}
                  >
                    {l.bundleTitle}
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
                    {[l.bundleItem1, l.bundleItem2].map((item) => (
                      <div key={item} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                        <span style={{ color: KLAR_BLUE, fontWeight: 700, flexShrink: 0, marginTop: '1px' }}>✓</span>
                        <span style={{ fontSize: '0.875rem', color: '#D1D5DB', lineHeight: 1.55 }}>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

        </div>
      </section>

      {/* ── SECTION 4: TRUST ───────────────────────────────────── */}
      <section
        style={{
          padding: '80px 24px',
          borderTop: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <div style={{ maxWidth: '960px', margin: '0 auto' }}>
          <h2
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              color: '#6B7280',
              marginBottom: '40px',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
            }}
          >
            {l.trustTitle}
          </h2>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '32px',
            }}
          >
            {trust.map(({ icon, title, desc }) => (
              <div key={title} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {icon}
                  <span
                    style={{
                      fontSize: '0.875rem',
                      fontWeight: 600,
                      color: '#9CA3AF',
                    }}
                  >
                    {title}
                  </span>
                </div>
                <p style={{ fontSize: '0.8125rem', color: '#6B7280', lineHeight: 1.6, paddingLeft: '28px' }}>
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SECTION 5: FAQ ─────────────────────────────────────── */}
      <section
        style={{
          padding: '80px 24px',
          borderTop: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <div style={{ maxWidth: '680px', margin: '0 auto' }}>
          <h2
            style={{
              fontSize: 'clamp(1.5rem, 3vw, 2rem)',
              fontWeight: 700,
              color: '#F9FAFB',
              marginBottom: '40px',
              letterSpacing: '-0.03em',
            }}
          >
            {l.faqTitle}
          </h2>

          <div>
            {faqs.map(({ q, a }, i) => (
              <div
                key={i}
                style={{
                  borderTop: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '20px 0',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    textAlign: 'left',
                    gap: '16px',
                    fontFamily: 'inherit',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.9375rem',
                      fontWeight: 600,
                      color: '#F9FAFB',
                      letterSpacing: '-0.01em',
                    }}
                  >
                    {q}
                  </span>
                  <ChevronDown
                    size={18}
                    color='#6B7280'
                    style={{
                      flexShrink: 0,
                      transition: 'transform 0.2s ease',
                      transform: openFaq === i ? 'rotate(180deg)' : 'rotate(0deg)',
                    }}
                  />
                </button>

                <div
                  style={{
                    overflow: 'hidden',
                    maxHeight: openFaq === i ? '300px' : '0',
                    transition: 'max-height 0.3s ease',
                  }}
                >
                  <p
                    style={{
                      fontSize: '0.9375rem',
                      color: '#9CA3AF',
                      lineHeight: 1.7,
                      paddingBottom: '20px',
                    }}
                  >
                    {a}
                  </p>
                </div>
              </div>
            ))}
            {/* Bottom border */}
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }} />
          </div>
        </div>
      </section>

      {/* ── SECTION 6: FINAL CTA ───────────────────────────────── */}
      <section
        style={{
          background: 'linear-gradient(135deg, #0f1c3f 0%, #0A0E1A 60%, #0d1a3a 100%)',
          borderTop: '1px solid rgba(37,99,235,0.2)',
          padding: '96px 24px',
          textAlign: 'center',
        }}
      >
        <div style={{ maxWidth: '560px', margin: '0 auto' }}>
          <h2
            style={{
              fontSize: 'clamp(1.75rem, 4vw, 2.5rem)',
              fontWeight: 700,
              color: '#F9FAFB',
              letterSpacing: '-0.04em',
              marginBottom: '16px',
            }}
          >
            {l.finalCtaTitle}
          </h2>
          <p
            style={{
              color: '#9CA3AF',
              fontSize: '1rem',
              marginBottom: '36px',
              lineHeight: 1.6,
            }}
          >
            {l.finalCtaSub}
          </p>
          <Link
            href="/diagnostic"
            className="inline-block font-semibold"
            style={{
              background: KLAR_BLUE,
              color: 'white',
              padding: '16px 36px',
              borderRadius: '9999px',
              fontSize: '1.0625rem',
              letterSpacing: '-0.01em',
              transition: 'transform 0.2s ease, background 0.2s ease',
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLAnchorElement).style.transform = 'scale(1.02)'
              ;(e.currentTarget as HTMLAnchorElement).style.background = '#1D4ED8'
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLAnchorElement).style.transform = 'scale(1)'
              ;(e.currentTarget as HTMLAnchorElement).style.background = KLAR_BLUE
            }}
          >
            {l.finalCtaBtn}
          </Link>
        </div>
      </section>

      {/* ── FOOTER ─────────────────────────────────────────────── */}
      <footer
        className="text-center text-sm"
        style={{
          borderTop: '1px solid #1F2937',
          paddingTop: '32px',
          paddingBottom: '32px',
          color: '#6B7280',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <span>Klar © 2026 · Powered by AI · Reviewed by humans</span>
        <div style={{ display: 'flex', gap: '20px' }}>
          <Link href="/terms" style={{ color: '#6B7280', textDecoration: 'underline' }}>
            Terms of Service
          </Link>
          <Link href="/privacy" style={{ color: '#6B7280', textDecoration: 'underline' }}>
            Privacy Policy
          </Link>
        </div>
      </footer>
    </div>
  )
}
