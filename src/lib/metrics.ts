import { addDays, todayISO } from './db'
import type { Appointment, Business, DB, Payment, Service } from './types'

// Todos os indicadores são calculados a partir dos registros reais do sistema.
export type Metrics = {
  todayAppointments: Appointment[]
  monthRevenue: number
  monthClientsServed: number
  averageTicket: number
  pendingAmount: number
  upcomingReturns: { clientId: string; serviceName: string; dueDate: string }[]
  inactiveClients: { clientId: string; days: number }[]
  revenueByMonth: { label: string; value: number }[]
  servicesRanking: { name: string; count: number }[]
  birthdaysThisWeek: string[]
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export function computeMetrics(db: DB, business: Business): Metrics {
  const today = todayISO()
  const monthPrefix = today.slice(0, 7)
  const apps = db.appointments.filter((a) => a.businessId === business.id)
  const pays = db.payments.filter((p) => p.businessId === business.id)
  const clients = db.clients.filter((c) => c.businessId === business.id)
  const servicesById = new Map<string, Service>(business.services.map((s) => [s.id, s]))
  const active = (a: Appointment) => !a.status.startsWith('cancelado')

  const monthPays = pays.filter((p: Payment) => p.date.startsWith(monthPrefix))
  const monthRevenue = monthPays.reduce((sum, p) => sum + p.amount, 0)

  const monthServed = new Set(
    apps.filter((a) => a.status === 'concluido' && a.date.startsWith(monthPrefix)).map((a) => a.clientId),
  )

  // Valores pendentes: atendimentos concluídos com saldo não recebido
  const pendingAmount = apps
    .filter((a) => a.status === 'concluido')
    .reduce((sum, a) => {
      const paid = pays.filter((p) => p.appointmentId === a.id).reduce((s, p) => s + p.amount, 0)
      return sum + Math.max(0, a.price - paid)
    }, 0)

  // Último atendimento concluído por cliente
  const lastVisit = new Map<string, { date: string; serviceId: string }>()
  apps
    .filter((a) => a.status === 'concluido')
    .forEach((a) => {
      const prev = lastVisit.get(a.clientId)
      if (!prev || a.date > prev.date) lastVisit.set(a.clientId, { date: a.date, serviceId: a.serviceId })
    })

  const horizon = addDays(today, 14)
  const upcomingReturns: Metrics['upcomingReturns'] = []
  const inactiveClients: Metrics['inactiveClients'] = []
  lastVisit.forEach((visit, clientId) => {
    const service = servicesById.get(visit.serviceId)
    if (service && service.interval > 0) {
      const due = addDays(visit.date, service.interval)
      if (due <= horizon) {
        upcomingReturns.push({ clientId, serviceName: service.name, dueDate: due })
      }
    }
    const days = Math.floor((Date.parse(today) - Date.parse(visit.date)) / 86400000)
    if (days >= 60) inactiveClients.push({ clientId, days })
  })

  const revenueByMonth: Metrics['revenueByMonth'] = []
  const now = new Date()
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    revenueByMonth.push({
      label: MONTHS[d.getMonth()],
      value: pays.filter((p) => p.date.startsWith(prefix)).reduce((s, p) => s + p.amount, 0),
    })
  }

  const counts = new Map<string, number>()
  apps
    .filter((a) => a.status === 'concluido')
    .forEach((a) => counts.set(a.serviceId, (counts.get(a.serviceId) ?? 0) + 1))
  const servicesRanking = [...counts.entries()]
    .map(([id, count]) => ({ name: servicesById.get(id)?.name ?? 'Serviço removido', count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)

  const birthdaysThisWeek = clients
    .filter((c) => {
      if (!c.birthDate) return false
      const md = c.birthDate.slice(5)
      for (let i = 0; i < 7; i++) {
        if (addDays(today, i).slice(5) === md) return true
      }
      return false
    })
    .map((c) => c.name)

  return {
    todayAppointments: apps
      .filter((a) => a.date === today && active(a))
      .sort((a, b) => a.time.localeCompare(b.time)),
    monthRevenue,
    monthClientsServed: monthServed.size,
    averageTicket: monthPays.length ? monthRevenue / monthPays.length : 0,
    pendingAmount,
    upcomingReturns,
    inactiveClients,
    revenueByMonth,
    servicesRanking,
    birthdaysThisWeek,
  }
}

export const formatBRL = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

// Telefone para leitura: (11) 99900-0010. Números fora do padrão aparecem como vieram.
export function formatPhone(raw: string) {
  const d = raw.replace(/\D/g, '')
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return raw
}

// Data curta (dd/mm) para espaços apertados, como a lista de clientes no celular
export const formatDayMonth = (iso: string) => {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}
