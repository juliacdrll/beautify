import { useMemo, type ReactNode } from 'react'
import { AlertTriangle, CalendarDays, Clock, Gift, Receipt, Repeat, Sparkles, Users, Wallet, Ticket, Database } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Badge, Button, Card, EmptyState } from '../components/ui'
import { computeMetrics, formatBRL } from '../lib/metrics'
import { useStore } from '../lib/store'
import { specialtyLabel } from '../lib/specialties'
import type { AppointmentStatus } from '../lib/types'

const STATUS: Record<AppointmentStatus, { label: string; tone: 'neutral' | 'rose' | 'wine' | 'success' }> = {
  pendente: { label: 'Pendente', tone: 'neutral' },
  confirmado: { label: 'Confirmado', tone: 'rose' },
  concluido: { label: 'Concluído', tone: 'success' },
  cancelado_cliente: { label: 'Cancelado pela cliente', tone: 'neutral' },
  cancelado_profissional: { label: 'Cancelado pela profissional', tone: 'neutral' },
  reagendado: { label: 'Reagendado', tone: 'wine' },
  nao_compareceu: { label: 'Não compareceu', tone: 'neutral' },
}

function StatCard({ label, value, icon: Icon, hint }: { label: string; value: string; icon: typeof Users; hint?: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-ink/70">{label}</p>
        <span className="grid size-9 place-items-center rounded-lg bg-blush-light text-wine">
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
      <p className="mt-3 font-display text-2xl font-semibold text-wine">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/60">{hint}</p>}
    </Card>
  )
}

const COMPACT_BRL = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

