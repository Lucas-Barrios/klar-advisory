'use client'
import { useCallback, useSyncExternalStore } from 'react'

/** True when the viewport is at least `breakpoint` px wide. Renders as wide on the server. */
export function useIsWide(breakpoint = 900): boolean {
  const query = `(min-width: ${breakpoint}px)`
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => true,
  )
}
