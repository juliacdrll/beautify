import { useState, type FormEvent } from 'react'
import { Button, Feedback, Field, inputClass } from './ui'
import { WEEKDAYS, type Client, type Weekday } from '../lib/types'
import type { ClientInput, Result } from '../lib/store'

const PERIODS: { value: Client['preferredPeriod']; label: string }[] = [
  { value: '', label: 'Sem preferência' },
  { value: 'manha', label: 'Manhã' },
  { value: 'tarde', label: 'Tarde' },
  { value: 'noite', label: 'Noite' },
]

export function ClientForm({ initial, onSave, onCancel, submitLabel = 'Salvar' }: { initial?: Client; onSave: (input: ClientInput) => Result; onCancel?: () => void; submitLabel?: string }) {
  const [form, setForm] = useState({
    name: initial?.name ?? '',
    phone: initial?.phone ?? '',
    email: initial?.email ?? '',
    birthDate: initial?.birthDate ?? '',
    notes: initial?.notes ?? '',
    preferredDays: initial?.preferredDays ?? ([] as Weekday[]),
    preferredPeriod: initial?.preferredPeriod ?? ('' as Client['preferredPeriod']),
    contactConsent: initial?.contactConsent ?? false,
  })
  const [error, setError] = useState('')

  const toggleDay = (d: Weekday) =>
    setForm((f) => ({ ...f, preferredDays: f.preferredDays.includes(d) ? f.preferredDays.filter((x) => x !== d) : [...f.preferredDays, d] }))

  function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const res = onSave(form)
    if (!res.ok) setError(res.error)
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" htmlFor="cf-name">
          <input id="cf-name" className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Telefone" htmlFor="cf-phone" hint="Com DDD.">
          <input id="cf-phone" inputMode="tel" className={inputClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
        <Field label="E-mail" htmlFor="cf-email">
          <input id="cf-email" type="email" className={inputClass} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Data de nascimento" htmlFor="cf-birth">
          <input id="cf-birth" type="date" className={inputClass} value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
        </Field>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium text-ink">Dias preferidos</legend>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map(({ key, label }) => {
            const on = form.preferredDays.includes(key)
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                onClick={() => toggleDay(key)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${on ? 'border-rose bg-blush-light text-wine' : 'border-blush bg-white text-ink/70 hover:border-rose/50'}`}
              >
                {label.slice(0, 3)}
              </button>
            )
          })}
        </div>
      </fieldset>

      <Field label="Período preferido" htmlFor="cf-period">
        <select id="cf-period" className={inputClass} value={form.preferredPeriod} onChange={(e) => setForm({ ...form, preferredPeriod: e.target.value as Client['preferredPeriod'] })}>
          {PERIODS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Anotações privadas" htmlFor="cf-notes" hint="Visíveis somente para você.">
        <textarea id="cf-notes" rows={3} className={inputClass} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      </Field>

      <label className="flex items-start gap-2 text-sm text-ink">
        <input type="checkbox" className="mt-1 size-4 accent-rose" checked={form.contactConsent} onChange={(e) => setForm({ ...form, contactConsent: e.target.checked })} />
        <span>A cliente autorizou o contato por WhatsApp e e-mail para lembretes e comunicações do próprio atendimento.</span>
      </label>

      {error && <Feedback tone="error">{error}</Feedback>}

      <div className="flex justify-end gap-3 border-t border-blush pt-5">
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button type="submit">{submitLabel}</Button>
      </div>
    </form>
  )
}
