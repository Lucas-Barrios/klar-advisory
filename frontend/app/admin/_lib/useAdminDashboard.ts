'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAdminToken } from '@/lib/adminSession'
import { AdminAuthError, adminRequest } from './adminApi'
import { isReviewed } from './format'
import type { DiagnosticRow, EvaluationExperimentSummary, TcoStats } from './types'

export type AdminStats = {
  pending: number
  approved_today: number
  total: number
  approved_count: number
  booked_count: number
  conversion_rate: number
}
export type ToastState = { message: string; type: 'success' | 'error' } | null

const EMPTY_STATS: AdminStats = {
  pending: 0,
  approved_today: 0,
  total: 0,
  approved_count: 0,
  booked_count: 0,
  conversion_rate: 0,
}

type Snapshot = {
  rows: DiagnosticRow[]
  stats: AdminStats
  tco: TcoStats | null
  latestExperiment: EvaluationExperimentSummary | null
}

/** Load everything the dashboard shows. Optional panels (cost, evaluation) never block the queue. */
async function fetchDashboard(token: string): Promise<Snapshot | AdminAuthError | null> {
  try {
    const [rows, stats] = await Promise.all([
      adminRequest<DiagnosticRow[]>('/api/admin/diagnostics', token),
      adminRequest<AdminStats>('/api/admin/stats', token),
    ])
    const [tco, evaluation] = await Promise.all([
      adminRequest<TcoStats>('/api/admin/tco', token).catch(() => null),
      adminRequest<{ latest_experiment?: EvaluationExperimentSummary }>('/api/admin/evaluation/summary', token).catch(
        () => null,
      ),
    ])
    return { rows, stats, tco, latestExperiment: evaluation?.latest_experiment ?? null }
  } catch (e) {
    return e instanceof AdminAuthError ? e : null
  }
}

/**
 * State and actions for the review dashboard. The token lives in session
 * storage (see lib/adminSession), so a reload keeps the consultant signed in.
 */
export function useAdminDashboard() {
  const [token, setToken] = useAdminToken()
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [selected, setSelected] = useState<DiagnosticRow | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [toast, setToast] = useState<ToastState>(null)

  const signOut = useCallback(() => {
    setToken(null)
    setSnapshot(null)
    setSelected(null)
  }, [setToken])

  const apply = useCallback(
    (result: Snapshot | AdminAuthError | null) => {
      if (result instanceof AdminAuthError) signOut()
      else if (result) setSnapshot(result)
    },
    [signOut],
  )

  useEffect(() => {
    if (!token) return
    let cancelled = false
    fetchDashboard(token).then((result) => {
      if (!cancelled) apply(result)
    })
    return () => {
      cancelled = true
    }
  }, [token, apply])

  const refreshStats = useCallback(async () => {
    if (!token) return
    try {
      const stats = await adminRequest<AdminStats>('/api/admin/stats', token)
      setSnapshot((s) => (s ? { ...s, stats } : s))
    } catch (e) {
      if (e instanceof AdminAuthError) signOut()
    }
  }, [token, signOut])

  /** Returns true when the token works; only then is it stored. */
  const signIn = useCallback(
    async (candidate: string): Promise<boolean> => {
      try {
        await adminRequest<AdminStats>('/api/admin/stats', candidate)
        setToken(candidate)
        return true
      } catch {
        return false
      }
    },
    [setToken],
  )

  const rows = useMemo(() => snapshot?.rows ?? [], [snapshot])

  const review = useCallback(
    async (id: string, status: 'approved' | 'rejected', reviewerNotes: string) => {
      if (!token) return
      try {
        await adminRequest(`/api/admin/diagnostics/${id}/review`, token, {
          method: 'POST',
          body: { status, reviewer_notes: reviewerNotes },
        })
      } catch (e) {
        if (e instanceof AdminAuthError) return signOut()
        setToast({
          message: `Could not save the ${status === 'approved' ? 'approval' : 'rejection'}: ${(e as Error).message}. Try again.`,
          type: 'error',
        })
        return
      }
      // Move on to the neighbouring pending report.
      const pending = rows.filter((r) => !isReviewed(r))
      const idx = pending.findIndex((r) => r.id === id)
      setSelected(pending[idx + 1] ?? pending[idx - 1] ?? null)
      setSnapshot((s) => (s ? { ...s, rows: s.rows.map((r) => (r.id === id ? { ...r, status } : r)) } : s))
      setToast(
        status === 'approved'
          ? { message: '✓ Approved — the candidate gets an email', type: 'success' }
          : { message: '✕ Returned', type: 'error' },
      )
      refreshStats()
    },
    [token, rows, signOut, refreshStats],
  )

  const markBooked = useCallback(
    async (id: string) => {
      if (!token) return
      try {
        await adminRequest(`/api/admin/diagnostics/${id}/mark-booked`, token, { method: 'POST' })
      } catch (e) {
        if (e instanceof AdminAuthError) return signOut()
        setToast({ message: `Could not record the booking: ${(e as Error).message}.`, type: 'error' })
        return
      }
      setSnapshot((s) =>
        s ? { ...s, rows: s.rows.map((r) => (r.id === id ? { ...r, consultation_booked: true } : r)) } : s,
      )
      setSelected((prev) => (prev?.id === id ? { ...prev, consultation_booked: true } : prev))
      setToast({ message: 'Booking recorded', type: 'success' })
      refreshStats()
    },
    [token, signOut, refreshStats],
  )

  return {
    token,
    loading: !!token && !snapshot,
    rows,
    stats: snapshot?.stats ?? EMPTY_STATS,
    tco: snapshot?.tco ?? null,
    latestExperiment: snapshot?.latestExperiment ?? null,
    selected,
    setSelected,
    notes,
    setNotes,
    toast,
    setToast,
    signIn,
    signOut,
    review,
    markBooked,
  }
}
