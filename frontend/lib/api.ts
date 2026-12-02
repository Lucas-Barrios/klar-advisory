/** Base URL of the Klar API. Set NEXT_PUBLIC_API_URL in each environment. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

/** JSON request to the Klar API. Throws an Error carrying the API's `detail` message. */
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
