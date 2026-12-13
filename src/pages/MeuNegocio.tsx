import { useState, type FormEvent, type ReactNode } from 'react'
import { AppShell } from '../components/AppShell'
import { Button, Card, Feedback, Field, inputClass } from '../components/ui'
import { SPECIALTIES } from '../lib/specialties'
import { useStore } from '../lib/store'
import type { Business, Schedule, Weekday } from '../lib/types'

// Ordem da semana como a profissional lê no calendário: domingo primeiro
const DAYS: { key: Weekday; short: string; label: string }[] = [
  { key: 'dom', short: 'Dom', label: 'Domingo' },
  { key: 'seg', short: 'Seg', label: 'Segunda' },
  { key: 'ter', short: 'Ter', label: 'Terça' },
  { key: 'qua', short: 'Qua', label: 'Quarta' },
  { key: 'qui', short: 'Qui', label: 'Quinta' },
  { key: 'sex', short: 'Sex', label: 'Sexta' },
  { key: 'sab', short: 'Sáb', label: 'Sábado' },
]

export function MeuNegocioPage() {
  const { business, updateBusiness } = useStore()
  if (!business) return null
  return <MeuNegocioForm key={business.id} business={business} onSave={updateBusiness} />
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card className="rounded-2xl p-6 sm:p-7">
      <h2 className="text-lg font-semibold text-wine">{title}</h2>
      {description && <p className="mt-1 text-sm text-ink/60">{description}</p>}
      <div className="mt-5">{children}</div>
    </Card>
  )
}

function MeuNegocioForm({ business, onSave }: { business: Business; onSave: (patch: Partial<Business>) => void }) {
  const [form, setForm] = useState({
    name: business.name,
    description: business.description,
    city: business.city,
    address: business.address,
    phone: business.phone,
    homeService: business.homeService,
  })
  const [specialties, setSpecialties] = useState<string[]>(business.specialties)

  // Horário único para os dias abertos (o primeiro dia aberto serve de referência)
  const firstOpen = DAYS.map((d) => business.schedule[d.key]).find((d) => d.open) ?? business.schedule.seg
  const [openDays, setOpenDays] = useState<Weekday[]>(DAYS.filter((d) => business.schedule[d.key].open).map((d) => d.key))
  const [start, setStart] = useState(firstOpen.start || '09:00')
  const [end, setEnd] = useState(firstOpen.end || '18:00')

  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))
  const toggleSpecialty = (id: string) => setSpecialties((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const toggleDay = (key: Weekday) => setOpenDays((d) => (d.includes(key) ? d.filter((x) => x !== key) : [...d, key]))

  const save = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!form.name.trim()) return setError('Informe o nome comercial.')
    if (!form.city.trim()) return setError('Informe a cidade.')
    if (!form.address.trim() && !form.homeService) return setError('Informe o endereço ou marque atendimento em domicílio.')
    if (specialties.length === 0) return setError('Escolha pelo menos uma especialidade.')
    if (openDays.length === 0) return setError('Escolha pelo menos um dia de atendimento.')
    if (!start || !end || start >= end) return setError('O encerramento precisa ser depois do início.')

    // Aplica o mesmo expediente aos dias abertos; o intervalo de cada dia só fica se couber no novo horário
    const schedule = Object.fromEntries(
      DAYS.map(({ key }) => {
        const d = business.schedule[key]
        const keepBreak = d.breakStart && d.breakEnd && d.breakStart >= start && d.breakEnd <= end
        return [
          key,
          {
            ...d,
            open: openDays.includes(key),
            start,
            end,
            breakStart: keepBreak ? d.breakStart : '',
            breakEnd: keepBreak ? d.breakEnd : '',
          },
        ]
      }),
    ) as Schedule

    onSave({
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
      city: form.city.trim(),
      address: form.address.trim(),
      phone: form.phone.trim(),
      specialties,
      schedule,
    })
    setOk('Dados salvos. A agenda e o catálogo público já usam as novas informações.')
    setTimeout(() => setOk(''), 3000)
  }

  return (
    <AppShell title="Meu negócio" subtitle="Dados que aparecem para as clientes">
      <form onSubmit={save} className="grid max-w-2xl gap-5" noValidate>
        <Section title="Dados do negócio">
          <div className="grid gap-5">
            <Field label="Nome comercial" htmlFor="mn-name">
              <input id="mn-name" className={inputClass} value={form.name} onChange={(e) => set('name', e.target.value)} />
            </Field>
            <Field label="Sobre o negócio" htmlFor="mn-desc" hint="Aparece no topo do seu catálogo público.">
              <textarea id="mn-desc" rows={3} className={inputClass} value={form.description} onChange={(e) => set('description', e.target.value)} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Cidade" htmlFor="mn-city">
                <input id="mn-city" className={inputClass} value={form.city} onChange={(e) => set('city', e.target.value)} />
              </Field>
              <Field label="Telefone / WhatsApp" htmlFor="mn-phone">
                <input id="mn-phone" className={inputClass} inputMode="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
              </Field>
            </div>
            <Field label="Endereço" htmlFor="mn-address">
              <input id="mn-address" className={inputClass} value={form.address} onChange={(e) => set('address', e.target.value)} />
            </Field>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" className="size-4 accent-rose" checked={form.homeService} onChange={(e) => set('homeService', e.target.checked)} />
              Também atendo em domicílio
            </label>
            <Field label="Link da página pública" htmlFor="mn-slug" hint="O endereço não muda. Ele é definido no cadastro.">
              <input id="mn-slug" className={`${inputClass} bg-offwhite font-mono`} value={`/p/${business.slug}`} readOnly />
            </Field>
          </div>
        </Section>

        <Section title="Especialidades">
          <div role="group" aria-label="Especialidades" className="flex flex-wrap gap-2.5">
            {SPECIALTIES.map((s) => {
              const on = specialties.includes(s.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleSpecialty(s.id)}
                  className={`rounded-lg border px-4 py-2 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/30 ${
                    on ? 'border-rose bg-blush-light text-wine' : 'border-blush bg-white text-ink hover:border-rose/50'
                  }`}
                >
                  {s.label}
                </button>
              )
            })}
          </div>
        </Section>

        <Section title="Horários de atendimento">
          <div role="group" aria-label="Dias de atendimento" className="flex flex-wrap gap-2.5">
            {DAYS.map((d) => {
              const on = openDays.includes(d.key)
              return (
                <button
                  key={d.key}
                  type="button"
                  aria-pressed={on}
                  aria-label={d.label}
                  onClick={() => toggleDay(d.key)}
                  className={`min-w-[3.75rem] rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/30 ${
                    on ? 'border-rose bg-rose text-white hover:bg-rose/90' : 'border-blush bg-white text-ink hover:border-rose/50'
                  }`}
                >
                  {d.short}
                </button>
              )
            })}
          </div>
          <div className="mt-5 grid grid-cols-2 gap-4">
            <Field label="Início" htmlFor="mn-start">
              <input id="mn-start" type="time" className={`${inputClass} text-base`} value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field label="Encerramento" htmlFor="mn-end">
              <input id="mn-end" type="time" className={`${inputClass} text-base`} value={end} onChange={(e) => setEnd(e.target.value)} />
            </Field>
          </div>
          <p className="mt-3 text-xs text-ink/60">Para folgas e pausas pontuais, use “Bloquear” na agenda.</p>
        </Section>

        {error && <Feedback tone="error">{error}</Feedback>}
        {ok && <Feedback tone="success">{ok}</Feedback>}
        <div className="flex justify-end">
          <Button type="submit">Salvar alterações</Button>
        </div>
      </form>
    </AppShell>
  )
}
