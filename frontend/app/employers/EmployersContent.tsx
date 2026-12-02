'use client'
import Link from 'next/link'
import { useLanguage } from '@/lib/LanguageContext'
import { landingCopy, PILOT_CALL_URL } from '@/lib/landingCopy'
import PilotForm from '@/components/landing/PilotForm'
import SiteFooter from '@/components/landing/SiteFooter'

// Companies read German or English. Every other site language shows English here.
const COPY = {
  en: {
    kicker: 'For training companies',
    title: 'Fill your training places with people who want to stay.',
    lead: 'Klar finds, checks and prepares candidates from around the world for apprenticeships in hospitality, skilled trades, logistics and care. You meet only people a consultant has reviewed, and you pay only when a trainee signs, starts and stays.',
    call: 'Book a 30-minute video call',
    send: 'Send us your places',
    portal: 'Open your company portal',
    howTitle: 'How it works',
    steps: [
      {
        title: 'Tell us about your places',
        body: 'Occupation, start date, location and the German level you need. We set up your private company portal.',
      },
      {
        title: 'Receive reviewed candidates',
        body: 'People who passed the readiness check, chose your field and meet your German requirement. A consultant reads every profile before you see it.',
      },
      {
        title: 'Interview and sign',
        body: 'We arrange video interviews across time zones. You decide; we track contract, visa and arrival with you.',
      },
      {
        title: 'Day one and probation',
        body: 'We stay in touch with the trainee and with you through arrival and probation, so the place stays filled.',
      },
    ],
    termsTitle: 'Terms at a glance',
    terms: [
      ['Who pays', 'Only the company, never the candidate (§ 296a SGB III)'],
      ['When you pay', 'At three stops: contract signed, trainee started, probation passed'],
      ['Retainer', 'None'],
      [
        'Where candidates come from',
        'Any country. Most need a visa for vocational training, which we prepare with them',
      ],
      [
        'Candidate data',
        'Profiles without surname or contact details until the candidate agrees to an interview. EU-hosted.',
      ],
    ],
    termsNote:
      'Pilot pricing on request. Klar coordinates candidates and timelines; visa and recognition steps run through the competent authorities and your chamber (IHK/HWK). Klar does not provide legal advice.',
  },
  de: {
    kicker: 'Für Ausbildungsbetriebe',
    title: 'Besetzen Sie Ihre Ausbildungs\u00ADplätze mit Menschen, die bleiben wollen.',
    lead: 'Klar findet, prüft und bereitet Bewerberinnen und Bewerber aus aller Welt auf eine Ausbildung in Hotel und Gastronomie, Handwerk, Logistik und Pflege vor. Sie lernen nur Menschen kennen, die wir geprüft haben, und zahlen nur, wenn ein Azubi unterschreibt, anfängt und bleibt.',
    call: '30-minütiges Videogespräch buchen',
    send: 'Plätze schicken',
    portal: 'Zum Portal für Betriebe',
    howTitle: 'So funktioniert’s',
    steps: [
      {
        title: 'Erzählen Sie uns von Ihren Plätzen',
        body: 'Beruf, Starttermin, Standort und das Deutschniveau, das Sie brauchen. Wir richten Ihr eigenes Portal ein.',
      },
      {
        title: 'Geprüfte Bewerbungen erhalten',
        body: 'Menschen, die den Check bestanden, Ihren Bereich gewählt haben und Ihre Deutschanforderung erfüllen. Wir lesen jedes Profil, bevor Sie es sehen.',
      },
      {
        title: 'Kennenlernen und unterschreiben',
        body: 'Wir organisieren Videogespräche über Zeitzonen hinweg. Sie entscheiden; Vertrag, Visum und Ankunft verfolgen wir mit Ihnen.',
      },
      {
        title: 'Erster Tag und Probezeit',
        body: 'Wir bleiben bis über die Probezeit mit dem Azubi und mit Ihnen in Kontakt, damit der Platz besetzt bleibt.',
      },
    ],
    termsTitle: 'Konditionen auf einen Blick',
    terms: [
      ['Wer zahlt', 'Nur der Betrieb, nie die Bewerberin oder der Bewerber (§ 296a SGB III)'],
      ['Wann Sie zahlen', 'An drei Stationen: Vertrag unterschrieben, Azubi gestartet, Probezeit bestanden'],
      ['Grundgebühr', 'Keine'],
      [
        'Woher die Bewerbungen kommen',
        'Aus jedem Land. Die meisten brauchen ein Visum zur Berufsausbildung, das wir mit ihnen vorbereiten',
      ],
      [
        'Bewerberdaten',
        'Profile ohne Nachnamen und Kontaktdaten, bis die Person einem Gespräch zustimmt. Gehostet in der EU.',
      ],
    ],
    termsNote:
      'Pilotpreise auf Anfrage. Klar koordiniert Bewerbungen und Zeitpläne; Visum und Anerkennung laufen über die zuständigen Behörden und Ihre Kammer (IHK/HWK). Klar bietet keine Rechtsberatung.',
  },
}

