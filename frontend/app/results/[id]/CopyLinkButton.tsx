'use client'
import { useState } from 'react'
import { useLanguage } from '@/lib/LanguageContext'
import { Link as LinkIcon } from 'lucide-react'

export default function CopyLinkButton() {
  const [copied, setCopied] = useState(false)
  const { t } = useLanguage()

  const handleCopy = async () => {
    const url = window.location.href
    await navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button
      onClick={handleCopy}
      style={{
        marginTop: '16px',
        background: 'rgba(255,255,255,0.04)',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 4,
        padding: '8px 20px',
        fontSize: '13px',
        color: copied ? 'var(--accent)' : 'var(--text2)',
        cursor: 'pointer',
        transition: 'all 0.2s',
      }}
    >
      {copied ? (
        `✓ ${t.results.copied}`
      ) : (
        <>
          <LinkIcon size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '6px' }} />
          {t.results.copyLink}
        </>
      )}
    </button>
  )
}
