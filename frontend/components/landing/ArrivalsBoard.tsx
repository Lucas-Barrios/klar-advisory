'use client'
import { useEffect, useRef, useState } from 'react'
import type { LandingCopy } from '@/lib/landingCopy'
import { BOARD_ROUTES } from '@/lib/landingCopy'

const WIDTH = 16
// Rows advance in a fixed order so the board looks busy without being random.
const ORDER = [4, 1, 5, 0, 7, 3, 2, 6]
const TICK_MS = 2600

type Row = { stage: number; flip: boolean }

/**
 * Split-flap arrivals board. One row advances one stage every 2.6 s.
 * Pauses on hover/focus and with the pause button (WCAG 2.2.2); static under reduced motion.
 */
export default function ArrivalsBoard({ copy }: { copy: LandingCopy['board'] }) {
  const [rows, setRows] = useState<Row[]>(() => BOARD_ROUTES.map((r) => ({ stage: r.stage, flip: false })))
  const [lit, setLit] = useState(-1)
  const [boot, setBoot] = useState(true)
  const [paused, setPaused] = useState(false)
  const [hover, setHover] = useState(false)
  const [reduced, setReduced] = useState(false)
  const tick = useRef(0)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (reduced || paused || hover) return
    const id = window.setInterval(() => {
      const idx = ORDER[tick.current % ORDER.length]
      tick.current += 1
      setBoot(false)
      setLit(idx)
      setRows((prev) =>
        prev.map((r, i) => (i === idx ? { stage: (r.stage + 1) % copy.stages.length, flip: !r.flip } : r)),
      )
    }, TICK_MS)
    return () => window.clearInterval(id)
  }, [reduced, paused, hover, copy.stages.length])

  const grid = 'md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,3fr)_minmax(0,4fr)] md:gap-4'

  return (
    <section aria-labelledby="board-title" className="k-dark px-4 py-10 md:px-12 md:pb-12">
      <div className="mx-auto max-w-[1200px]">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-4">
          <h2 id="board-title" className="k-display m-0" style={{ fontSize: 40, lineHeight: 1 }}>
            {copy.title} {/* Bilingual like a German airport sign: the other language in grey. */}
            <span lang={copy.title === 'Ankunft' ? 'en' : 'de'} className="k-muted" style={{ fontWeight: 700 }}>
              {copy.title === 'Ankunft' ? 'Arrivals' : 'Ankunft'}
            </span>
          </h2>
          {!reduced && (
            <button
              type="button"
              className="k-btn k-btn-secondary"
              style={{ minHeight: 44, fontSize: 16 }}
              aria-pressed={paused}
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? copy.resume : copy.pause}
            </button>
          )}
        </div>

        <div
          role="table"
          aria-label={copy.tableLabel}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
          onFocus={() => setHover(true)}
          onBlur={() => setHover(false)}
          style={{ borderTop: '1px solid var(--k-board-line)' }}
        >
          <div role="row" className={`${grid} hidden py-2.5`} style={{ color: 'var(--k-flap-muted)', fontSize: 16 }}>
            <span role="columnheader">{copy.from}</span>
            <span role="columnheader">{copy.to}</span>
            <span role="columnheader">{copy.training}</span>
            <span role="columnheader">{copy.status}</span>
          </div>
          {BOARD_ROUTES.map((route, i) => {
            const label = copy.stages[rows[i].stage]
            const chars = label.toUpperCase().padEnd(WIDTH, ' ').slice(0, WIDTH).split('')
            return (
              <div
                role="row"
                key={route.from}
                className={`${grid} flex flex-wrap items-center gap-x-2 py-3`}
                style={{ borderTop: '1px solid var(--k-board-line)' }}
              >
                <span role="cell" className="font-bold">
                  {route.from}
                </span>
                <span role="cell" className="font-bold">
                  <span className="md:hidden" aria-hidden="true">
                    →{' '}
                  </span>
                  {route.to}
                </span>
                <span role="cell" lang="de" className="hidden md:block" style={{ color: 'var(--text-soft)' }}>
                  {route.training}
                </span>
                <span
                  role="cell"
                  aria-label={`${copy.status}: ${label}`}
                  className="k-display mt-2 basis-full whitespace-nowrap text-[18px] md:mt-0 md:basis-auto md:text-[22px]"
                  style={{ fontWeight: 700, letterSpacing: '.04em', perspective: 400, lineHeight: 1.2 }}
                >
                  {chars.map((ch, ci) => (
                    <span
                      key={`${ci}-${rows[i].flip ? 'b' : 'a'}`}
                      aria-hidden="true"
                      className={`k-flap ${rows[i].flip ? 'k-flap-b' : ''} ${lit === i ? 'k-lit' : ''}`}
                      style={{ animationDelay: `${(boot ? i * 90 : 0) + ci * 30}ms` }}
                    >
                      {ch === ' ' ? ' ' : ch}
                    </span>
                  ))}
                </span>
              </div>
            )
          })}
        </div>
        <p className="k-muted mb-0 mt-4" style={{ fontSize: 16 }}>
          {copy.footnote}
        </p>
      </div>
    </section>
  )
}