export default function EmployersContent() {
  const { lang } = useLanguage()
  const k = lang === 'de' ? 'de' : 'en'
  const c = COPY[k]
  const pilot = landingCopy[k].pilot
  return (
    <div className="k-light" lang={k}>
      <section className="mx-auto max-w-[1296px] px-4 pb-14 pt-14 md:px-12 md:pt-22">
        <p className="k-muted m-0 mb-4 font-bold">{c.kicker}</p>
        <h1
          className="k-display m-0 max-w-[14ch] text-[56px] sm:text-[80px] lg:text-[96px]"
          style={{ lineHeight: 0.9 }}
        >
          {c.title}
        </h1>
        <p className="m-0 mt-8 max-w-[36em] text-[19px] md:text-[21px]" style={{ lineHeight: 1.5 }}>
          {c.lead}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href={PILOT_CALL_URL} target="_blank" rel="noopener noreferrer" className="k-btn k-btn-primary">
            {c.call}
          </a>
          <a href="#pilot" className="k-btn k-btn-secondary">
            {c.send}
          </a>
          <Link href="/portal" className="k-link self-center">
            {c.portal}
          </Link>
        </div>
      </section>

      <section
        aria-labelledby="how-title"
        className="mx-auto max-w-[1296px] px-4 pb-16 pt-8 md:px-12 md:pb-24 md:pt-12"
      >
        <h2 id="how-title" className="k-display m-0 mb-8 text-[44px] md:text-[60px]" style={{ lineHeight: 0.95 }}>
          {c.howTitle}
        </h2>
        <ol className="m-0 grid list-none gap-0 p-0 md:grid-cols-4 md:gap-8">
          {c.steps.map((step, i) => (
            <li key={step.title} className="py-5" style={{ borderTop: '3px solid var(--k-ink)' }}>
              <span className="k-display" style={{ fontSize: 40, lineHeight: 1 }}>
                {i + 1}
              </span>
              <h3 className="m-0 mb-2 mt-3" style={{ fontSize: 19 }}>
                {step.title}
              </h3>
              <p className="m-0">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="terms-title"
        className="px-4 py-16 md:px-12 md:py-24"
        style={{
          background: 'var(--k-ground-raised)',
          borderTop: '1px solid var(--k-hairline)',
          borderBottom: '1px solid var(--k-hairline)',
        }}
      >
        <div className="mx-auto max-w-[1200px]">
          <h2 id="terms-title" className="k-display m-0 mb-8 text-[44px] md:text-[60px]" style={{ lineHeight: 0.95 }}>
            {c.termsTitle}
          </h2>
          <table className="w-full max-w-[900px]" style={{ borderCollapse: 'collapse' }}>
            <tbody>
              {c.terms.map(([label, value]) => (
                <tr key={label} style={{ borderTop: '1px solid var(--k-hairline)' }}>
                  <th scope="row" className="k-muted w-[38%] py-3.5 pr-4 text-left align-top font-bold">
                    {label}
                  </th>
                  <td className="py-3.5">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="k-muted m-0 mt-5 max-w-[52em]" style={{ fontSize: 16 }}>
            {c.termsNote}
          </p>
        </div>
      </section>

      <section id="pilot" aria-labelledby="pilot-title" className="k-dark scroll-mt-20 px-4 py-16 md:px-12 md:py-24">
        <div className="mx-auto grid max-w-[1200px] gap-14 lg:grid-cols-[5fr_6fr]">
          <div>
            <h2 id="pilot-title" className="k-display m-0 mb-4 text-[44px] md:text-[68px]" style={{ lineHeight: 0.95 }}>
              {pilot.title}
            </h2>
            <p className="m-0 max-w-[28em]" style={{ color: 'var(--text-soft)' }}>
              {pilot.intro}
            </p>
          </div>
          <PilotForm copy={pilot} />
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}
