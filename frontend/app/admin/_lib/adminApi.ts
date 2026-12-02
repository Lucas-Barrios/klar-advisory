import { API_URL } from '@/lib/api'

/** The token was rejected; the dashboard signs out. */
export class AdminAuthError extends Error {}

export async function adminRequest<T>(
  path: string,
  token: string,
  init: { method?: 'GET' | 'POST'; body?: unknown } = {},
): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  })
  if (res.status === 401 || res.status === 403) throw new AdminAuthError('Session expired')
  if (!res.ok) throw new Error(`Server returned ${res.status}`)
  return (await res.json()) as T
}
