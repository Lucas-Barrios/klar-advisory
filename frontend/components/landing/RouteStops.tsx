'use client'
import { useState } from 'react'
import type { LandingCopy } from '@/lib/landingCopy'

/** The eight stops as a route line. Picking a stop fills the line and shows who acts and who pays. */
export default function RouteStops({ copy }: { copy: LandingCopy['route'] }) {
  const [active, setActive] = useState(2)
  const stop = copy.stops[active]
  const last = copy.stops.length - 1

  return (
    <section
      id="route"
      aria-labelledby="route-title"
      className="mx-auto max-w-[1296px] scroll-mt-20 px-4 py-16 md:px-12 md:py-24"
    >
      <h2
        id="route-title"
        className="k-display m-0 mb-3 max-w-[14ch] text-[44px] md:text-[68px]"
        style={{ lineHeight: 0.95 }}
      >
        {copy.title}
      </h2>
      <p className="m-0 mb-10 max-w-[38em] text-[19px]">{copy.intro}</p>

      <div className="relative">
        <div
          aria-hidden="true"
          className="absolute hidden lg:block"
          style={{ left: 22, right: 22, top: 21, height: 3, background: 'var(--k-hairline)' }}
        />
        <div
          aria-hidden="true"
          className="k-route-fill absolute hidden lg:block"
          style={{
            left: 22,
            top: 21,
            height: 3,
            background: 'var(--k-ink)',
            width: `calc((100% - 44px) * ${active / last})`,
            transition: 'width 400ms ease-out',
          }}
        />
        <ol className="relative m-0 grid list-none grid-cols-2 gap-4 p-0 sm:grid-cols-4 lg:flex lg:justify-between lg:gap-3">
          {copy.stops.map((s, i) => (
            <li key={s.name} className="flex items-center gap-3 lg:w-[108px] lg:flex-col lg:gap-2.5">
              <button
                type="button"
                className="k-stop"
                aria-pressed={active === i}
                aria-label={`${copy.stop} ${i + 1}: ${s.name}`}
                onClick={() => setActive(i)}
              >
                {i + 1}
              </button>
              <span className="flex flex-col lg:items-center">
                <span className="font-bold leading-tight lg:text-center" style={{ fontSize: 16 }}>
                  {s.name}
                </span>
                {s.fee && (
                  <span className="k-muted mt-1 flex items-center gap-1.5" style={{ fontSize: 14 }}>
                    <svg width="10" height="10" aria-hidden="true">
                      <rect x=".5" y=".5" width="9" height="9" fill="var(--k-signal)" stroke="var(--k-ink)" />
                    </svg>
                    {copy.companyFee}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div
        aria-live="polite"
        className="mt-10 grid gap-6 rounded-xl p-7 md:grid-cols-[5fr_4fr_3fr]"
        style={{ background: 'var(--k-ground-raised)', border: '1px solid var(--k-hairline)' }}
      >
        <div>
          <p className="k-display m-0" style={{ fontSize: 36, lineHeight: 1 }}>
            {active + 1}. {stop.name}
          </p>
          <p className="m-0 mt-3">{stop.text}</p>
        </div>
        <div>
          <p className="k-muted m-0" style={{ fontSize: 16 }}>
            {copy.whoActs}
          </p>
          <p className="m-0 mt-1 font-bold">{stop.who}</p>
        </div>
        <div>
          <p className="k-muted m-0" style={{ fontSize: 16 }}>
            {copy.whoPays}
          </p>
          <p className="m-0 mt-1 font-bold">{stop.pays}</p>
        </div>
      </div>
    </section>
  )
}
