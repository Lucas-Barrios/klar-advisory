'use client'

// Document text with [placeholders] the candidate can fill in place.
import { useState } from 'react'

// ─── Inline-editable placeholder ─────────────────────────────────────────────

export function EditablePlaceholder({
  inner,
  facts,
  setFacts,
}: {
  inner: string
  facts: Record<string, string>
  setFacts: React.Dispatch<React.SetStateAction<Record<string, string>>>
}) {
  const [editing, setEditing] = useState(false)
  const value = facts[inner] ?? ''
  const filled = value.trim().length > 0

  if (editing) {
    return (
      <input
        autoFocus
        type="text"
        value={value}
        onChange={(e) => setFacts((f) => ({ ...f, [inner]: e.target.value }))}
        onBlur={() => setEditing(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') setEditing(false)
        }}
        style={{
          font: 'inherit',
          fontSize: 'inherit',
          fontWeight: 'inherit',
          color: 'var(--accent)',
          background: 'transparent',
          border: 'none',
          borderBottom: '1.5px solid var(--accent)',
          outline: 'none',
          padding: '0 2px',
          minWidth: `${Math.max((value.length || inner.length) + 4, 6)}ch`,
          display: 'inline',
          verticalAlign: 'baseline',
        }}
      />
    )
  }

  return (
    <span
      onClick={() => setEditing(true)}
      title={`Click to fill in: ${inner}`}
      style={{
        background: filled ? 'rgba(255,194,14,0.1)' : 'rgba(245,158,87,0.15)',
        color: filled ? 'var(--accent)' : 'var(--amber)',
        padding: '0 3px',
        borderRadius: 3,
        fontWeight: 500,
        cursor: 'pointer',
        borderBottom: filled ? '1.5px solid var(--accent)' : 'none',
        whiteSpace: 'nowrap',
      }}
    >
      {filled ? value : `[${inner}]`}
    </span>
  )
}

// ─── Placeholder highlighting ─────────────────────────────────────────────────

export function HighlightedText({
  text,
  facts,
  setFacts,
}: {
  text: string
  facts: Record<string, string>
  setFacts: React.Dispatch<React.SetStateAction<Record<string, string>>>
}) {
  const parts = text.split(/(\[[^\]]*\])/g)
  return (
    <>
      {parts.map((part, i) =>
        /^\[[^\]]*\]$/.test(part) ? (
          <EditablePlaceholder key={i} inner={part.slice(1, -1)} facts={facts} setFacts={setFacts} />
        ) : (
          part
        ),
      )}
    </>
  )
}
