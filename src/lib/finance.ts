import { addDays, todayISO } from './db'
import type { Appointment, Business, DB, Expense, Payment } from './types'

// Cálculos financeiros a partir dos registros reais. Datas em AAAA-MM-DD.

export const EXPENSE_CATEGORIES = ['Produtos', 'Aluguel', 'Equipamentos', 'Marketing', 'Impostos', 'Transporte', 'Taxas de pagamento', 'Outros']

export const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`

export function monthEnd(iso: string) {
  const [y, m] = iso.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return `${iso.slice(0, 7)}-${String(last).padStart(2, '0')}`
}

export function shiftMonth(iso: string, delta: number) {
  const [y, m] = iso.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  const day = iso.slice(8)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${day}`
}

export const weekRange = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  const dow = new Date(y, m - 1, d).getDay()
  const start = addDays(iso, -((dow + 6) % 7))
  return { from: start, to: addDays(start, 6) }
}

export const sumIn = <T extends { date: string; amount: number }>(items: T[], from: string, to: string) =>
  items.filter((i) => i.date >= from && i.date <= to).reduce((s, i) => s + i.amount, 0)

/** Saldo a receber por atendimento concluído (preço menos pagamentos). */
export function receivables(db: DB, business: Business) {
  return db.appointments
    .filter((a) => a.businessId === business.id && a.status === 'concluido')
    .map((a) => {
      const paid = db.payments.filter((p) => p.appointmentId === a.id).reduce((s, p) => s + p.amount, 0)
      return { appointment: a, paid, balance: Math.max(0, a.price - paid) }
    })
    .filter((r) => r.balance > 0.001)
    .sort((x, y) => y.appointment.date.localeCompare(x.appointment.date))
}

export function revenueByService(db: DB, business: Business, from: string, to: string) {
  const byId = new Map<string, { name: string; revenue: number; count: number }>()
  db.payments
    .filter((p) => p.businessId === business.id && p.date >= from && p.date <= to)
    .forEach((p) => {
      const appt = p.appointmentId ? db.appointments.find((a) => a.id === p.appointmentId) : undefined
      const key = appt?.serviceId ?? 'avulsa'
      const name = appt ? business.services.find((s) => s.id === appt.serviceId)?.name ?? 'Serviço removido' : 'Receita avulsa'
      const cur = byId.get(key) ?? { name, revenue: 0, count: 0 }
      cur.revenue += p.amount
      cur.count += 1
      byId.set(key, cur)
    })
  return [...byId.values()].sort((a, b) => b.revenue - a.revenue)
}

export function expensesByCategory(expenses: Expense[], businessId: string, from: string, to: string) {
  const map = new Map<string, number>()
  expenses
    .filter((e) => e.businessId === businessId && e.date >= from && e.date <= to)
    .forEach((e) => map.set(e.category, (map.get(e.category) ?? 0) + e.amount))
  return [...map.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount)
}

export function monthlySeries(db: DB, businessId: string, anchor: string, months = 12) {
  const out: { label: string; revenue: number; expense: number }[] = []
  const labels = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  for (let i = months - 1; i >= 0; i--) {
    const from = monthStart(shiftMonth(anchor, -i))
    const to = monthEnd(from)
    const pays = db.payments.filter((p) => p.businessId === businessId)
    const exps = db.expenses.filter((e) => e.businessId === businessId)
    out.push({
      label: labels[Number(from.slice(5, 7)) - 1],
      revenue: sumIn(pays, from, to),
      expense: sumIn(exps, from, to),
    })
  }
  return out
}

export const todayRange = () => ({ from: todayISO(), to: todayISO() })

export type { Appointment, Payment }
