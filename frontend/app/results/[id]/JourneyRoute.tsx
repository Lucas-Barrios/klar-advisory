'use client'

import { useLanguage } from '@/lib/LanguageContext'
import { landingCopy } from '@/lib/landingCopy'
import type { Journey } from '@/lib/journey'

/** The candidate's own position on the eight homepage stops. Read-only. */
export default function JourneyRoute({ journey }: { journey: Journey }) {
  const { t, lang } = useLanguage()
  const j = t.journey
  const route = landingCopy[lang].route
  const last = journey.stops.length - 1
  const currentIndex = journey.stops.findIndex((s) => s.state === 'current')
  const reached = currentIndex === -1 ? last : currentIndex
  const panelIndex = currentIndex === -1 ? last : currentIndex
  const panel = route.stops[panelIndex]

  return (
    <section aria-labelledby="route-title">
      <h2 id="route-title" className="k-display m-0 mb-6 text-[32px] md:text-[40px]" style={{ lineHeight: 1 }}>
        {j.routeTitle}
      </h2>
      <div className="relative">
        <div aria-hidden="true" className="absolute hidden lg:block"
          style={{ left: 22, right: 22, top: 21, height: 3, background: 'var(--k-hairline)' }} />
        <div aria-hidden="true" className="k-route-fill absolute hidden lg:block"
          style={{ left: 22, top: 21, height: 3, background: 'var(--k-ink)', width: `calc((100% - 44px) * ${reached / last})` }} />
        <ol className="relative m-0 grid list-none grid-cols-2 gap-4 p-0 sm:grid-cols-4 lg:flex lg:justify-between lg:gap-3">
          {journey.stops.map((stop, i) => {
            const name = route.stops[i]?.name ?? stop.key
            const stateText = stop.state === 'done' ? j.routeDone : stop.state === 'current' ? j.routeHere : j.routeNext
            return (
              <li key={stop.key} className="flex items-center gap-3 lg:w-[108px] lg:flex-col lg:gap-2.5"
                aria-current={stop.state === 'current' ? 'step' : undefined}>
                <span aria-hidden="true" className="k-route-dot" data-state={stop.state}>
                  {stop.state === 'done' ? '✓' : i + 1}
                </span>
                <span className="flex flex-col lg:items-center">
                  <span className={`leading-tight lg:text-center ${stop.state === 'upcoming' ? 'k-muted' : 'font-bold'}`}
                    style={{ fontSize: 16 }}>
                    {name}
                  </span>
                  <span className={stop.state === 'current' ? 'mt-0.5 text-[14px] font-bold' : 'sr-only'}>
                    {stateText}
                  </span>
                </span>
              </li>
            )
          })}
        </ol>
      </div>

      {panel && (
        <div className="mt-8 grid gap-6 rounded-xl p-6 md:grid-cols-[7fr_4fr]"
          style={{ background: 'var(--k-ground-raised)', border: '1px solid var(--k-hairline)' }}>
          <div>
            <p className="k-muted m-0 text-[16px]">{j.whatHappens}</p>
            <p className="k-display m-0 mt-1" style={{ fontSize: 30, lineHeight: 1 }}>
              {panelIndex + 1}. {panel.name}
            </p>
            <p className="m-0 mt-3">{panel.text}</p>
          </div>
          <div>
            <p className="k-muted m-0 text-[16px]">{j.whoActs}</p>
            <p className="m-0 mt-1 font-bold">{panel.who}</p>
          </div>
        </div>
      )}
    </section>
  )
}
