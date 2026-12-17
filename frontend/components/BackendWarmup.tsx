'use client'

import { useEffect } from 'react'
import { warmBackend } from '@/lib/warmup'

/** Renders nothing; wakes the API once per visit (see lib/warmup.ts). */
export default function BackendWarmup() {
  useEffect(() => {
    warmBackend()
  }, [])
  return null
}
