'use client'

// Small shared primitives for the employer portal and pipeline console, in the
// board (dark) side of the Klar brand system.

import type { CSSProperties, ReactNode } from 'react'

/** Palette for inline styles. Values are the CSS variables in app/globals.css,
 * so the brand is changed in one place. */
export const colors = {
  bg: 'var(--bg)',
  text: 'var(--text)',
  muted: 'var(--text2)',
  faint: 'var(--text3)',
  border: 'rgba(255,255,255,0.08)',
  blue: 'var(--blue)',
  signal: 'var(--accent)',
  ink: 'var(--ink)',
  line: 'var(--line)',
  danger: 'var(--red)',
}

export function Page({ children, width = 1080 }: { children: ReactNode; width?: number }) {
  return (
    <div style={{ background: colors.bg, minHeight: '100vh' }}>
      <div style={{ maxWidth: width, margin: '0 auto', padding: '40px 20px 80px' }}>{children}</div>
    </div>
  )
}

export function Card({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        background: 'rgba(255,255,255,0.03)',
        border: `1px solid ${colors.border}`,
        borderRadius: 12,
        padding: 20,
        ...style,
      }}
    >
      {children}
    </div>
  )
}

export function H1({ children }: { children: ReactNode }) {
  return (
    <h1 style={{ fontSize: '2.75rem', fontWeight: 800, lineHeight: 1, color: colors.text, margin: '0 0 8px' }}>
      {children}
    </h1>
  )
}

export function H2({ children }: { children: ReactNode }) {
  return (
    <h2 style={{ fontSize: '1.625rem', fontWeight: 800, lineHeight: 1.05, color: colors.text, margin: '0 0 12px' }}>
      {children}
    </h2>
  )
}

export function Muted({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <p style={{ color: colors.muted, fontSize: '1rem', lineHeight: 1.6, margin: 0, ...style }}>{children}</p>
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  disabled,
  type = 'button',
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'ghost' | 'danger'
  disabled?: boolean
  type?: 'button' | 'submit'
}) {
  const styles: Record<string, CSSProperties> = {
    primary: { background: colors.signal, color: colors.ink, border: '2px solid transparent' },
    ghost: { background: 'transparent', color: colors.text, border: `2px solid ${colors.line}` },
    danger: { background: 'transparent', color: colors.danger, border: '2px solid rgba(248,113,113,0.45)' },
  }
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      style={{
        ...styles[variant],
        ...(disabled ? { background: 'var(--line)', color: 'var(--text3)', borderColor: 'transparent' } : {}),
        minHeight: 40,
        padding: '0 16px',
        borderRadius: 4,
        fontWeight: 700,
        fontSize: '0.9375rem',
        cursor: disabled ? 'not-allowed' : 'pointer',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </button>
  )
}

export const inputStyle: CSSProperties = {
  background: 'var(--bg2)',
  border: '1px solid var(--line)',
  borderRadius: 4,
  color: colors.text,
  minHeight: 44,
  padding: '0 12px',
  fontSize: '1rem',
  width: '100%',
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: 'grid', gap: 6, fontSize: '0.9375rem', color: colors.muted, fontWeight: 700 }}>
      {label}
      {children}
    </label>
  )
}

const STATUS_COLORS: Record<string, string> = {
  proposed: 'var(--text2)',
  shared: 'var(--blue)',
  interested: 'var(--blue)',
  interviewing: 'var(--amber)',
  contract_signed: 'var(--green)',
  visa_granted: 'var(--green)',
  started: 'var(--green)',
  probation_passed: 'var(--accent)',
  declined: 'var(--red)',
  closed: 'var(--text3)',
  due: 'var(--amber)',
  invoiced: 'var(--blue)',
  paid: 'var(--green)',
  waived: 'var(--text3)',
}

export function StatusPill({ status }: { status: string }) {
  const c = STATUS_COLORS[status] ?? 'var(--text2)'
  return (
    <span
      style={{
        fontSize: '0.75rem',
        fontWeight: 700,
        color: c,
        // Same tints as the old hex alpha suffixes (0x55 = 33%, 0x1A = 10%).
        border: `1px solid color-mix(in srgb, ${c} 33%, transparent)`,
        background: `color-mix(in srgb, ${c} 10%, transparent)`,
        borderRadius: 9999,
        padding: '2px 9px',
        textTransform: 'uppercase',
        letterSpacing: '0.04em',
        whiteSpace: 'nowrap',
        alignSelf: 'center',
        display: 'inline-block',
        lineHeight: 1.6,
        height: 'fit-content',
      }}
    >
      {status.replace(/_/g, ' ')}
    </span>
  )
}

export function euro(cents: number | null | undefined): string {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(
    (cents ?? 0) / 100,
  )
}
