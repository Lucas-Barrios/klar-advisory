// The progress token authorises a candidate's own changes (ticks, introductions
// consent, profile update requests) without an account. It comes from:
//  - the check itself, stored on the device that submitted it, or
//  - an email link (/results/<id>#access=<token>), so any device can manage the page.
// Fragments are never sent to servers; we store the token and remove it from the
// address bar so it is not shared by copying the URL.

const key = (diagnosticId: string) => `klar_progress_token_${diagnosticId}`

export function storeProgressToken(diagnosticId: string, token: string): void {
  try {
    sessionStorage.setItem(key(diagnosticId), token)
    localStorage.setItem(key(diagnosticId), token)
  } catch {
    /* storage unavailable (private mode) */
  }
}

function consumeAccessFragment(diagnosticId: string): string | null {
  if (typeof window === 'undefined') return null
  const match = window.location.hash.match(/(?:^#|&)access=([A-Za-z0-9_-]{20,128})/)
  if (!match) return null
  const token = match[1]
  storeProgressToken(diagnosticId, token)
  const rest = window.location.hash.replace(match[0], '').replace(/^#&?/, '')
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${rest ? `#${rest}` : ''}`)
  return token
}

export function readProgressToken(diagnosticId: string): string | null {
  try {
    return consumeAccessFragment(diagnosticId)
      ?? sessionStorage.getItem(key(diagnosticId))
      ?? localStorage.getItem(key(diagnosticId))
  } catch {
    return null
  }
}
