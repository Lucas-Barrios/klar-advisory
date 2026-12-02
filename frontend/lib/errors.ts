import type { translations } from '@/lib/translations'

type ErrorCopy = (typeof translations)['en']['errors']

/** A message the candidate can act on, in their language, for a failed request. */
export function getErrorMessage(err: unknown, context: 'diagnostic' | 'documents', copy: ErrorCopy): string {
  // Network failure (fetch throws TypeError) or timeout (AbortError)
  if (err instanceof TypeError) return copy.connection
  if (err instanceof DOMException && err.name === 'AbortError') return copy.connection

  if (err instanceof Error) {
    // Non-ok responses are thrown as "HTTP NNN: ..."
    const match = err.message.match(/^HTTP (\d+)/)
    if (match) {
      const status = parseInt(match[1], 10)
      if (status === 422 && context === 'diagnostic') return copy.consent
      if (status === 429) return copy.tooMany
      if (status === 502 && context === 'diagnostic') return copy.aiBusy
      if (status === 500 && context === 'documents') return copy.documents
    }

    // "Failed to fetch" surfaced as an Error in some browsers
    const lower = err.message.toLowerCase()
    if (lower.includes('failed to fetch') || lower.includes('networkerror')) return copy.connection
  }

  return copy.generic
}
