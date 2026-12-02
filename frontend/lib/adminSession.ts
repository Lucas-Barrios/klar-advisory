'use client'
import { useStoredValue } from './browserStore'

/** The consultant's admin token lives in session storage for the browser tab only. */
export const ADMIN_TOKEN_STORAGE_KEY = 'klar_admin_api_token'

export function useAdminToken(): [string | null, (token: string | null) => void] {
  return useStoredValue('session', ADMIN_TOKEN_STORAGE_KEY)
}