// Barras em HTML e flexbox: largura e altura se ajustam à tela.
// No celular os valores de cada barra somem (não cabem); o mês atual aparece em destaque acima.
function RevenueChart({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  const current = data[data.length - 1]
  return (
    <div role="img" aria-label="Faturamento dos últimos 12 meses" className="w-full">
      {current && (
        <p className="mb-3 text-sm text-ink sm:hidden">
          <span className="font-semibold text-wine">{current.label}</span> · {formatBRL(current.value)}
        </p>
      )}
      <div className="flex h-52 items-end gap-1.5 border-b border-blush sm:gap-2.5">
        {data.map((d, i) => {
          const isLast = i === data.length - 1
          const pct = (d.value / max) * 100
          return (
            <div key={d.label + i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={`${d.label}: ${formatBRL(d.value)}`}>
              {d.value > 0 && (
                <span className="mb-1 hidden whitespace-nowrap text-xs font-semibold leading-none text-wine sm:block">{COMPACT_BRL.format(d.value)}</span>
              )}
              <div className={`w-full max-w-9 rounded-md ${isLast ? 'bg-rose' : 'bg-blush'}`} style={{ height: `${Math.max(pct, d.value > 0 ? 3 : 0)}%` }} />
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-2.5">
        {data.map((d, i) => (
          <span key={d.label + i} className="min-w-0 flex-1 text-center text-xs text-ink/60">
            <span className="sm:hidden">{d.label.charAt(0).toUpperCase()}</span>
            <span className="hidden sm:inline">{d.label}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

export function DashboardPage() {
  const { db, business, user, seedDemo, clearDemo } = useStore()
  const m = useMemo(() => (business ? computeMetrics(db, business) : null), [db, business])

  if (!business || !m) return null

  const clientName = (id: string) => db.clients.find((c) => c.id === id)?.name ?? 'Cliente'
  const service = (id: string) => business.services.find((s) => s.id === id)
  const hasDemo = db.clients.some((c) => c.demo) || db.appointments.some((a) => a.demo)
  const hasAnyData = db.appointments.some((a) => a.businessId === business.id)
  const totalPending = m.pendingAmount

  return (
    <AppShell
      title="Visão geral"
      subtitle={`Olá, ${user?.name.split(' ')[0]}`}
      actions={
        <span className="text-sm text-ink/60">
          {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}
        </span>
      }
    >
      {hasDemo && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-rose/30 bg-blush-light px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Database className="mt-0.5 size-4 shrink-0 text-rose" aria-hidden />
            <p className="text-sm text-wine">
              <strong className="font-semibold">Dados de demonstração fictícios.</strong> Clientes, agendamentos e pagamentos marcados como fictícios não são reais.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={seedDemo}>
              Recarregar 12 meses fictícios
            </Button>
            <Button variant="secondary" size="sm" onClick={clearDemo}>
              Remover dados fictícios
            </Button>
          </div>
        </div>
      )}

      {!hasDemo && (
        <Card className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base">{hasAnyData ? 'Quer ver o painel com histórico?' : 'Seu painel está pronto'}</h2>
            <p className="mt-1 text-sm text-ink/70">
              Carregue 12 meses de dados fictícios (atendimentos, pagamentos, despesas, avaliações e fidelidade) para explorar indicadores e gráficos. Seus registros reais não são alterados.
            </p>
          </div>
          <Button variant="secondary" onClick={seedDemo} className="shrink-0">
            Carregar 12 meses fictícios
          </Button>
        </Card>
      )}

      <section aria-label="Indicadores principais" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Agendamentos de hoje" value={String(m.todayAppointments.length)} icon={CalendarDays} />
        <StatCard label="Faturamento do mês" value={formatBRL(m.monthRevenue)} icon={Wallet} />
        <StatCard label="Clientes atendidas no mês" value={String(m.monthClientsServed)} icon={Users} />
        <StatCard label="Ticket médio" value={formatBRL(m.averageTicket)} icon={Ticket} />
        <StatCard label="Valores pendentes" value={formatBRL(totalPending)} icon={Receipt} hint="Atendimentos concluídos ainda não recebidos" />
        <StatCard label="Próximos retornos" value={String(m.upcomingReturns.length)} icon={Repeat} hint="Nos próximos 14 dias" />
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base">Faturamento nos últimos meses</h2>
            <span className="text-xs text-ink/60">Calculado a partir dos pagamentos registrados</span>
          </div>
          <RevenueChart data={m.revenueByMonth} />
        </Card>

        <Card>
          <h2 className="mb-4 text-base">Serviços mais realizados</h2>
          {m.servicesRanking.length === 0 ? (
            <EmptyState title="Sem atendimentos concluídos" description="Os serviços mais realizados aparecerão aqui." />
          ) : (
            <ul className="space-y-4">
              {m.servicesRanking.map((s) => {
                const max = m.servicesRanking[0].count
                return (
                  <li key={s.name}>
                    <div className="mb-1.5 flex justify-between text-sm">
                      <span className="text-ink">{s.name}</span>
                      <span className="font-medium text-wine">{s.count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-blush-light">
                      <div className="h-2 rounded-full bg-rose" style={{ width: `${(s.count / max) * 100}%` }} />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base">Agenda de hoje</h2>
            <span className="text-xs text-ink/60">{m.todayAppointments.length} atendimento(s)</span>
          </div>
          {m.todayAppointments.length === 0 ? (
            <EmptyState title="Nenhum atendimento hoje" description="Quando houver agendamentos para hoje, eles aparecerão aqui em ordem de horário." />
          ) : (
            <ul className="divide-y divide-blush">
              {m.todayAppointments.map((a) => {
                const s = service(a.serviceId)
                const st = STATUS[a.status]
                return (
                  <li key={a.id} className="grid grid-cols-[64px_1fr_auto] items-center gap-4 py-3">
                    <p className="font-display text-sm font-semibold text-wine">{a.time}</p>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{clientName(a.clientId)}</p>
                      <p className="truncate text-xs text-ink/60">
                        {s?.name ?? 'Serviço removido'}
                        {s && ` · ${s.duration} min`}
                        {s && ` · ${specialtyLabel(s.category)}`}
                      </p>
                    </div>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-4 flex items-center gap-2">
            <Sparkles className="size-4 text-rose" aria-hidden />
            <h2 className="text-base">Oportunidades</h2>
          </div>
          <div className="space-y-5">
            <OpportunityBlock icon={Repeat} title="Retornos previstos" empty="Nenhum retorno previsto para as próximas duas semanas.">
              {m.upcomingReturns.slice(0, 4).map((r) => (
                <li key={r.clientId + r.serviceName} className="flex justify-between gap-3 text-sm">
                  <span className="truncate">{clientName(r.clientId)} · {r.serviceName}</span>
                  <span className="shrink-0 text-xs text-ink/60">{new Date(r.dueDate + 'T12:00').toLocaleDateString('pt-BR')}</span>
                </li>
              ))}
            </OpportunityBlock>
            <OpportunityBlock icon={Clock} title="Sem retorno há 60 dias ou mais" empty="Todas as clientes estão em dia.">
              {m.inactiveClients.slice(0, 4).map((c) => (
                <li key={c.clientId} className="flex justify-between gap-3 text-sm">
                  <span className="truncate">{clientName(c.clientId)}</span>
                  <span className="shrink-0 text-xs text-ink/60">{c.days} dias</span>
                </li>
              ))}
            </OpportunityBlock>
            <OpportunityBlock icon={Gift} title="Aniversariantes nesta semana" empty="Nenhum aniversário nos próximos 7 dias.">
              {m.birthdaysThisWeek.map((n) => (
                <li key={n} className="text-sm">{n}</li>
              ))}
            </OpportunityBlock>
            {totalPending > 0 && (
              <div className="flex gap-2 rounded-lg bg-blush-light p-3 text-sm text-wine">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose" aria-hidden />
                <span>Há {formatBRL(totalPending)} em atendimentos concluídos ainda não recebidos.</span>
              </div>
            )}
          </div>
        </Card>
      </div>
    </AppShell>
  )
}

function OpportunityBlock({ icon: Icon, title, empty, children }: { icon: typeof Repeat; title: string; empty: string; children: ReactNode }) {
  const items = Array.isArray(children) ? children.filter(Boolean) : [children]
  const has = items.length > 0 && items.some(Boolean)
  return (
    <div>
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink/60">
        <Icon className="size-3.5" aria-hidden />
        {title}
      </p>
      {has ? <ul className="space-y-2">{children}</ul> : <p className="text-sm text-ink/50">{empty}</p>}
    </div>
  )
}
