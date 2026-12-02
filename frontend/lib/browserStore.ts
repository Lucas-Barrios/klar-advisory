'use client'
import { useCallback, useSyncExternalStore } from 'react'

/**
 * Browser storage as React state, without "read it in an effect after mount".
 *
 * The server renders `null`; the client reads the real value during hydration
 * through useSyncExternalStore, so there is no mismatch and no extra render.
 * Writes go through `writeStored`, which notifies every hook in this tab
 * (the native `storage` event only fires in other tabs).
 */
export type StorageArea = 'local' | 'session'

const CHANGE_EVENT = 'klar:storage'

function area(kind: StorageArea): Storage | null {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage
  } catch {
    return null // storage disabled (private mode, embedded contexts)
  }
}

export function readStored(kind: StorageArea, key: string): string | null {
  try {
    return area(kind)?.getItem(key) ?? null
  } catch {
    return null
  }
}

export function writeStored(kind: StorageArea, key: string, value: string | null): void {
  try {
    const store = area(kind)
    if (value === null) store?.removeItem(key)
    else store?.setItem(key, value)
  } catch {
    // ignore quota and disabled-storage errors; the in-memory value still updates below
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/** Subscribe to storage changes from this tab (writeStored) and other tabs. */
export function subscribeToStorage(onChange: () => void): () => void {
  window.addEventListener('storage', onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

export function useStoredValue(kind: StorageArea, key: string): [string | null, (value: string | null) => void] {
  const value = useSyncExternalStore(
    subscribeToStorage,
    () => readStored(kind, key),
    () => null,
  )
  const setValue = useCallback((next: string | null) => writeStored(kind, key, next), [kind, key])
  return [value, setValue]
}

/** True on the client after hydration, false during server render. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )
}
