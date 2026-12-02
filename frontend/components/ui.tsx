'use client'

// Small shared primitives for the employer portal and pipeline console, in the
// board (dark) side of the Klar brand system.

import type { CSSProperties, ReactNode } from 'react'

export const colors = {
  bg: '#1B2229',
  text: '#F4F6F8',
  muted: '#A9B6C1',
  faint: '#8E9BA7',
  border: 'rgba(255,255,255,0.08)',
  blue: '#8DB8FF',
  blueLight: '#8DB8FF',
  teal: 'var(--accent)',
  signal: '#FFC20E',
  ink: '#0D2440',
  line: '#2E3842',
  danger: '#F87171',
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
        ...(disabled ? { background: '#2E3842', color: '#8E9BA7', borderColor: 'transparent' } : {}),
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
  background: '#232D36',
  border: '1px solid #2E3842',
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
  proposed: '#A9B6C1',
  shared: '#8DB8FF',
  interested: '#8DB8FF',
  interviewing: '#F59E57',
  contract_signed: '#4CC38A',
  visa_granted: '#4CC38A',
  started: '#4CC38A',
  probation_passed: '#FFC20E',
  declined: '#F87171',
  closed: '#8E9BA7',
  due: '#F59E57',
  invoiced: '#8DB8FF',
  paid: '#4CC38A',
  waived: '#8E9BA7',
}

export function StatusPill({ status }: { status: string }) {
  const c = STATUS_COLORS[status] ?? '#A9B6C1'
  return (
    <span
      style={{
        fontSize: '0.75rem',
        fontWeight: 700,
        color: c,
        border: `1px solid ${c}55`,
        background: `${c}1A`,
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

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

export async function apiFetch<T>(path: string, token: string | null, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  })
  if (!res.ok) {
    let detail = `HTTP ${res.status}`
    try {
      const body = await res.json()
      detail = typeof body.detail === 'string' ? body.detail : (body.detail?.message ?? detail)
    } catch {
      /* not JSON */
    }
    throw new Error(detail)
  }
  return (await res.json()) as T
}
