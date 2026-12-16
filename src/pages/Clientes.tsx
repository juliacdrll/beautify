import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Plus, Search } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { ClientForm } from '../components/ClientForm'
import { Modal } from '../components/Modal'
import { Badge, Button, Card, EmptyState, Feedback, inputClass } from '../components/ui'
import { formatBRL, formatDayMonth, formatPhone } from '../lib/metrics'
import { addDays, todayISO } from '../lib/db'
import { useStore } from '../lib/store'
import { fieldsForSpecialty } from '../lib/technical'
import { formatDateBR, STATUS_LABEL } from '../lib/scheduling'
import { specialtyLabel } from '../lib/specialties'
import { ClientesTabs, usePendingReturns } from './ClientesRetorno'
import { WEEKDAYS, type Appointment, type Client, type DB } from '../lib/types'

type SortKey = 'nome' | 'ultimo' | 'visitas' | 'valor'

type ClientStats = {
  visits: number
  total: number
  lastVisit?: string
  nextAppt?: Appointment
  frequencyDays?: number
  averageTicket: number
}

export function clientStats(db: DB, client: Client): ClientStats {
  const apps = db.appointments.filter((a) => a.clientId === client.id)
  const done = apps.filter((a) => a.status === 'concluido').sort((a, b) => a.date.localeCompare(b.date))
  const pays = db.payments.filter((p) => done.some((a) => a.id === p.appointmentId))
  const total = pays.reduce((s, p) => s + p.amount, 0)
  const today = todayISO()
  const next = apps
    .filter((a) => a.date >= today && (a.status === 'pendente' || a.status === 'confirmado'))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0]
  let frequencyDays: number | undefined
  if (done.length > 1) {
    const span = Date.parse(done[done.length - 1].date) - Date.parse(done[0].date)
    frequencyDays = Math.round(span / 86400000 / (done.length - 1))
  }
  return {
    visits: done.length,
    total,
    lastVisit: done[done.length - 1]?.date,
    nextAppt: next,
    frequencyDays,
    averageTicket: done.length ? total / done.length : 0,
  }
}

