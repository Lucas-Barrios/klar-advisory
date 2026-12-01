import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Klar for training companies — pre-qualified Ausbildung candidates from Latin America',
  description:
    'Klar introduces pre-qualified, consultant-reviewed Latin American candidates to German training companies. You pay only at contract signing, start and after probation.',
}

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? 'hello@klaradvisory.de'

const steps = [
  {
    title: 'Tell us about your Ausbildung places',
    body: 'Occupation, start date, location and the German level you need. We set up your private employer portal.',
  },
  {
    title: 'Receive a reviewed shortlist',
    body: 'Candidates who passed our readiness check, chose your field and meet your German requirement. A consultant reviews every profile before you see it.',
  },
  {
    title: 'Interview and sign',
    body: 'We arrange video interviews across time zones. You decide; we track contract, visa and arrival in one place.',
  },
  {
    title: 'Day one and probation',
    body: 'We stay with the trainee through arrival and probation, so the place stays filled.',
  },
]

const facts = [
  { label: 'Who pays', value: 'Only the employer — never the candidate (§ 296a SGB III)' },
  { label: 'When you pay', value: 'In three stages: contract signed, trainee started, probation passed' },
  { label: 'Retainer', value: 'None' },
  { label: 'Candidate data', value: 'Pseudonymised profiles, EU-hosted, shared only with the candidate’s consent' },
]

export default function EmployersPage() {
  return (
    <div style={{ background: '#0A0E1A', minHeight: '100vh' }}>
      <div style={{ maxWidth: 960, margin: '0 auto', padding: '72px 20px 96px' }}>
        <p style={{ color: '#60A5FA', fontWeight: 700, fontSize: '0.8125rem', letterSpacing: '0.06em', textTransform: 'uppercase', margin: 0 }}>
          For training companies · Für Ausbildungsbetriebe
        </p>
        <h1 style={{ fontSize: 'clamp(2rem, 5vw, 3rem)', fontWeight: 700, color: '#F9FAFB', letterSpacing: '-0.03em', lineHeight: 1.1, margin: '16px 0 20px' }}>
          Fill your Ausbildung places with motivated trainees from Latin America.
        </h1>
        <p style={{ color: '#9CA3AF', fontSize: '1.125rem', lineHeight: 1.6, maxWidth: 680, margin: '0 0 32px' }}>
          Klar finds, checks and prepares candidates from Colombia and Mexico for hospitality, skilled trades and
          logistics apprenticeships. You only pay when a trainee signs, starts and stays.
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <a
            href={`mailto:${CONTACT_EMAIL}?subject=Ausbildung%20places%20%E2%80%93%20Klar%20pilot`}
            style={{ background: '#2563EB', color: '#fff', padding: '14px 26px', borderRadius: 9999, fontWeight: 700, textDecoration: 'none' }}
          >
            Join the pilot →
          </a>
          <Link
            href="/portal"
            style={{ border: '1px solid rgba(255,255,255,0.15)', color: '#D1D5DB', padding: '14px 26px', borderRadius: 9999, fontWeight: 600, textDecoration: 'none' }}
          >
            Open your employer portal
          </Link>
        </div>

        <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#F9FAFB', margin: '80px 0 24px' }}>How it works</h2>
        <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
          {steps.map((step, i) => (
            <li key={step.title} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: 20 }}>
              <span style={{ color: '#60A5FA', fontWeight: 700, fontSize: '0.875rem' }}>0{i + 1}</span>
              <h3 style={{ color: '#F9FAFB', fontSize: '1rem', fontWeight: 700, margin: '8px 0' }}>{step.title}</h3>
              <p style={{ color: '#9CA3AF', fontSize: '0.875rem', lineHeight: 1.6, margin: 0 }}>{step.body}</p>
            </li>
          ))}
        </ol>

        <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#F9FAFB', margin: '72px 0 24px' }}>Terms at a glance</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            {facts.map((f) => (
              <tr key={f.label} style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                <th style={{ textAlign: 'left', color: '#9CA3AF', fontWeight: 600, fontSize: '0.875rem', padding: '14px 16px 14px 0', width: 180, verticalAlign: 'top' }}>{f.label}</th>
                <td style={{ color: '#E5E7EB', fontSize: '0.9375rem', padding: '14px 0', lineHeight: 1.5 }}>{f.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ color: '#6B7280', fontSize: '0.8125rem', marginTop: 16 }}>
          Pilot pricing on request. Klar coordinates candidates and timelines; visa and recognition steps run through
          the competent authorities and your chamber (IHK/HWK). Klar does not provide legal advice.
        </p>
      </div>
    </div>
  )
}
