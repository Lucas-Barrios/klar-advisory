'use client'
import Link from 'next/link'
import { useLanguage } from '@/lib/LanguageContext'
import { landingCopy, PILOT_CALL_URL } from '@/lib/landingCopy'
import ArrivalsBoard from '@/components/landing/ArrivalsBoard'
import RouteStops from '@/components/landing/RouteStops'
import Faq from '@/components/landing/Faq'
import PilotForm from '@/components/landing/PilotForm'
import SiteFooter from '@/components/landing/SiteFooter'

const H2 = 'k-display m-0 text-[44px] md:text-[60px]'

export default function Home() {
  const { lang } = useLanguage()
  const c = landingCopy[lang]

  return (
    <div className="k-light">
      {/* Hero */}
      <section className="mx-auto max-w-[1296px] px-4 pb-12 pt-14 md:px-12 md:pb-16 md:pt-22">
        <h1
          className="k-display m-0 max-w-[13ch] text-[60px] sm:text-[84px] lg:text-[112px]"
          style={{ lineHeight: 0.95 }}
        >
          {c.hero.title}
        </h1>
        <div className="mt-10 grid items-end gap-10 lg:grid-cols-[7fr_5fr]">
          <p className="m-0 max-w-[34em] text-[19px] md:text-[21px]" style={{ lineHeight: 1.5 }}>
            {c.hero.lead}
          </p>
          <div className="flex flex-col items-start gap-4">
            <div className="flex flex-wrap gap-3">
              <Link href="/diagnostic" className="k-btn k-btn-primary">
                {c.hero.cta}
              </Link>
              <Link href="/employers" className="k-btn k-btn-secondary">
                {c.hero.company}
              </Link>
            </div>
            <Link href="/results/demo" className="k-link">
              {c.hero.demo}
            </Link>
          </div>
        </div>
      </section>

      <ArrivalsBoard copy={c.board} />

      <RouteStops copy={c.route} />

      {/* Two tickets */}
      <section
        id="companies"
        aria-labelledby="tickets-title"
        className="mx-auto max-w-[1296px] scroll-mt-20 px-4 pb-16 md:px-12 md:pb-24"
      >
        <h2 id="tickets-title" className={`${H2} mb-8`} style={{ lineHeight: 0.95 }}>
          {c.tickets.title}
        </h2>
        <div className="grid gap-6 lg:grid-cols-2">
          <article
            className="k-ticket"
            style={{ background: 'var(--k-ground-raised)', border: '1px solid var(--k-hairline)' }}
          >
            <p className="k-muted m-0 font-bold">{c.tickets.candKicker}</p>
            <h3 className="k-display m-0 text-[44px] md:text-[52px]" style={{ lineHeight: 0.95 }}>
              {c.tickets.candTitle}
            </h3>
            <div className="k-perforation" aria-hidden="true" />
            <ul className="m-0 grid gap-1.5 pl-5">
              {c.tickets.candItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="k-muted m-0" style={{ fontSize: 16 }}>
              {c.tickets.candLegal}
            </p>
            <Link href="/diagnostic" className="k-btn k-btn-primary mt-auto self-start">
              {c.hero.cta}
            </Link>
          </article>
          <article className="k-ticket k-dark" lang={lang === 'en' || lang === 'de' ? undefined : 'en'}>
            <p className="k-muted m-0 font-bold">{c.tickets.compKicker}</p>
            <h3 className="k-display m-0 text-[44px] md:text-[52px]" style={{ lineHeight: 0.95 }}>
              {c.tickets.compTitle}
            </h3>
            <div className="k-perforation" aria-hidden="true" />
            <ol className="m-0 grid gap-1.5 pl-6">
              {c.tickets.compItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
            <p className="m-0" style={{ color: 'var(--text-soft)' }}>
              {c.tickets.compNote}
            </p>
            <a
              href={PILOT_CALL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="k-btn k-btn-secondary mt-auto self-start"
            >
              {c.tickets.compCta}
            </a>
          </article>
        </div>
      </section>

      {/* Privacy split */}
      <section
        aria-labelledby="privacy-title"
        className="px-4 py-16 md:px-12 md:py-24"
        style={{
          background: 'var(--k-ground-raised)',
          borderTop: '1px solid var(--k-hairline)',
          borderBottom: '1px solid var(--k-hairline)',
        }}
      >
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 lg:grid-cols-[5fr_7fr]">
          <div>
            <h2 id="privacy-title" className={`${H2} mb-4`} style={{ lineHeight: 0.95 }}>
              {c.privacy.title}
            </h2>
            <p className="m-0 mb-3">{c.privacy.p1}</p>
            <p className="m-0">{c.privacy.p2}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <figure
              className="m-0 rounded-xl p-6"
              style={{ border: '1px solid var(--k-hairline)', background: 'var(--k-ground)' }}
            >
              <figcaption className="mb-3.5 font-bold">{c.privacy.sees}</figcaption>
              <p className="k-display m-0" style={{ fontSize: 34, lineHeight: 1 }}>
                {c.privacy.example}
              </p>
              <dl className="m-0 mt-3.5 grid grid-cols-[auto_1fr] gap-x-3.5 gap-y-1.5" style={{ fontSize: 16 }}>
                {c.privacy.rows.map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="k-muted">{k}</dt>
                    <dd className="m-0 font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
            </figure>
            <div className="rounded-xl p-6" style={{ border: '2px dashed var(--k-hairline)' }}>
              <p className="m-0 mb-3.5 font-bold">{c.privacy.stays}</p>
              <ul className="m-0 grid gap-1.5 pl-5" style={{ fontSize: 16 }}>
                {c.privacy.staysItems.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Who it's for */}
      <section aria-labelledby="who-title" className="mx-auto max-w-[1296px] px-4 py-16 md:px-12 md:py-24">
        <div className="grid gap-12 lg:grid-cols-[4fr_8fr]">
          <h2 id="who-title" className={H2} style={{ lineHeight: 0.95 }}>
            {c.who.title}
          </h2>
          <div>
            <p className="m-0 mb-6 max-w-[36em] text-[19px]">{c.who.intro}</p>
            <ul className="m-0 grid list-none gap-x-8 p-0 sm:grid-cols-2">
              {c.who.items.map((it) => (
                <li key={it.t} className="py-3.5" style={{ borderTop: '1px solid var(--k-hairline)' }}>
                  <strong>{it.t}</strong>
                  <br />
                  {it.d}
                </li>
              ))}
            </ul>
            <p className="k-muted m-0 mt-5" style={{ fontSize: 16 }}>
              {c.who.langs}
            </p>
          </div>
        </div>
      </section>

      <Faq copy={c.faq} />

      {/* Employer pilot */}
      <section
        id="pilot"
        aria-labelledby="pilot-title"
        className="k-dark scroll-mt-20 px-4 py-16 md:px-12 md:py-24"
        lang="en"
      >
        <div className="mx-auto grid max-w-[1200px] gap-14 lg:grid-cols-[5fr_6fr]">
          <div>
            <h2 id="pilot-title" className="k-display m-0 mb-4 text-[44px] md:text-[68px]" style={{ lineHeight: 0.95 }}>
              {c.pilot.title}
            </h2>
            <p className="m-0 max-w-[28em]" style={{ color: 'var(--text-soft)' }}>
              {c.pilot.intro}
            </p>
          </div>
          <PilotForm copy={c.pilot} />
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}
