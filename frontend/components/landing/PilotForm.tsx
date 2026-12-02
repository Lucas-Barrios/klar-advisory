'use client'
import { FormEvent, useState } from 'react'
import { PILOT_CALL_URL, type LandingCopy } from '@/lib/landingCopy'

export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? 'hello@klaradvisory.de'

type Fields = { company: string; name: string; email: string; field: string; places: string }
type Errors = Partial<Record<'company' | 'name' | 'email', string>>

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Employer pilot request. There is no lead endpoint yet, so a valid form opens a
 * pre-filled email to Klar. The success state says exactly that.
 */
export default function PilotForm({ copy }: { copy: LandingCopy['pilot'] }) {
  const [form, setForm] = useState<Fields>({
    company: '',
    name: '',
    email: '',
    field: copy.fields[0][0],
    places: copy.placesOptions[0][0],
  })
  const [errors, setErrors] = useState<Errors>({})
  const [sent, setSent] = useState(false)

  const set = (key: keyof Fields) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((er) => ({ ...er, [key]: undefined }))
  }

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const er: Errors = {}
    if (!form.company.trim()) er.company = copy.errCompany
    if (!form.name.trim()) er.name = copy.errName
    if (!EMAIL_RE.test(form.email.trim())) er.email = copy.errEmail
    setErrors(er)
    const firstBad = (['company', 'name', 'email'] as const).find((k) => er[k])
    if (firstBad) {
      document.getElementById(`pilot-${firstBad}`)?.focus()
      return
    }
    const fieldLabel = copy.fields.find(([v]) => v === form.field)?.[1] ?? form.field
    const subject = `Klar pilot: ${form.company.trim()}`
    const body = [
      `Company: ${form.company.trim()}`,
      `Name: ${form.name.trim()}`,
      `Email: ${form.email.trim()}`,
      `Field: ${fieldLabel}`,
      `Places to fill: ${form.places}`,
    ].join('\n')
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    setSent(true)
  }

  const fill = (s: string) =>
    s.replace('{to}', CONTACT_EMAIL).replace('{email}', form.email.trim()).replace('{company}', form.company.trim())

  if (sent) {
    return (
      <div role="status" className="rounded-xl p-7" style={{ border: '2px solid var(--k-go-dark)' }}>
        <p className="k-display m-0" style={{ fontSize: 40, lineHeight: 1 }}>
          {copy.successTitle}
        </p>
        <p className="m-0 mt-3" style={{ color: 'var(--text-soft)' }}>
          {fill(copy.successBody)}
        </p>
        <p className="m-0 mt-2 k-muted" style={{ fontSize: 16 }}>
          {fill(copy.successFallback).split(CONTACT_EMAIL)[0]}
          <a className="k-link" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
          {fill(copy.successFallback).split(CONTACT_EMAIL)[1]}
        </p>
        <a className="k-btn k-btn-secondary mt-5" href={PILOT_CALL_URL} target="_blank" rel="noopener noreferrer">
          {copy.callCta}
        </a>
      </div>
    )
  }

  const text = (key: 'company' | 'name' | 'email', label: string, type: string, autoComplete: string) => (
    <div className="k-field">
      <label htmlFor={`pilot-${key}`}>{label}</label>
      <input
        id={`pilot-${key}`}
        type={type}
        autoComplete={autoComplete}
        value={form[key]}
        onChange={set(key)}
        aria-invalid={errors[key] ? true : undefined}
        aria-describedby={errors[key] ? `pilot-${key}-error` : undefined}
      />
      {errors[key] && (
        <p id={`pilot-${key}-error`} className="k-error">
          {errors[key]}
        </p>
      )}
    </div>
  )

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        {text('company', copy.company, 'text', 'organization')}
        {text('name', copy.name, 'text', 'name')}
      </div>
      {text('email', copy.email, 'email', 'email')}
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="k-field">
          <label htmlFor="pilot-field">{copy.field}</label>
          <select id="pilot-field" value={form.field} onChange={set('field')}>
            {copy.fields.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="k-field">
          <label htmlFor="pilot-places">{copy.places}</label>
          <select id="pilot-places" value={form.places} onChange={set('places')}>
            {copy.placesOptions.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="submit" className="k-btn k-btn-primary">
          {copy.submit}
        </button>
        <span className="k-muted">
          {copy.callLead}{' '}
          <a className="k-link" href={PILOT_CALL_URL} target="_blank" rel="noopener noreferrer">
            {copy.callCta}
          </a>
        </span>
      </div>
    </form>
  )
}
