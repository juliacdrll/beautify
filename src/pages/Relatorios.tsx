import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Card, EmptyState, GhostButton, IconButton } from '../components/ui'
import { formatBRL } from '../lib/metrics'
import { expensesByCategory, monthEnd, monthlySeries, monthStart, revenueByService, shiftMonth, sumIn } from '../lib/finance'
import { todayISO } from '../lib/db'
import { useStore } from '../lib/store'

export function RelatoriosPage() {
  const { db, business } = useStore()
  const [anchor, setAnchor] = useState(todayISO())

  const r = useMemo(() => {
    if (!business) return null
    const from = monthStart(anchor)
    const to = monthEnd(anchor)
    const pays = db.payments.filter((p) => p.businessId === business.id)
    const revenue = sumIn(pays, from, to)
    const expenses = sumIn(db.expenses.filter((e) => e.businessId === business.id), from, to)
    const count = pays.filter((p) => p.date >= from && p.date <= to).length
    const doneInMonth = db.appointments.filter((a) => a.businessId === business.id && a.status === 'concluido' && a.date >= from && a.date <= to).length
    return {
      from,
      to,
      revenue,
      expenses,
      profit: revenue - expenses,
      averageTicket: count ? revenue / count : 0,
      byService: revenueByService(db, business, from, to),
      expenseCats: expensesByCategory(db.expenses, business.id, from, to),
      series: monthlySeries(db, business.id, anchor),
      doneInMonth,
    }
  }, [db, business, anchor])

  if (!business || !r) return null
  const monthName = new Date(anchor.slice(0, 4) + '-' + anchor.slice(5, 7) + '-01T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

  return (
    <AppShell title="Relatórios">
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <IconButton label="Mês anterior" onClick={() => setAnchor(shiftMonth(anchor, -1))} icon={<ChevronLeft className="size-5" aria-hidden />} />
        <IconButton label="Próximo mês" onClick={() => setAnchor(shiftMonth(anchor, 1))} icon={<ChevronRight className="size-5" aria-hidden />} />
        <GhostButton onClick={() => setAnchor(todayISO())}>Este mês</GhostButton>
        <p className="order-first w-full font-display text-base font-semibold capitalize text-wine sm:order-none sm:ml-2 sm:w-auto sm:whitespace-nowrap">{monthName}</p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumo do período">
        <Stat label="Receita no período" value={formatBRL(r.revenue)} />
        <Stat label="Despesas no período" value={formatBRL(r.expenses)} />
        <Stat label="Lucro estimado" value={formatBRL(r.profit)} />
        <Stat label="Ticket médio" value={formatBRL(r.averageTicket)} hint={`${r.doneInMonth} atendimento(s) concluído(s)`} />
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <h2 className="mb-1 text-base">Evolução mensal</h2>
          <p className="mb-4 text-xs text-ink/60">Receita e despesas dos últimos 12 meses.</p>
          <SeriesChart data={r.series} />
        </Card>

        <Card>
          <h2 className="mb-4 text-base">Serviços mais rentáveis</h2>
          {r.byService.length === 0 ? (
            <EmptyState title="Sem receitas no período" description="Os serviços aparecem aqui conforme os pagamentos forem registrados." />
          ) : (
            <ul className="space-y-4">
              {r.byService.map((s) => (
                <li key={s.name}>
                  <div className="mb-1.5 flex justify-between gap-3 text-sm">
                    <span className="truncate text-ink">{s.name} <span className="text-ink/50">· {s.count} pagamento(s)</span></span>
                    <span className="font-medium text-wine">{formatBRL(s.revenue)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-blush-light">
                    <div className="h-2 rounded-full bg-rose" style={{ width: `${(s.revenue / r.byService[0].revenue) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 text-base">Despesas por categoria</h2>
          {r.expenseCats.length === 0 ? (
            <EmptyState title="Sem despesas no período" description="Registre despesas no Financeiro para ver a distribuição." />
          ) : (
            <ul className="divide-y divide-blush">
              {r.expenseCats.map((c) => (
                <li key={c.category} className="flex justify-between py-2.5 text-sm">
                  <span>{c.category}</span>
                  <span className="font-medium">{formatBRL(c.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 text-base">Período</h2>
          <p className="text-sm text-ink/70">
            Dados de {monthStart(anchor).split('-').reverse().join('/')} a {monthEnd(anchor).split('-').reverse().join('/')}. Todos os valores são calculados a partir dos recebimentos e despesas registrados.
          </p>
        </Card>
      </div>
    </AppShell>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-ink/70">{label}</p>
      <p className="mt-2 font-display text-xl font-semibold text-wine">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-ink/50">{hint}</p>}
    </Card>
  )
}

function SeriesChart({ data }: { data: { label: string; revenue: number; expense: number }[] }) {
  const W = 560
  const H = 200
  const max = Math.max(1, ...data.flatMap((d) => [d.revenue, d.expense]))
  const group = W / data.length
  return (
    <svg viewBox={`0 0 ${W} ${H + 30}`} role="img" aria-label="Receita e despesas dos últimos 12 meses" className="w-full">
      <line x1="0" x2={W} y1={H} y2={H} className="stroke-blush" />
      {data.map((d, i) => {
        const x = i * group + group * 0.2
        const bw = group * 0.3
        const hr = (d.revenue / max) * (H - 20)
        const he = (d.expense / max) * (H - 20)
        return (
          <g key={d.label + i}>
            <rect x={x} y={H - hr} width={bw} height={Math.max(hr, 1)} rx="4" className="fill-rose" />
            <rect x={x + bw + 4} y={H - he} width={bw} height={Math.max(he, 1)} rx="4" className="fill-wine/60" />
            <text x={x + bw} y={H + 20} textAnchor="middle" className="fill-ink/60 text-[12px]">{d.label}</text>
          </g>
        )
      })}
      <g>
        <rect x="10" y="0" width="10" height="10" className="fill-rose" /><text x="26" y="9" className="fill-ink/70 text-[11px]">Receita</text>
        <rect x="90" y="0" width="10" height="10" className="fill-wine/60" /><text x="106" y="9" className="fill-ink/70 text-[11px]">Despesas</text>
      </g>
    </svg>
  )
}
