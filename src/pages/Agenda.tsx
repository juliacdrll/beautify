import { useMemo, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, Ban, Plus, X } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Modal } from '../components/Modal'
import { Badge, Button, Card, DangerButton, EmptyState, Feedback, Field, GhostButton, IconButton, inputClass } from '../components/ui'
import { addDays, toISO, todayISO } from '../lib/db'
import { formatBRL } from '../lib/metrics'
import { allowedActions, availableSlots, formatDateBR, occupies, STATUS_LABEL, weekdayKey } from '../lib/scheduling'
import { fieldsForSpecialty } from '../lib/technical'
import { useStore, type AppointmentAction } from '../lib/store'
import { WEEKDAYS, type Appointment, type AppointmentStatus, type Block, type Payment, type Service } from '../lib/types'

type View = 'dia' | 'semana' | 'mes'

const TONE: Record<AppointmentStatus, 'neutral' | 'rose' | 'wine' | 'success'> = {
  pendente: 'neutral',
  confirmado: 'rose',
  concluido: 'success',
  cancelado_cliente: 'neutral',
  cancelado_profissional: 'neutral',
  reagendado: 'wine',
  nao_compareceu: 'neutral',
}

const weekStart = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  const dow = new Date(y, m - 1, d).getDay()
  return addDays(iso, -((dow + 6) % 7))
}

const monthLabel = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
}

