'use client'
// The progress token authorises a candidate's own tracker and pool-consent
// changes. It is kept on the candidate's device (session and local storage)
// so consent can be withdrawn later without an account.

import { readStored, useStoredValue, writeStored } from './browserStore'

const key = (diagnosticId: string) => `klar_progress_token_${diagnosticId}`

export function storeProgressToken(diagnosticId: string, token: string): void {
  writeStored('session', key(diagnosticId), token)
  writeStored('local', key(diagnosticId), token)
}

export function readProgressToken(diagnosticId: string): string | null {
  return readStored('session', key(diagnosticId)) ?? readStored('local', key(diagnosticId))
}

/** Headers for document requests. Without the token the API leaves the surname out. */
export function documentHeaders(diagnosticId: string): Record<string, string> {
  const token = readProgressToken(diagnosticId)
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
}

/** The candidate's token for this report, or null on the server and on other devices. */
export function useProgressToken(diagnosticId: string): string | null {
  const [fromSession] = useStoredValue('session', key(diagnosticId))
  const [fromLocal] = useStoredValue('local', key(diagnosticId))
  return fromSession ?? fromLocal
}
