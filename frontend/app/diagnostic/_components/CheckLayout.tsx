'use client'

// Layout pieces of the candidate check: page shell, step heading, option list.
import type { ReactNode } from 'react'

export function Shell({
  stage,
  labels,
  children,
  progress,
}: {
  stage: number
  labels: string[]
  children: ReactNode
  progress?: number
}) {
  return (
    <div className="k-light min-h-screen">
      <div className="k-dark px-4 py-4 md:px-12">
        <ol className="mx-auto m-0 flex max-w-[680px] list-none gap-6 px-0 md:px-4" aria-label="Progress">
          {labels.map((label, i) => (
            <li key={label} className="flex items-center gap-2" aria-current={i === stage ? 'step' : undefined}>
              <span
                aria-hidden="true"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full font-bold"
                style={{
                  background: i <= stage ? 'var(--k-signal)' : 'transparent',
                  color: i <= stage ? 'var(--k-ink)' : 'var(--k-flap-muted)',
                  border: i <= stage ? 'none' : '2px solid var(--k-board-line)',
                  fontSize: 15,
                }}
              >
                {i + 1}
              </span>
              <span className={i === stage ? 'font-bold' : 'k-muted hidden sm:inline'} style={{ fontSize: 16 }}>
                {label}
              </span>
            </li>
          ))}
        </ol>
      </div>
      {progress !== undefined && (
        <div aria-hidden="true" style={{ height: 4, background: 'var(--k-hairline)' }}>
          <div
            style={{
              height: 4,
              width: `${Math.round(progress * 100)}%`,
              background: 'var(--k-ink)',
              transition: 'width 300ms ease-out',
            }}
          />
        </div>
      )}
      <div className="mx-auto max-w-[680px] px-4 pb-24 pt-12 md:pt-16">{children}</div>
    </div>
  )
}

export function Heading({
  children,
  id,
  ref,
}: {
  children: ReactNode
  id?: string
  ref?: React.Ref<HTMLHeadingElement>
}) {
  return (
    <h1
      ref={ref}
      id={id}
      tabIndex={-1}
      className="k-display m-0 mb-3 text-[40px] md:text-[52px]"
      style={{ lineHeight: 1, outline: 'none' }}
    >
      {children}
    </h1>
  )
}

type Option = { value: string; label: string; description?: string; lang?: 'de'; meta?: string }

export function Options({
  options,
  value,
  onSelect,
  labelledBy,
}: {
  options: Option[]
  value?: string
  onSelect: (value: string) => void
  labelledBy: string
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="grid max-w-[560px] gap-3">
      {options.map((opt) => {
        const checked = value === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={checked}
            className="k-option"
            onClick={() => onSelect(opt.value)}
          >
            <span className="k-option-mark" aria-hidden="true">
              {checked ? '✓' : ''}
            </span>
            <span className="flex flex-col">
              <span className="font-bold">{opt.label}</span>
              {opt.description && (
                <span className="k-muted text-[16px]" lang={opt.lang}>
                  {opt.description}
                </span>
              )}
              {opt.meta && <span className="k-muted text-[15px]">{opt.meta}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