export function ClientesPage() {
  const { db, business, addClient } = useStore()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('nome')
  const [open, setOpen] = useState(false)
  const pendingReturns = usePendingReturns()

  const rows = useMemo(() => {
    if (!business) return []
    const q = query.trim().toLowerCase()
    return db.clients
      .filter((c) => c.businessId === business.id)
      .filter((c) => {
        const digits = q.replace(/\D/g, '')
        return !q || c.name.toLowerCase().includes(q) || (digits.length > 0 && c.phone.includes(digits))
      })
      .map((c) => ({ client: c, stats: clientStats(db, c) }))
      .sort((a, b) => {
        if (sort === 'nome') return a.client.name.localeCompare(b.client.name)
        if (sort === 'ultimo') return (b.stats.lastVisit ?? '').localeCompare(a.stats.lastVisit ?? '')
        if (sort === 'visitas') return b.stats.visits - a.stats.visits
        return b.stats.total - a.stats.total
      })
  }, [db, business, query, sort])

  if (!business) return null

  return (
    <AppShell
      title="Clientes"
      actions={
        <Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setOpen(true)}>
          Nova cliente
        </Button>
      }
    >
      <ClientesTabs pending={pendingReturns} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Pesquisar clientes</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink/40" aria-hidden />
          <input className={`${inputClass} pl-9`} placeholder="Buscar por nome ou telefone" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <select aria-label="Ordenar por" className={`${inputClass} sm:w-56`} value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
          <option value="nome">Ordenar: nome</option>
          <option value="ultimo">Ordenar: último atendimento</option>
          <option value="visitas">Ordenar: número de visitas</option>
          <option value="valor">Ordenar: valor total</option>
        </select>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={query ? 'Nenhuma cliente encontrada' : 'Nenhuma cliente cadastrada'}
          description={query ? 'Tente outro nome ou telefone.' : 'Cadastre manualmente ou crie um agendamento para começar sua carteira.'}
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="hidden grid-cols-[2fr_1fr_1fr_0.8fr_1fr_1fr] gap-4 border-b border-blush bg-offwhite px-5 py-3 text-xs font-semibold uppercase tracking-wide text-ink/60 md:grid">
            <span>Cliente</span>
            <span>Último atendimento</span>
            <span>Próximo</span>
            <span>Visitas</span>
            <span>Frequência</span>
            <span className="text-right">Valor total</span>
          </div>
          <ul className="divide-y divide-blush">
            {rows.map(({ client, stats }) => (
              <li key={client.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/clientes/${client.id}`)}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-blush-light/60 md:grid md:grid-cols-[2fr_1fr_1fr_0.8fr_1fr_1fr] md:gap-4 md:px-5 md:py-4"
                >
                  <span className="flex min-w-0 flex-1 items-center gap-3">
                    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-blush-light font-display text-xs font-semibold text-wine">
                      {client.name.trim().charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-ink">{client.name}</span>
                      <span className="block text-xs text-ink/60">{formatPhone(client.phone)}</span>
                      {/* Resumo com rótulos, só no celular (no computador cada dado tem a sua coluna) */}
                      <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink/70 md:hidden">
                        <span>{stats.visits} {stats.visits === 1 ? 'visita' : 'visitas'}</span>
                        {stats.lastVisit && <span>Última: {formatDayMonth(stats.lastVisit)}</span>}
                        {stats.nextAppt && <span className="font-medium text-rose">Próxima: {formatDayMonth(stats.nextAppt.date)} {stats.nextAppt.time}</span>}
                      </span>
                    </span>
                  </span>
                  <span className="hidden text-sm text-ink/80 md:block">{stats.lastVisit ? formatDateBR(stats.lastVisit) : '—'}</span>
                  <span className="hidden text-sm text-ink/80 md:block">{stats.nextAppt ? `${formatDateBR(stats.nextAppt.date)} ${stats.nextAppt.time}` : '—'}</span>
                  <span className="hidden text-sm text-ink/80 md:block">{stats.visits}</span>
                  <span className="hidden text-sm text-ink/80 md:block">{stats.frequencyDays ? `a cada ${stats.frequencyDays} dias` : '—'}</span>
                  <span className="shrink-0 text-sm font-medium tabular-nums text-wine md:text-right">{formatBRL(stats.total)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Modal open={open} title="Nova cliente" description="Nome e telefone são obrigatórios. O restante pode ser preenchido depois." onClose={() => setOpen(false)}>
        <ClientForm
          submitLabel="Cadastrar cliente"
          onCancel={() => setOpen(false)}
          onSave={(input) => {
            const res = addClient(input)
            if (res.ok) {
              setOpen(false)
              navigate(`/clientes/${res.value.id}`)
            }
            return res.ok ? { ok: true, value: undefined } : res
          }}
        />
      </Modal>
    </AppShell>
  )
}

export function ClienteDetalhePage() {
  const { id } = useParams()
  const { db, business, updateClient } = useStore()
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState('')

  const client = db.clients.find((c) => c.id === id && c.businessId === business?.id)
  if (!business) return null
  if (!client) {
    return (
      <AppShell title="Cliente não encontrada">
        <EmptyState title="Cliente não encontrada" description="Ela pode ter sido removida ou não pertence ao seu negócio." action={<Link to="/clientes" className="text-sm font-medium text-rose hover:underline">Voltar para clientes</Link>} />
      </AppShell>
    )
  }

  const stats = clientStats(db, client)
  const apps = db.appointments.filter((a) => a.clientId === client.id).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
  const records = apps.filter((a) => a.status === 'concluido' && Object.keys(a.technical).length > 0)
  const serviceName = (sid: string) => business.services.find((s) => s.id === sid)?.name ?? 'Serviço removido'
  const serviceCategory = (sid: string) => business.services.find((s) => s.id === sid)?.category
  const favorites = Object.entries(
    apps.filter((a) => a.status === 'concluido').reduce<Record<string, number>>((acc, a) => ({ ...acc, [a.serviceId]: (acc[a.serviceId] ?? 0) + 1 }), {}),
  ).sort((a, b) => b[1] - a[1])
  const lastDone = apps.find((a) => a.status === 'concluido')
  const dueReturn = lastDone && business.services.find((s) => s.id === lastDone.serviceId)?.interval
    ? addDays(lastDone.date, business.services.find((s) => s.id === lastDone.serviceId)!.interval)
    : null
  const counters = {
    cancelamentos: apps.filter((a) => a.status.startsWith('cancelado')).length,
    faltas: apps.filter((a) => a.status === 'nao_compareceu').length,
    reagendamentos: apps.filter((a) => a.status === 'reagendado').length,
  }

  return (
    <AppShell
      title={client.name}
      subtitle="Ficha da cliente"
      actions={
        <div className="flex items-center gap-2">
          <Link to="/clientes" className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-wine hover:bg-blush-light">
            <ArrowLeft className="size-4" aria-hidden /> Clientes
          </Link>
          <Button variant="secondary" onClick={() => setEditing((v) => !v)}>
            {editing ? 'Fechar edição' : 'Editar dados'}
          </Button>
        </div>
      }
    >
      <div className="grid gap-6 xl:grid-cols-[1fr_1.2fr]">
        <div className="space-y-6">
          <Card>
            <h2 className="mb-4 text-base">Indicadores</h2>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <Stat label="Visitas" value={String(stats.visits)} />
              <Stat label="Valor acumulado" value={formatBRL(stats.total)} />
              <Stat label="Ticket médio" value={formatBRL(stats.averageTicket)} />
              <Stat label="Frequência" value={stats.frequencyDays ? `a cada ${stats.frequencyDays} dias` : 'Sem dados suficientes'} />
              <Stat label="Último atendimento" value={stats.lastVisit ? formatDateBR(stats.lastVisit) : '—'} />
              <Stat label="Próximo agendamento" value={stats.nextAppt ? `${formatDateBR(stats.nextAppt.date)} às ${stats.nextAppt.time}` : '—'} />
              <Stat label="Retorno previsto" value={dueReturn ? formatDateBR(dueReturn) : '—'} />
              <Stat label="Cancelamentos / faltas / reagendamentos" value={`${counters.cancelamentos} / ${counters.faltas} / ${counters.reagendamentos}`} />
            </dl>
          </Card>

          {editing ? (
            <Card>
              <h2 className="mb-4 text-base">Dados pessoais</h2>
              {saved && <div className="mb-4"><Feedback tone="success">{saved}</Feedback></div>}
              <ClientForm
                key={client.id + String(editing)}
                initial={client}
                submitLabel="Salvar dados"
                onCancel={() => setEditing(false)}
                onSave={(input) => {
                  const res = updateClient(client.id, input)
                  if (res.ok) {
                    setEditing(false)
                    setSaved('Dados atualizados.')
                    setTimeout(() => setSaved(''), 2500)
                  }
                  return res
                }}
              />
            </Card>
          ) : (
            <Card>
              <h2 className="mb-4 text-base">Dados pessoais e preferências</h2>
              <dl className="grid gap-3 text-sm">
                <Row k="Telefone" v={formatPhone(client.phone)} />
                <Row k="E-mail" v={client.email || '—'} />
                <Row k="Nascimento" v={client.birthDate ? formatDateBR(client.birthDate) : '—'} />
                <Row k="Dias preferidos" v={client.preferredDays.length ? WEEKDAYS.filter((d) => client.preferredDays.includes(d.key)).map((d) => d.label).join(', ') : '—'} />
                <Row k="Período preferido" v={({ manha: 'Manhã', tarde: 'Tarde', noite: 'Noite', '': '—' } as const)[client.preferredPeriod]} />
                <Row k="Serviços favoritos" v={favorites.length ? favorites.slice(0, 3).map(([sid]) => serviceName(sid)).join(', ') : '—'} />
                <Row k="Contato autorizado" v={client.contactConsent ? 'Sim' : 'Não'} />
              </dl>
              <div className="mt-5 rounded-lg bg-offwhite p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink/60">Anotações privadas</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{client.notes || 'Nenhuma anotação.'}</p>
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <h2 className="mb-4 text-base">Histórico de atendimentos</h2>
            {apps.length === 0 ? (
              <EmptyState title="Sem atendimentos" description="O histórico aparece aqui conforme os agendamentos forem criados." />
            ) : (
              <ol className="relative space-y-4 border-l border-blush pl-5">
                {apps.map((a) => (
                  <li key={a.id}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-ink">{formatDateBR(a.date)} · {a.time}</span>
                      <Badge tone={a.status === 'concluido' ? 'success' : a.status === 'confirmado' ? 'rose' : 'neutral'}>{STATUS_LABEL[a.status]}</Badge>
                    </div>
                    <p className="text-sm text-ink/80">
                      {serviceName(a.serviceId)} · {formatBRL(a.price)}
                      {serviceCategory(a.serviceId) && ` · ${specialtyLabel(serviceCategory(a.serviceId)!)}`}
                    </p>
                    {a.history.length > 0 && (
                      <ul className="mt-1 space-y-0.5 text-xs text-ink/60">
                        {a.history.map((h, i) => (
                          <li key={i}>
                            {new Date(h.at).toLocaleString('pt-BR')} · {h.action}
                            {h.reason ? ` · motivo: ${h.reason}` : ''} · por {h.by}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card>
            <h2 className="mb-4 text-base">Ficha técnica</h2>
            {records.length === 0 ? (
              <EmptyState title="Sem fichas técnicas" description="Ao concluir um atendimento, preencha a ficha técnica para registrar técnicas, produtos e observações." />
            ) : (
              <ul className="space-y-4">
                {records.map((a) => {
                  const cat = serviceCategory(a.serviceId) ?? ''
                  return (
                    <li key={a.id} className="rounded-lg border border-blush p-4">
                      <p className="mb-2 text-sm font-medium text-wine">
                        {formatDateBR(a.date)} · {serviceName(a.serviceId)}
                      </p>
                      <dl className="grid gap-2 text-sm sm:grid-cols-2">
                        {fieldsForSpecialty(cat)
                          .filter((f) => a.technical[f.key])
                          .map((f) => (
                            <div key={f.key}>
                              <dt className="text-xs text-ink/60">{f.label}</dt>
                              <dd className="whitespace-pre-wrap text-ink">{a.technical[f.key]}</dd>
                            </div>
                          ))}
                      </dl>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink/60">{label}</dt>
      <dd className="mt-0.5 font-medium text-ink">{value}</dd>
    </div>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="grid grid-cols-[150px_1fr] gap-3">
      <dt className="text-ink/60">{k}</dt>
      <dd className="text-ink">{v}</dd>
    </div>
  )
}
