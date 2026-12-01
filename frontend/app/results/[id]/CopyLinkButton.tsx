'use client'
import { useState } from 'react'
import { useLanguage } from '@/lib/LanguageContext'

/** Copies the canonical result link (without any #section). */
export default function CopyLinkButton({ id }: { id: string }) {
  const [copied, setCopied] = useState(false)
  const { t } = useLanguage()

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/results/${encodeURIComponent(id)}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard blocked: the address bar still has the link */
    }
  }

  return (
    <button type="button" className="k-btn k-btn-secondary" onClick={handleCopy} aria-live="polite">
      {copied ? `✓ ${t.results.copied}` : t.results.copyLink}
    </button>
  )
}