export function AgendaPage() {
  const { db, business } = useStore()
  const [view, setView] = useState<View>('semana')
  const [cursor, setCursor] = useState(todayISO())
  const [serviceFilter, setServiceFilter] = useState('')
  // Guarda só o id: o diálogo sempre lê o registro atual do store
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = db.appointments.find((a) => a.id === selectedId) ?? null
  const setSelected = (a: Appointment | null) => setSelectedId(a?.id ?? null)
  const [newOpen, setNewOpen] = useState<{ date: string; time?: string } | null>(null)
  const [blockOpen, setBlockOpen] = useState(false)

  const appointments = useMemo(
    () => db.appointments.filter((a) => a.businessId === business?.id && (!serviceFilter || a.serviceId === serviceFilter)),
    [db.appointments, business?.id, serviceFilter],
  )
  const blocks = useMemo(() => db.blocks.filter((b) => b.businessId === business?.id), [db.blocks, business?.id])

  if (!business) return null

  const clientName = (id: string) => db.clients.find((c) => c.id === id)?.name ?? 'Cliente'
  const serviceName = (id: string) => business.services.find((s) => s.id === id)?.name ?? 'Serviço removido'

  const goto = (delta: number) => {
    if (view === 'dia') setCursor(addDays(cursor, delta))
    else if (view === 'semana') setCursor(addDays(cursor, delta * 7))
    else {
      const [y, m, d] = cursor.split('-').map(Number)
      setCursor(toISO(new Date(y, m - 1 + delta, Math.min(d, 28))))
    }
  }

  const rangeLabel =
    view === 'dia'
      ? formatDateBR(cursor)
      : view === 'semana'
        ? `${formatDateBR(weekStart(cursor))} – ${formatDateBR(addDays(weekStart(cursor), 6))}`
        : monthLabel(cursor)

  // Versão curta para o celular (07/12 – 13/12), sem o ano
  const dm = (iso: string) => iso.split('-').slice(1).reverse().join('/')
  const shortRangeLabel = view === 'semana' ? `${dm(weekStart(cursor))} – ${dm(addDays(weekStart(cursor), 6))}` : view === 'dia' ? dm(cursor) : rangeLabel

  const dayItems = (date: string) => ({
    appts: appointments.filter((a) => a.date === date).sort((a, b) => a.time.localeCompare(b.time)),
    blocks: blocks.filter((b) => b.date === date).sort((a, b) => a.start.localeCompare(b.start)),
  })

  return (
    <AppShell
      title="Agenda"
      actions={
        <>
          <GhostButton onClick={() => setBlockOpen(true)} icon={<Ban className="size-4" aria-hidden />}>
            Bloquear horário
          </GhostButton>
          <Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setNewOpen({ date: cursor })}>
            Novo agendamento
          </Button>
        </>
      }
    >
      <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-2">
          <IconButton label="Anterior" onClick={() => goto(-1)} icon={<ChevronLeft className="size-5" aria-hidden />} />
          <p aria-live="polite" className="min-w-0 flex-1 truncate text-center font-display text-base font-semibold text-wine first-letter:uppercase xl:order-last xl:ml-2 xl:flex-none xl:text-left">
            <span className="sm:hidden">{shortRangeLabel}</span>
            <span className="hidden sm:inline">{rangeLabel}</span>
          </p>
          <IconButton label="Próximo" onClick={() => goto(1)} icon={<ChevronRight className="size-5" aria-hidden />} />
          <Button variant="secondary" size="sm" onClick={() => setCursor(todayISO())}>
            Hoje
          </Button>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div role="group" aria-label="Visualização" className="grid grid-cols-3 rounded-lg border border-blush bg-white p-1 sm:inline-grid">
            {(['dia', 'semana', 'mes'] as View[]).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`rounded-md px-3 py-1.5 text-sm transition-colors ${view === v ? 'bg-wine text-blush-light' : 'text-ink/70 hover:text-wine'}`}
              >
                {v === 'mes' ? 'Mês' : v === 'semana' ? 'Semana' : 'Dia'}
              </button>
            ))}
          </div>
          <select aria-label="Filtrar por serviço" className={`${inputClass} w-full sm:w-auto sm:min-w-48`} value={serviceFilter} onChange={(e) => setServiceFilter(e.target.value)}>
            <option value="">Todos os serviços</option>
            {business.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {business.services.length === 0 && (
        <div className="mb-5">
          <Feedback tone="error">Cadastre pelo menos um serviço em “Serviços” para criar agendamentos.</Feedback>
        </div>
      )}

      {view === 'dia' && (
        <DayView
          date={cursor}
          items={dayItems(cursor)}
          clientName={clientName}
          serviceName={serviceName}
          onSelect={setSelected}
          onFree={(time) => setNewOpen({ date: cursor, time })}
          slotsFor={(svc) => (svc ? availableSlots({ business, appointments: db.appointments, blocks: db.blocks }, svc, cursor) : [])}
          service={business.services.find((s) => s.id === serviceFilter)}
        />
      )}

      {view === 'semana' && (
        <>
          {/* Celular e tablet: faixa com os 7 dias e, embaixo, a lista do dia escolhido */}
          <div className="xl:hidden">
            <div role="group" aria-label="Dias da semana" className="mb-4 grid grid-cols-7 gap-1 sm:gap-2">
              {Array.from({ length: 7 }, (_, i) => addDays(weekStart(cursor), i)).map((date) => {
                const count = dayItems(date).appts.filter(occupies).length
                const on = date === cursor
                const isToday = date === todayISO()
                return (
                  <button
                    key={date}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${formatDateBR(date)}: ${count} ${count === 1 ? 'atendimento' : 'atendimentos'}`}
                    onClick={() => setCursor(date)}
                    className={`flex flex-col items-center gap-0.5 rounded-xl border py-2 transition-colors ${on ? 'border-wine bg-wine text-blush-light' : 'border-blush bg-white text-ink hover:border-rose/50'}`}
                  >
                    <span className={`text-[10px] font-semibold uppercase tracking-wide ${on ? 'text-blush/80' : 'text-ink/60'}`}>{WEEKDAYS.find((w) => w.key === weekdayKey(date))?.label.slice(0, 3)}</span>
                    <span className={`font-display text-base font-semibold ${!on && isToday ? 'text-rose' : ''}`}>{Number(date.slice(8))}</span>
                    <span className={`grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-semibold tabular-nums ${count ? (on ? 'bg-rose text-white' : 'bg-blush-light text-wine') : 'opacity-0'}`}>{count}</span>
                  </button>
                )
              })}
            </div>
            <SelectedDay date={cursor} items={dayItems(cursor)} closed={!business.schedule[weekdayKey(cursor)].open} clientName={clientName} serviceName={serviceName} onSelect={setSelected} onNew={() => setNewOpen({ date: cursor })} onOpenDay={() => setView('dia')} />
          </div>

          <div className="hidden gap-3 xl:grid xl:grid-cols-7">
          {Array.from({ length: 7 }, (_, i) => addDays(weekStart(cursor), i)).map((date) => {
            const items = dayItems(date)
            const [, , dd] = date.split('-')
            const dayKey = weekdayKey(date)
            const open = business.schedule[dayKey].open
            return (
              <Card key={date} className={`p-3 min-h-40 ${date === todayISO() ? 'ring-2 ring-rose/40' : ''}`}>
                <button type="button" onClick={() => { setCursor(date); setView('dia') }} className="mb-2 flex w-full items-baseline justify-between text-left">
                  <span className="text-xs font-semibold uppercase tracking-wide text-ink/60">{WEEKDAYS.find((w) => w.key === dayKey)?.label.slice(0, 3)}</span>
                  <span className="font-display text-lg font-semibold text-wine">{dd}</span>
                </button>
                {!open && <p className="mb-2 text-xs text-ink/50">Folga</p>}
                {open && items.appts.length === 0 && items.blocks.length === 0 && (
                  <button type="button" onClick={() => setNewOpen({ date })} className="w-full rounded-md border border-dashed border-blush px-2 py-1.5 text-left text-xs text-ink/50 transition-colors hover:border-rose/50 hover:text-rose">
                    Livre · agendar
                  </button>
                )}
                <ul className="space-y-1.5">
                  {items.appts.map((a) => (
                    <li key={a.id}>
                      <button type="button" onClick={() => setSelected(a)} className="w-full rounded-md border border-blush bg-white px-2 py-1.5 text-left text-xs transition-colors hover:border-rose/50">
                        <span className="font-semibold text-wine">{a.time}</span> <span className="block truncate text-ink">{clientName(a.clientId)}</span>
                        <span className="mt-0.5 block"><Badge tone={TONE[a.status]}>{STATUS_LABEL[a.status]}</Badge></span>
                      </button>
                    </li>
                  ))}
                  {items.blocks.map((b) => (
                    <li key={b.id} className="rounded-md bg-offwhite px-2 py-1.5 text-xs text-ink/70">
                      <Ban className="mr-1 inline size-3" aria-hidden /> {b.start}–{b.end} {b.reason || 'Bloqueado'}
                    </li>
                  ))}
                </ul>
              </Card>
            )
          })}
        </div>
        </>
      )}

      {view === 'mes' && (
        <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
          <MonthView cursor={cursor} appointments={appointments} blocks={blocks} onDay={setCursor} />
          <SelectedDay date={cursor} items={dayItems(cursor)} closed={!business.schedule[weekdayKey(cursor)].open} clientName={clientName} serviceName={serviceName} onSelect={setSelected} onNew={() => setNewOpen({ date: cursor })} onOpenDay={() => setView('dia')} />
        </div>
      )}

      {selected && (
        <AppointmentModal
          key={selected.id}
          appointment={selected}
          onClose={() => setSelected(null)}
          clientName={clientName}
          serviceName={serviceName}
        />
      )}

      {newOpen && <NewAppointmentModal key={`${newOpen.date}-${newOpen.time ?? ''}`} initial={newOpen} onClose={() => setNewOpen(null)} />}

      {blockOpen && <BlockModal onClose={() => setBlockOpen(false)} date={cursor} />}
    </AppShell>
  )
}

function DayView({
  date,
  items,
  clientName,
  serviceName,
  onSelect,
  onFree,
  slotsFor,
  service,
}: {
  date: string
  items: { appts: Appointment[]; blocks: Block[] }
  clientName: (id: string) => string
  serviceName: (id: string) => string
  onSelect: (a: Appointment) => void
  onFree: (time: string) => void
  slotsFor: (s: Service | undefined) => string[]
  service: Service | undefined
}) {
  const { business, removeBlock } = useStore()
  const free = slotsFor(service)
  const hasNothing = items.appts.length === 0 && items.blocks.length === 0
  const dayKey = weekdayKey(date)
  const day = business!.schedule[dayKey]
  return (
    <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
      <Card>
        <h2 className="mb-4 text-base">
          {day.open ? `Atendimento das ${day.start} às ${day.end}` : 'Dia de folga'}
        </h2>
        {hasNothing ? (
          <EmptyState title="Dia sem compromissos" description="Crie um agendamento ou bloqueie um horário." />
        ) : (
          <ul className="divide-y divide-blush">
            {[...items.appts.map((a) => ({ key: a.id, time: a.time, node: a })), ...items.blocks.map((b) => ({ key: b.id, time: b.start, node: b }))]
              .sort((x, y) => x.time.localeCompare(y.time))
              .map(({ key, node }) =>
                'serviceId' in node ? (
                  <li key={key}>
                    <button type="button" onClick={() => onSelect(node)} className="grid w-full grid-cols-[52px_1fr_auto] items-center gap-3 py-3 text-left hover:bg-blush-light/50 sm:grid-cols-[64px_1fr_auto] sm:gap-4">
                      <span className="font-display text-sm font-semibold text-wine">{node.time}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{clientName(node.clientId)}</span>
                        <span className="block truncate text-xs text-ink/60">
                          {serviceName(node.serviceId)} · {node.duration} min · {formatBRL(node.price)}
                        </span>
                      </span>
                      <Badge tone={TONE[node.status]}>{STATUS_LABEL[node.status]}</Badge>
                    </button>
                  </li>
                ) : (
                  <li key={key} className="flex items-center gap-4 py-3">
                    <span className="w-[52px] shrink-0 font-display text-sm font-semibold text-ink/60 sm:w-16">{node.start}</span>
                    <span className="flex-1 text-sm text-ink/80">
                      <Ban className="mr-1 inline size-4" aria-hidden /> Bloqueado até {node.end}
                      {node.reason ? ` · ${node.reason}` : ''}
                    </span>
                    <IconButton label="Remover bloqueio" onClick={() => removeBlock(node.id)} icon={<X className="size-4" aria-hidden />} />
                  </li>
                ),
              )}
          </ul>
        )}
      </Card>

      <Card>
        <h2 className="mb-1 text-base">Horários livres</h2>
        <p className="mb-4 text-xs text-ink/60">
          {service ? `Para ${service.name} (${service.duration} min)` : 'Escolha um serviço no filtro para ver os horários livres.'}
        </p>
        {service && free.length === 0 && <p className="text-sm text-ink/60">Nenhum horário livre para este serviço nesta data.</p>}
        <div className="flex flex-wrap gap-2">
          {free.map((t) => (
            <button key={t} type="button" onClick={() => onFree(t)} className="rounded-lg border border-blush bg-white px-3 py-1.5 text-sm text-wine transition-colors hover:border-rose hover:bg-blush-light">
              {t}
            </button>
          ))}
        </div>
      </Card>
    </div>
  )
}

function MonthView({ cursor, appointments, blocks, onDay }: { cursor: string; appointments: Appointment[]; blocks: Block[]; onDay: (d: string) => void }) {
  const [y, m] = cursor.split('-').map(Number)
  const first = `${y}-${String(m).padStart(2, '0')}-01`
  const start = weekStart(first)
  // 5 ou 6 semanas, conforme o mês (sem linha sobrando no fim)
  const lastDay = new Date(y, m, 0).getDate()
  const weeks = Math.ceil((Number(first.slice(8)) - 1 + lastDay + ((new Date(y, m - 1, 1).getDay() + 6) % 7)) / 7)
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i))
  const today = todayISO()
  return (
    <div>
      <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-ink/60 sm:mb-2 sm:gap-2 sm:text-left sm:text-xs">
        {WEEKDAYS.map((w) => (
          <span key={w.key} className="sm:px-2">{w.label.slice(0, 3)}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {cells.map((date) => {
          const inMonth = date.slice(0, 7) === `${y}-${String(m).padStart(2, '0')}`
          const count = appointments.filter((a) => a.date === date && occupies(a)).length
          const bl = blocks.filter((b) => b.date === date).length
          const on = date === cursor
          const isToday = date === today
          return (
            <button
              key={date}
              type="button"
              aria-pressed={on}
              aria-label={`${formatDateBR(date)}: ${count} ${count === 1 ? 'atendimento' : 'atendimentos'}${bl ? `, ${bl} bloqueio(s)` : ''}`}
              onClick={() => onDay(date)}
              className={`flex aspect-square min-w-0 flex-col items-center rounded-lg border p-1 transition-colors sm:aspect-auto sm:min-h-24 sm:items-start sm:p-2 ${
                on ? 'border-rose bg-blush-light ring-1 ring-rose' : inMonth ? 'border-blush bg-white hover:border-rose/50' : 'border-transparent bg-offwhite/60 text-ink/40'
              }`}
            >
              <span className={`grid size-7 place-items-center rounded-full text-sm font-medium ${isToday ? 'bg-rose text-white' : ''}`}>{Number(date.slice(8))}</span>
              {/* Celular: só um contador; telas maiores: texto completo */}
              <span className="mt-auto flex items-center gap-0.5 sm:hidden">
                {count > 0 && <span className="grid h-4 min-w-4 place-items-center rounded-full bg-wine px-1 text-[10px] font-semibold tabular-nums text-blush-light">{count}</span>}
                {bl > 0 && <span aria-hidden className="size-1.5 rounded-full bg-ink/40" />}
              </span>
              {count > 0 && <span className="mt-1 hidden w-full truncate text-xs text-wine sm:block">{count} {count === 1 ? 'atendimento' : 'atendimentos'}</span>}
              {bl > 0 && <span className="hidden w-full truncate text-xs text-ink/60 sm:block">{bl} {bl === 1 ? 'bloqueio' : 'bloqueios'}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Lista do dia escolhido (usada no mês e na semana do celular). */
function SelectedDay({
  date,
  items,
  closed,
  clientName,
  serviceName,
  onSelect,
  onNew,
  onOpenDay,
}: {
  date: string
  items: { appts: Appointment[]; blocks: Block[] }
  closed: boolean
  clientName: (id: string) => string
  serviceName: (id: string) => string
  onSelect: (a: Appointment) => void
  onNew: () => void
  onOpenDay: () => void
}) {
  const [y, m, d] = date.split('-').map(Number)
  const title = new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  const empty = items.appts.length === 0 && items.blocks.length === 0
  return (
    <Card className="p-4 xl:self-start">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="min-w-0 truncate text-base first-letter:uppercase">{title}</h2>
        <button type="button" onClick={onOpenDay} className="shrink-0 text-sm font-medium text-rose hover:underline">
          Ver dia
        </button>
      </div>
      {closed && <p className="mb-2 text-sm text-ink/60">Dia de folga.</p>}
      {empty ? (
        <button type="button" onClick={onNew} className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-blush px-3 py-4 text-sm text-ink/60 transition-colors hover:border-rose/50 hover:text-rose">
          <Plus className="size-4" aria-hidden /> Nenhum atendimento · agendar
        </button>
      ) : (
        <ul className="divide-y divide-blush">
          {items.appts.map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => onSelect(a)} className="grid w-full grid-cols-[48px_1fr_auto] items-center gap-3 py-2.5 text-left">
                <span className="font-display text-sm font-semibold text-wine">{a.time}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">{clientName(a.clientId)}</span>
                  <span className="block truncate text-xs text-ink/60">{serviceName(a.serviceId)}</span>
                </span>
                <Badge tone={TONE[a.status]}>{STATUS_LABEL[a.status]}</Badge>
              </button>
            </li>
          ))}
          {items.blocks.map((b) => (
            <li key={b.id} className="grid grid-cols-[48px_1fr] items-center gap-3 py-2.5 text-sm text-ink/70">
              <span className="font-display font-semibold text-ink/60">{b.start}</span>
              <span className="min-w-0 truncate">
                <Ban className="mr-1 inline size-3.5" aria-hidden /> Bloqueado até {b.end}
                {b.reason ? ` · ${b.reason}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function AppointmentModal({
  appointment,
  onClose,
  clientName,
  serviceName,
}: {
  appointment: Appointment | null
  onClose: () => void
  clientName: (id: string) => string
  serviceName: (id: string) => string
}) {
  const { business, db, applyAppointmentAction } = useStore()
  const [mode, setMode] = useState<null | 'cancelar_cliente' | 'cancelar_profissional' | 'reagendar' | 'concluir'>(null)
  const [reason, setReason] = useState('')
  const [newDate, setNewDate] = useState(todayISO())
  const [newTime, setNewTime] = useState('')
  const [technical, setTechnical] = useState<Record<string, string>>({})
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<Payment['method'] | ''>('pix')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  if (!appointment || !business) return null

  const a = appointment
  const svc = business.services.find((s) => s.id === a.serviceId)
  const actions = allowedActions(a.status)
  const fields = fieldsForSpecialty(svc?.category ?? '')
  const ctx = { business, appointments: db.appointments, blocks: db.blocks }
  const slots = svc && newDate ? availableSlots(ctx, svc, newDate, a.id) : []

  const run = (action: AppointmentAction, ok: string) => {
    setError('')
    const res = applyAppointmentAction(a.id, action)
    if (!res.ok) return setError(res.error)
    setMessage(ok)
    setMode(null)
    setReason('')
    if (action.type !== 'reagendar') setTimeout(() => setMessage(''), 2000)
    else onClose()
  }

  const submitAction = (e: FormEvent) => {
    e.preventDefault()
    if (mode === 'cancelar_cliente' || mode === 'cancelar_profissional') {
      if (!reason.trim()) return setError('Informe o motivo do cancelamento.')
      run({ type: mode, reason: reason.trim() }, 'Cancelamento registrado no histórico.')
    } else if (mode === 'reagendar') {
      if (!newTime) return setError('Escolha um horário disponível.')
      run({ type: 'reagendar', date: newDate, time: newTime, reason: reason.trim() }, 'Reagendado.')
    } else if (mode === 'concluir') {
      run({ type: 'concluir', technical, amount: Number(amount.replace(',', '.')) || 0, method }, 'Atendimento concluído.')
    }
  }

  const label = { cancelar_cliente: 'Cancelar pela cliente', cancelar_profissional: 'Cancelar pela profissional', reagendar: 'Reagendar', concluir: 'Concluir atendimento' } as const

  return (
    <Modal open title={clientName(a.clientId)} description={`${serviceName(a.serviceId)} · ${formatDateBR(a.date)} às ${a.time}`} onClose={onClose} width="max-w-xl">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={TONE[a.status]}>{STATUS_LABEL[a.status]}</Badge>
          <span className="text-sm text-ink/70">
            {a.duration} min{a.prepTime ? ` + ${a.prepTime} min de preparação` : ''} · {formatBRL(a.price)}
          </span>
        </div>

        {message && <Feedback tone="success">{message}</Feedback>}
        {error && <Feedback tone="error">{error}</Feedback>}

        {mode === null && actions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {actions.includes('confirmar') && <Button size="sm" onClick={() => run({ type: 'confirmar' }, 'Agendamento confirmado.')}>Confirmar</Button>}
            {actions.includes('concluir') && <Button size="sm" onClick={() => { setMode('concluir'); setAmount(String(a.price).replace('.', ',')) }}>Concluir</Button>}
            {actions.includes('reagendar') && <Button size="sm" variant="secondary" onClick={() => setMode('reagendar')}>Reagendar</Button>}
            {actions.includes('nao_compareceu') && <Button size="sm" variant="secondary" onClick={() => run({ type: 'nao_compareceu' }, 'Falta registrada.')}>Não compareceu</Button>}
            {actions.includes('cancelar_cliente') && <Button size="sm" variant="ghost" onClick={() => setMode('cancelar_cliente')}>Cancelar pela cliente</Button>}
            {actions.includes('cancelar_profissional') && <Button size="sm" variant="ghost" onClick={() => setMode('cancelar_profissional')}>Cancelar pela profissional</Button>}
          </div>
        )}

        {mode && (
          <form onSubmit={submitAction} className="space-y-4 rounded-lg border border-blush bg-offwhite p-4" noValidate>
            <h3 className="text-sm font-semibold text-wine">{label[mode]}</h3>

            {mode === 'reagendar' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nova data" htmlFor="re-date">
                  <input id="re-date" type="date" className={inputClass} value={newDate} onChange={(e) => { setNewDate(e.target.value); setNewTime('') }} />
                </Field>
                <Field label="Novo horário" htmlFor="re-time" hint={slots.length ? undefined : 'Sem horário livre nesta data.'}>
                  <select id="re-time" className={inputClass} value={newTime} onChange={(e) => setNewTime(e.target.value)}>
                    <option value="">Selecione</option>
                    {slots.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </Field>
              </div>
            )}

            {mode === 'concluir' && (
              <>
                {fields.length > 0 && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {fields.map((f) => (
                      <Field key={f.key} label={f.label} htmlFor={`tf-${f.key}`}>
                        {f.options ? (
                          <select id={`tf-${f.key}`} className={inputClass} value={technical[f.key] ?? ''} onChange={(e) => setTechnical({ ...technical, [f.key]: e.target.value })}>
                            <option value="">Não informado</option>
                            {f.options.map((o) => (
                              <option key={o} value={o}>{o}</option>
                            ))}
                          </select>
                        ) : f.multiline ? (
                          <textarea id={`tf-${f.key}`} rows={2} className={inputClass} value={technical[f.key] ?? ''} onChange={(e) => setTechnical({ ...technical, [f.key]: e.target.value })} />
                        ) : (
                          <input id={`tf-${f.key}`} className={inputClass} value={technical[f.key] ?? ''} onChange={(e) => setTechnical({ ...technical, [f.key]: e.target.value })} />
                        )}
                      </Field>
                    ))}
                  </div>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Valor recebido (R$)" htmlFor="pay-amount" hint="Deixe em zero para não registrar pagamento agora.">
                    <input id="pay-amount" inputMode="decimal" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} />
                  </Field>
                  <Field label="Forma de pagamento" htmlFor="pay-method">
                    <select id="pay-method" className={inputClass} value={method} onChange={(e) => setMethod(e.target.value as Payment['method'])}>
                      <option value="pix">Pix</option>
                      <option value="cartao">Cartão</option>
                      <option value="dinheiro">Dinheiro</option>
                      <option value="transferencia">Transferência</option>
                    </select>
                  </Field>
                </div>
              </>
            )}

            {(mode === 'cancelar_cliente' || mode === 'cancelar_profissional' || mode === 'reagendar') && (
              <Field label={mode === 'reagendar' ? 'Motivo (opcional)' : 'Motivo do cancelamento'} htmlFor="reason">
                <input id="reason" className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} />
              </Field>
            )}

            <div className="flex justify-end gap-3">
              <GhostButton onClick={() => { setMode(null); setError('') }}>Voltar</GhostButton>
              {mode.startsWith('cancelar') ? <DangerButton type="submit">Confirmar cancelamento</DangerButton> : <Button type="submit">Confirmar</Button>}
            </div>
          </form>
        )}

        {mode === null && (
          <div>
            <h3 className="mb-3 text-sm font-semibold text-wine">Histórico de alterações</h3>
            <ol className="space-y-2 border-l border-blush pl-4 text-sm">
              {a.history.map((h, i) => (
                <li key={i}>
                  <span className="text-ink">{h.action}</span>
                  {h.reason && <span className="text-ink/70"> · motivo: {h.reason}</span>}
                  <span className="block text-xs text-ink/50">{new Date(h.at).toLocaleString('pt-BR')} · {h.by}</span>
                </li>
              ))}
            </ol>
            {a.notes && <p className="mt-4 rounded-lg bg-offwhite p-3 text-sm text-ink/80">{a.notes}</p>}
            <p className="mt-4 text-xs text-ink/50">Agendamentos não são apagados. Cancelamentos e reagendamentos ficam registrados.</p>
          </div>
        )}
      </div>
    </Modal>
  )
}

function NewAppointmentModal({ initial, onClose }: { initial: { date: string; time?: string }; onClose: () => void }) {
  const { business, db, createAppointment } = useStore()
  const [professionalId, setProfessionalId] = useState('')
  const [clientId, setClientId] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [date, setDate] = useState(initial.date)
  const [time, setTime] = useState(initial.time ?? '')
  const [payment, setPayment] = useState<Appointment['paymentExpected']>('pix')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')

  if (!business) return null
  const svc = business.services.find((s) => s.id === serviceId)
  const slots = svc && date ? availableSlots({ business, appointments: db.appointments, blocks: db.blocks }, svc, date) : []
  const clients = db.clients.filter((c) => c.businessId === business.id)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!clientId) return setError('Escolha a cliente.')
    if (!serviceId) return setError('Escolha o serviço.')
    if (!time) return setError('Escolha um horário disponível.')
    const res = createAppointment({ clientId, serviceId, date, time, paymentExpected: payment, notes, professionalId })
    if (!res.ok) return setError(res.error)
    setClientId('')
    setServiceId('')
    setTime('')
    setNotes('')
    setError('')
    onClose()
  }

  return (
    <Modal open title="Novo agendamento" description="Horários em conflito, fora do expediente ou bloqueados não podem ser marcados." onClose={onClose} width="max-w-xl">
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Cliente" htmlFor="na-client" hint={clients.length ? undefined : 'Cadastre uma cliente primeiro na aba Clientes.'}>
            <select id="na-client" className={inputClass} value={clientId} onChange={(e) => setClientId(e.target.value)}>
              <option value="">Selecione</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Serviço" htmlFor="na-service">
            <select id="na-service" className={inputClass} value={serviceId} onChange={(e) => { setServiceId(e.target.value); setTime('') }}>
              <option value="">Selecione</option>
              {business.services.map((s) => (
                <option key={s.id} value={s.id}>{s.name} · {s.duration} min</option>
              ))}
            </select>
          </Field>
          <Field label="Data" htmlFor="na-date">
            <input id="na-date" type="date" className={inputClass} value={date} onChange={(e) => { setDate(e.target.value); setTime('') }} />
          </Field>
          <Field label="Horário" htmlFor="na-time" hint={svc ? (slots.length ? `${slots.length} horário(s) livre(s)` : 'Sem horário livre nesta data.') : 'Escolha o serviço primeiro.'}>
            <select id="na-time" className={inputClass} value={time} onChange={(e) => setTime(e.target.value)}>
              <option value="">Selecione</option>
              {slots.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Forma de pagamento prevista" htmlFor="na-pay">
            <select id="na-pay" className={inputClass} value={payment} onChange={(e) => setPayment(e.target.value as Appointment['paymentExpected'])}>
              <option value="pix">Pix</option>
              <option value="cartao">Cartão</option>
              <option value="dinheiro">Dinheiro</option>
              <option value="transferencia">Transferência</option>
              <option value="">A definir</option>
            </select>
          </Field>
        </div>
        {db.members.some((m) => m.businessId === business.id && m.active) && (
          <Field label="Profissional" htmlFor="na-prof" hint="Sem escolha, o atendimento fica com a proprietária.">
            <select id="na-prof" className={inputClass} value={professionalId} onChange={(e) => setProfessionalId(e.target.value)}>
              <option value="">Proprietária</option>
              {db.members.filter((m) => m.businessId === business.id && m.active).map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Observações" htmlFor="na-notes">
          <textarea id="na-notes" rows={2} className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {svc && <p className="text-sm text-ink/70">Valor: {formatBRL(svc.price)} · Duração calculada: {svc.duration} min{svc.prepTime ? ` + ${svc.prepTime} min de preparação` : ''}</p>}
        {error && <Feedback tone="error">{error}</Feedback>}
        <div className="flex justify-end gap-3 border-t border-blush pt-5">
          <GhostButton onClick={onClose}>Cancelar</GhostButton>
          <Button type="submit">Agendar</Button>
        </div>
      </form>
    </Modal>
  )
}

function BlockModal({ onClose, date }: { onClose: () => void; date: string }) {
  const { addBlock, removeBlock, db, business } = useStore()
  const [day, setDay] = useState(date)
  const [start, setStart] = useState('12:00')
  const [end, setEnd] = useState('13:00')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const list = db.blocks.filter((b) => b.businessId === business?.id && b.date === day)

  function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const res = addBlock({ date: day, start, end, reason })
    if (!res.ok) return setError(res.error)
    setReason('')
    setMsg('Horário bloqueado.')
    setTimeout(() => setMsg(''), 2000)
  }

  return (
    <Modal open title="Bloquear horário" description="Use para almoço, compromissos pessoais, folgas ou pausas." onClose={onClose}>
      <div className="space-y-6">
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Data" htmlFor="bl-date">
            <input id="bl-date" type="date" className={inputClass} value={day} onChange={(e) => setDay(e.target.value)} />
          </Field>
          <Field label="Motivo" htmlFor="bl-reason">
            <input id="bl-reason" className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: almoço" />
          </Field>
          <Field label="Início" htmlFor="bl-start">
            <input id="bl-start" type="time" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Fim" htmlFor="bl-end">
            <input id="bl-end" type="time" className={inputClass} value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
          <div className="sm:col-span-2 space-y-3">
            {error && <Feedback tone="error">{error}</Feedback>}
            {msg && <Feedback tone="success">{msg}</Feedback>}
            <div className="flex justify-end">
              <Button type="submit">Bloquear</Button>
            </div>
          </div>
        </form>
        <div>
          <h3 className="mb-2 text-sm font-semibold text-wine">Bloqueios em {formatDateBR(day)}</h3>
          {list.length === 0 ? (
            <p className="text-sm text-ink/60">Nenhum bloqueio nesta data.</p>
          ) : (
            <ul className="divide-y divide-blush rounded-lg border border-blush">
              {list.map((b) => (
                <li key={b.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span>{b.start} – {b.end} {b.reason && `· ${b.reason}`}</span>
                  <IconButton label="Remover bloqueio" onClick={() => removeBlock(b.id)} icon={<X className="size-4" aria-hidden />} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  )
}
