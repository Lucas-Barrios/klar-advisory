import { API_URL } from '@/lib/api'

const STORAGE_KEY = 'klar:backend-warmed-at'
// Render's free tier sleeps after about 15 minutes idle; re-warm after 10.
const REWARM_AFTER_MS = 10 * 60 * 1000

/**
 * Wake the API as soon as someone lands on the site, so the first real request
 * (the check, the employer form, the portal) does not wait for a cold start.
 * Fire-and-forget: failures are ignored, nothing is shown to the visitor.
 */
export function warmBackend(now: number = Date.now()): void {
  try {
    const last = Number(window.sessionStorage.getItem(STORAGE_KEY) ?? 0)
    if (now - last < REWARM_AFTER_MS) return
    window.sessionStorage.setItem(STORAGE_KEY, String(now))
  } catch {
    /* storage unavailable: still warm once */
  }
  fetch(`${API_URL}/health`, { cache: 'no-store', keepalive: true }).catch(() => {})
}
