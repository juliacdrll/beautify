import { useState, type FormEvent } from 'react'
import { AppShell } from '../components/AppShell'
import { Button, Card, Feedback, inputClass } from '../components/ui'
import { useStore } from '../lib/store'
import { WEEKDAYS, type Business, type DaySchedule, type Schedule, type Weekday } from '../lib/types'

export function PreferenciasPage() {
  const { business, updateBusiness } = useStore()
  if (!business) return null
  return <PreferenciasForm key={business.id} business={business} onSave={updateBusiness} />
}

function PreferenciasForm({ business, onSave }: { business: Business; onSave: (patch: Partial<Business>) => void }) {
  const [schedule, setSchedule] = useState<Schedule>(business.schedule)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const setDay = (key: Weekday, patch: Partial<DaySchedule>) =>
    setSchedule((s) => ({ ...s, [key]: { ...s[key], ...patch } }))

  const save = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!Object.values(schedule).some((d) => d.open)) return setError('Deixe pelo menos um dia aberto.')
    for (const { key, label } of WEEKDAYS) {
      const d = schedule[key]
      if (!d.open) continue
      if (!d.start || !d.end || d.start >= d.end) return setError(`${label}: o horário de término precisa ser depois do início.`)
      if (d.breakStart && d.breakEnd && (d.breakStart >= d.breakEnd || d.breakStart < d.start || d.breakEnd > d.end)) {
        return setError(`${label}: o intervalo precisa estar dentro do expediente.`)
      }
    }
    onSave({ schedule })
    setOk('Horários salvos. A agenda já usa a nova configuração.')
    setTimeout(() => setOk(''), 3000)
  }

  return (
    <AppShell title="Preferências" subtitle="Horários de atendimento">
      <Card className="max-w-3xl">
        <form onSubmit={save} className="space-y-5" noValidate>
          <div>
            <h2 className="text-base">Horários de atendimento</h2>
            <p className="text-sm text-ink/60">A agenda e o catálogo público respeitam essas regras.</p>
          </div>
          <ul className="divide-y divide-blush rounded-lg border border-blush bg-white">
            {WEEKDAYS.map(({ key, label }) => {
              const d = schedule[key]
              return (
                <li key={key} className="grid gap-3 px-4 py-3 sm:grid-cols-[150px_1fr] sm:items-center">
                  <label className="flex items-center gap-2 text-sm font-medium text-ink">
                    <input type="checkbox" className="size-4 accent-rose" checked={d.open} onChange={(e) => setDay(key, { open: e.target.checked })} />
                    {label}
                  </label>
                  {d.open ? (
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <input aria-label={`${label}: início`} type="time" className={`${inputClass} w-auto`} value={d.start} onChange={(e) => setDay(key, { start: e.target.value })} />
                      <span className="text-ink/50">até</span>
                      <input aria-label={`${label}: fim`} type="time" className={`${inputClass} w-auto`} value={d.end} onChange={(e) => setDay(key, { end: e.target.value })} />
                      <span className="ml-2 text-ink/50">intervalo</span>
                      <input aria-label={`${label}: início do intervalo`} type="time" className={`${inputClass} w-auto`} value={d.breakStart} onChange={(e) => setDay(key, { breakStart: e.target.value })} />
                      <span className="text-ink/50">–</span>
                      <input aria-label={`${label}: fim do intervalo`} type="time" className={`${inputClass} w-auto`} value={d.breakEnd} onChange={(e) => setDay(key, { breakEnd: e.target.value })} />
                    </div>
                  ) : (
                    <p className="text-sm text-ink/50">Folga</p>
                  )}
                </li>
              )
            })}
          </ul>

          {error && <Feedback tone="error">{error}</Feedback>}
          {ok && <Feedback tone="success">{ok}</Feedback>}
          <div className="flex justify-end border-t border-blush pt-5">
            <Button type="submit">Salvar horários</Button>
          </div>
        </form>
      </Card>
    </AppShell>
  )
}
