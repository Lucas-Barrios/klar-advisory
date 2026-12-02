'use client'
import { useId, useState } from 'react'
import type { LandingCopy } from '@/lib/landingCopy'

export default function Faq({ copy }: { copy: LandingCopy['faq'] }) {
  const [open, setOpen] = useState(0)
  const base = useId()

  return (
    <section
      id="questions"
      aria-labelledby="faq-title"
      className="mx-auto max-w-[1296px] scroll-mt-20 px-4 pb-16 md:px-12 md:pb-24"
    >
      <h2 id="faq-title" className="k-display m-0 mb-6 text-[44px] md:text-[60px]" style={{ lineHeight: 0.95 }}>
        {copy.title}
      </h2>
      <div className="max-w-[820px]" style={{ borderBottom: '1px solid var(--k-hairline)' }}>
        {copy.items.map((f, i) => {
          const expanded = open === i
          const panel = `${base}-p${i}`
          return (
            <div key={f.q} style={{ borderTop: '1px solid var(--k-hairline)' }}>
              <h3 className="m-0">
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={panel}
                  onClick={() => setOpen(expanded ? -1 : i)}
                  className="flex min-h-[64px] w-full cursor-pointer items-center justify-between gap-4 border-0 bg-transparent py-3 text-left"
                  style={{ font: 'inherit', fontWeight: 700, fontSize: 19, lineHeight: 1.35, color: 'var(--k-ink)' }}
                >
                  {f.q}
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 20 20"
                    aria-hidden="true"
                    style={{
                      flexShrink: 0,
                      transform: expanded ? 'rotate(45deg)' : 'none',
                      transition: 'transform 160ms',
                    }}
                  >
                    <path d="M4 10h12M10 4v12" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
                  </svg>
                </button>
              </h3>
              <div id={panel} hidden={!expanded}>
                <p className="m-0 mb-5 max-w-[40em]">{f.a}</p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
