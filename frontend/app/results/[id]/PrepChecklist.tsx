'use client'

import { useEffect, useState } from 'react'
import { useLanguage } from '@/lib/LanguageContext'
import { readProgressToken } from '@/lib/progressToken'
import type { PrepTask } from '@/lib/journey'

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

const TAG = { done: 'k-tag-met', in_progress: 'k-tag-progress', todo: 'k-tag-unconfirmed' } as const

/**
 * What training companies look at before an interview. Profile-driven items are
 * read-only ("from your answers"); manual items can be ticked with the progress
 * token. In demo mode ticks stay on the page.
 */
export default function PrepChecklist({ diagnosticId, tasks, demo = false }: {
  diagnosticId: string
  tasks: PrepTask[]
  demo?: boolean
}) {
  const { t } = useLanguage()
  const j = t.journey
  const [items, setItems] = useState(tasks)
  const [token, setToken] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    setToken(readProgressToken(diagnosticId))
  }, [diagnosticId])

  const canTick = demo || Boolean(token)
  const doneCount = items.filter((i) => i.status === 'done').length

  async function toggle(key: PrepTask['key']) {
    const previous = items
    const next = items.map((i) => (i.key === key ? { ...i, status: i.status === 'done' ? 'todo' : 'done' } as PrepTask : i))
    setItems(next)
    setError(false)
    if (demo) return
    setSaving(true)
    try {
      const completed = next.filter((i) => i.manual && i.status === 'done').map((i) => i.key)
      const res = await fetch(`${API_URL}/api/diagnostic/${encodeURIComponent(diagnosticId)}/progress`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ completed_tasks: completed }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
    } catch {
      setItems(previous)
      setError(true)
    } finally {
      setSaving(false)
    }
  }

  function level(code?: string) {
    return !code || code === 'none' ? j.levelNone : code
  }

  function copy(task: PrepTask): { title: string; body: string } {
    if (task.key === 'german_level') {
      const fill = (s: string) => s.replace('{current}', level(task.current)).replace(/\{target\}/g, task.target ?? 'B1')
      return { title: fill(j.t_german_level), body: fill(j[`t_german_level_${task.status}`]) }
    }
    return { title: j[`t_${task.key}`], body: j[`t_${task.key}_body`] }
  }

  return (
    <section aria-labelledby="prep-title" id="prepare" className="scroll-mt-24">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="prep-title" className="k-display m-0 text-[32px] md:text-[40px]" style={{ lineHeight: 1 }}>
          {j.prepTitle}
        </h2>
        <p className="k-muted m-0 font-bold" aria-live="polite">{doneCount} / {items.length}</p>
      </div>
      <p className="k-muted m-0 mb-6 max-w-[44em]">{j.prepSub}</p>

      <ul className="m-0 grid list-none gap-0 p-0" aria-busy={saving}>
        {items.map((task) => {
          const { title, body } = copy(task)
          const id = `task-${task.key}`
          return (
            <li key={task.key} className="grid grid-cols-[auto_1fr] items-start gap-4 py-4"
              style={{ borderTop: '1px solid var(--k-hairline)' }}>
              <div className="pt-0.5">
                {task.manual ? (
                  <input id={id} type="checkbox" className="h-6 w-6" style={{ accentColor: 'var(--k-ink)' }}
                    checked={task.status === 'done'} disabled={!canTick || saving}
                    aria-describedby={`${id}-body`} onChange={() => toggle(task.key)} />
                ) : (
                  <span aria-hidden="true" className="inline-block h-6 w-6 rounded"
                    style={{ border: '2px dashed var(--k-hairline)', background: task.status === 'done' ? '#DDF1E5' : 'transparent' }} />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {task.manual
                    ? <label htmlFor={id} className="cursor-pointer font-bold">{title}</label>
                    : <span className="font-bold">{title}</span>}
                  <span className={`k-tag ${TAG[task.status]}`}>{j[`status_${task.status}`]}</span>
                  {!task.manual && <span className="k-muted text-[14px]">{j.fromAnswers}</span>}
                </div>
                <p id={`${id}-body`} className="k-muted m-0 mt-1 max-w-[44em] text-[16px]">{body}</p>
              </div>
            </li>
          )
        })}
      </ul>
      {!canTick && items.some((i) => i.manual) && <p className="k-muted m-0 mt-2 text-[16px]">{j.tickNoToken}</p>}
      {error && <p className="m-0 mt-2" role="alert" style={{ color: '#B4471A' }}>{j.tickError}</p>}
    </section>
  )
}
