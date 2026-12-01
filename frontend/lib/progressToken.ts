// The progress token authorises a candidate's own tracker and pool-consent
// changes. It is kept on the candidate's device so consent can be withdrawn
// later without an account.

const key = (diagnosticId: string) => `klar_progress_token_${diagnosticId}`

export function storeProgressToken(diagnosticId: string, token: string): void {
  try {
    sessionStorage.setItem(key(diagnosticId), token)
    localStorage.setItem(key(diagnosticId), token)
  } catch {
    /* storage unavailable (private mode) */
  }
}

export function readProgressToken(diagnosticId: string): string | null {
  try {
    return sessionStorage.getItem(key(diagnosticId)) ?? localStorage.getItem(key(diagnosticId))
  } catch {
    return null
  }
}
