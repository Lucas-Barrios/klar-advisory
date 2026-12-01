'use client'

// Small shared primitives for the employer portal and pipeline console, in the
// same dark visual language as the rest of Klar.

import type { CSSProperties, ReactNode } from 'react'

export const colors = {
  bg: '#0A0E1A',
  text: '#F9FAFB',
  muted: '#9CA3AF',
  faint: '#6B7280',
  border: 'rgba(255,255,255,0.08)',
  blue: '#2563EB',
  blueLight: '#60A5FA',
  teal: 'var(--accent)',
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
        borderRadius: 16,
        padding: 20,
        ...style,
      }}
    >
      {children}
    </div>
  )
}

export function H1({ children }: { children: ReactNode }) {
  return <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: colors.text, margin: '0 0 6px', letterSpacing: '-0.02em' }}>{children}</h1>
}

export function H2({ children }: { children: ReactNode }) {
  return <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: colors.text, margin: '0 0 12px' }}>{children}</h2>
}

export function Muted({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <p style={{ color: colors.muted, fontSize: '0.875rem', lineHeight: 1.6, margin: 0, ...style }}>{children}</p>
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
    primary: { background: colors.blue, color: '#fff', border: 'none' },
    ghost: { background: 'transparent', color: colors.muted, border: `1px solid rgba(255,255,255,0.15)` },
    danger: { background: 'transparent', color: colors.danger, border: '1px solid rgba(248,113,113,0.35)' },
  }
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      style={{
        ...styles[variant],
        padding: '8px 16px',
        borderRadius: 9999,
        fontWeight: 600,
        fontSize: '0.8125rem',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </button>
  )
}

export const inputStyle: CSSProperties = {
  background: 'rgba(255,255,255,0.05)',
  border: `1px solid rgba(255,255,255,0.12)`,
  borderRadius: 10,
  color: colors.text,
  padding: '9px 12px',
  fontSize: '0.875rem',
  width: '100%',
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: 'grid', gap: 6, fontSize: '0.75rem', color: colors.muted, fontWeight: 600 }}>
      {label}
      {children}
    </label>
  )
}

const STATUS_COLORS: Record<string, string> = {
  proposed: '#9CA3AF',
  shared: '#60A5FA',
  interested: '#A78BFA',
  interviewing: '#F59E0B',
  contract_signed: '#34D399',
  visa_granted: '#34D399',
  started: '#10B981',
  probation_passed: '#059669',
  declined: '#F87171',
  closed: '#6B7280',
  due: '#F59E0B',
  invoiced: '#60A5FA',
  paid: '#10B981',
  waived: '#6B7280',
}

export function StatusPill({ status }: { status: string }) {
  const c = STATUS_COLORS[status] ?? '#9CA3AF'
  return (
    <span
      style={{
        fontSize: '0.6875rem',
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
      detail = typeof body.detail === 'string' ? body.detail : body.detail?.message ?? detail
    } catch {
      /* not JSON */
    }
    throw new Error(detail)
  }
  return (await res.json()) as T
}
