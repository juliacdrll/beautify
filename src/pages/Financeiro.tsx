import { useMemo, useState } from 'react'
import { Pencil } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Modal } from '../components/Modal'
import { Badge, Button, Card, EmptyState, Feedback, IconButton, inputClass } from '../components/ui'
import { LancamentoForm, METHODS, RECEITA_CATEGORIES } from '../components/LancamentoForm'
import { formatBRL } from '../lib/metrics'
import { EXPENSE_CATEGORIES, monthEnd, monthStart, receivables, sumIn, weekRange } from '../lib/finance'
import { todayISO } from '../lib/db'
import { formatDateBR } from '../lib/scheduling'
import { useStore } from '../lib/store'
import type { Expense, Payment } from '../lib/types'

const methodLabel = (m: Payment['method']) => METHODS.find((x) => x.value === m)?.label ?? m

export function FinanceiroPage() {
  const { db, business, addPayment, addRevenue, addExpense, updateExpense } = useStore()
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)

  const data = useMemo(() => {
    if (!business) return null
    const today = todayISO()
    const month = monthStart(today)
    const week = weekRange(today)
    const pays = db.payments.filter((p) => p.businessId === business.id)
    const exps = db.expenses.filter((e) => e.businessId === business.id)
    const monthRevenue = sumIn(pays, month, monthEnd(today))
    const monthExpense = sumIn(exps, month, monthEnd(today))
    return {
      dayRevenue: sumIn(pays, today, today),
      weekRevenue: sumIn(pays, week.from, week.to),
      monthRevenue,
      monthExpense,
      profit: monthRevenue - monthExpense,
      pending: receivables(db, business).reduce((s, r) => s + r.balance, 0),
      recentPayments: [...pays].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15),
      recentExpenses: [...exps].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20),
      toReceive: receivables(db, business),
    }
  }, [db, business])

  if (!business || !data) return null
  const clientName = (appointmentId: string) => {
    const a = db.appointments.find((x) => x.id === appointmentId)
    return db.clients.find((c) => c.id === a?.clientId)?.name ?? ''
  }
  const serviceName = (appointmentId: string) => {
    const a = db.appointments.find((x) => x.id === appointmentId)
    return business.services.find((s) => s.id === a?.serviceId)?.name ?? ''
  }

  return (
    <AppShell title="Financeiro">
      <section aria-label="Visão geral" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <Stat label="Faturamento do dia" value={formatBRL(data.dayRevenue)} />
        <Stat label="Faturamento da semana" value={formatBRL(data.weekRevenue)} />
        <Stat label="Faturamento do mês" value={formatBRL(data.monthRevenue)} />
        <Stat label="Despesas do mês" value={formatBRL(data.monthExpense)} />
        <Stat label="Lucro estimado do mês" value={formatBRL(data.profit)} hint="Receitas recebidas menos despesas" />
        <Stat label="Valores pendentes" value={formatBRL(data.pending)} hint="Atendimentos concluídos sem recebimento total" />
      </section>

      {/* Lançamentos: receita e despesa lado a lado, com o mesmo formulário */}
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <h2 className="mb-1 text-base">Nova receita</h2>
          <p className="mb-4 text-xs text-ink/60">Venda ou recebimento que não está ligado a um atendimento.</p>
          <LancamentoForm
            kind="receita"
            categories={RECEITA_CATEGORIES}
            onSave={(v) => addRevenue({ description: v.description, category: v.category, note: v.note, amount: v.amount, method: v.method, date: v.date })}
          />
        </Card>

        <Card>
          <h2 className="mb-1 text-base">Nova despesa</h2>
          <p className="mb-4 text-xs text-ink/60">Custos de produtos, aluguel, marketing e outros.</p>
          <LancamentoForm
            kind="despesa"
            categories={EXPENSE_CATEGORIES}
            onSave={(v) => addExpense({ description: v.description, category: v.category, note: v.note, amount: v.amount, method: v.method, date: v.date })}
          />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <h2 className="mb-1 text-base">A receber</h2>
          <p className="mb-4 text-xs text-ink/60">Registre pagamentos parciais ou integrais de atendimentos concluídos.</p>
          {data.toReceive.length === 0 ? (
            <EmptyState title="Nada a receber" description="Atendimentos concluídos com saldo pendente aparecem aqui." />
          ) : (
            <ul className="divide-y divide-blush">
              {data.toReceive.map((r) => (
                <ReceiveRow
                  key={r.appointment.id}
                  label={`${clientName(r.appointment.id)} · ${serviceName(r.appointment.id)} · ${formatDateBR(r.appointment.date)}`}
                  balance={r.balance}
                  total={r.appointment.price}
                  onReceive={(amount, method) => addPayment({ appointmentId: r.appointment.id, amount, method, date: todayISO() })}
                />
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 text-base">Recebimentos recentes</h2>
          {data.recentPayments.length === 0 ? (
            <EmptyState title="Sem recebimentos" description="Os pagamentos registrados aparecem aqui." />
          ) : (
            <ul className="divide-y divide-blush">
              {data.recentPayments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate">
                    {formatDateBR(p.date)} · {p.appointmentId ? `${clientName(p.appointmentId)} (${serviceName(p.appointmentId)})` : p.description || 'Receita avulsa'}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <Badge>{methodLabel(p.method)}</Badge>
                    <span className="font-medium text-wine">{formatBRL(p.amount)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <Card>
          <h2 className="mb-4 text-base">Despesas recentes</h2>
          {data.recentExpenses.length === 0 ? (
            <EmptyState title="Sem despesas" description="Registre custos de produtos, aluguel, marketing e outros." />
          ) : (
            <ul className="divide-y divide-blush">
              {data.recentExpenses.map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">{e.description}</p>
                    <p className="text-xs text-ink/60">{formatDateBR(e.date)} · {e.category} · {methodLabel(e.method)}</p>
                  </div>
                  <span className="font-medium text-ink">{formatBRL(e.amount)}</span>
                  <IconButton label={`Editar ${e.description}`} onClick={() => setEditingExpense(e)} icon={<Pencil className="size-4" aria-hidden />} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Modal open={editingExpense !== null} title="Corrigir despesa" description="A correção mantém o registro original no histórico do sistema." onClose={() => setEditingExpense(null)}>
        {editingExpense && (
          <LancamentoForm
            key={editingExpense.id}
            kind="despesa"
            categories={EXPENSE_CATEGORIES}
            initial={{ description: editingExpense.description, category: editingExpense.category, amount: editingExpense.amount, method: editingExpense.method, date: editingExpense.date, note: editingExpense.note }}
            onCancel={() => setEditingExpense(null)}
            onSaved={() => setEditingExpense(null)}
            onSave={(v) => updateExpense(editingExpense.id, { description: v.description, category: v.category, note: v.note, amount: v.amount, method: v.method, date: v.date })}
          />
        )}
      </Modal>
    </AppShell>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs text-ink/70">{label}</p>
      <p className="mt-2 font-display text-xl font-semibold text-wine">{value}</p>
      {hint && <p className="mt-1 text-[11px] leading-tight text-ink/50">{hint}</p>}
    </Card>
  )
}

function ReceiveRow({ label, balance, total, onReceive }: { label: string; balance: number; total: number; onReceive: (amount: number, method: Payment['method']) => { ok: boolean; error?: string } }) {
  const [amount, setAmount] = useState(String(balance).replace('.', ','))
  const [method, setMethod] = useState<Payment['method']>('pix')
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  return (
    <li className="space-y-2 py-3">
      <p className="text-sm font-medium text-ink">{label}</p>
      <p className="text-xs text-ink/60">Total {formatBRL(total)} · saldo {formatBRL(balance)}</p>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          setError('')
          const value = Number(amount.replace(',', '.'))
          const res = onReceive(value, method)
          if (!res.ok) return setError(res.error ?? 'Não foi possível registrar.')
          setOk('Recebimento registrado.')
          setTimeout(() => setOk(''), 2000)
        }}
      >
        <label className="sr-only" htmlFor={`rv-${label}`}>Valor recebido</label>
        <input id={`rv-${label}`} inputMode="decimal" className={`${inputClass} w-28`} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <label className="sr-only" htmlFor={`rm-${label}`}>Forma de pagamento</label>
        <select id={`rm-${label}`} className={`${inputClass} w-36`} value={method} onChange={(e) => setMethod(e.target.value as Payment['method'])}>
          {METHODS.map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
        <Button size="sm" type="submit">Registrar recebimento</Button>
      </form>
      {error && <Feedback tone="error">{error}</Feedback>}
      {ok && <Feedback tone="success">{ok}</Feedback>}
    </li>
  )
}
