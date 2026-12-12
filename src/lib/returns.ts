import { addDays, todayISO } from './db'
import { availableSlots, weekdayKey } from './scheduling'
import type { Business, Client, DB, Service, Weekday } from './types'

// Retorno inteligente: quem está perto ou além do retorno recomendado,
// e horários livres compatíveis com as preferências da cliente.

export type ReturnItem = {
  client: Client
  service: Service
  lastDate: string
  dueDate: string
  status: 'vencido' | 'proximo'
  daysOverdue: number
}

export function returnQueue(db: DB, business: Business, horizonDays = 14): ReturnItem[] {
  const today = todayISO()
  const horizon = addDays(today, horizonDays)
  // Último atendimento concluído por cliente e serviço
  const last = new Map<string, { clientId: string; serviceId: string; date: string }>()
  db.appointments
    .filter((a) => a.businessId === business.id && a.status === 'concluido')
    .forEach((a) => {
      const key = `${a.clientId}|${a.serviceId}`
      const cur = last.get(key)
      if (!cur || a.date > cur.date) last.set(key, { clientId: a.clientId, serviceId: a.serviceId, date: a.date })
    })

  const items: ReturnItem[] = []
  last.forEach((v) => {
    const service = business.services.find((s) => s.id === v.serviceId)
    const client = db.clients.find((c) => c.id === v.clientId)
    if (!service || !client || service.interval <= 0) return
    // ignora cliente que já tem um próximo horário marcado para este serviço
    const hasUpcoming = db.appointments.some(
      (a) => a.clientId === v.clientId && a.serviceId === v.serviceId && a.date >= today && (a.status === 'pendente' || a.status === 'confirmado'),
    )
    if (hasUpcoming) return
    const dueDate = addDays(v.date, service.interval)
    if (dueDate > horizon) return
    const daysOverdue = Math.max(0, Math.floor((Date.parse(today) - Date.parse(dueDate)) / 86400000))
    items.push({ client, service, lastDate: v.date, dueDate, status: dueDate < today ? 'vencido' : 'proximo', daysOverdue })
  })
  return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}

const PERIOD_RANGE: Record<string, [number, number]> = { manha: [0, 12 * 60], tarde: [12 * 60, 18 * 60], noite: [18 * 60, 24 * 60] }

/** Horários livres nos próximos dias, respeitando dias e período preferidos da cliente. */
export function suggestSlots(db: DB, business: Business, service: Service, client: Client | undefined, days = 7, max = 6) {
  const today = todayISO()
  const out: { date: string; time: string }[] = []
  for (let i = 0; i < days && out.length < max; i++) {
    const date = addDays(today, i)
    const dayKey: Weekday = weekdayKey(date)
    if (client && client.preferredDays.length > 0 && !client.preferredDays.includes(dayKey)) continue
    const slots = availableSlots({ business, appointments: db.appointments, blocks: db.blocks }, service, date)
    for (const time of slots) {
      if (out.length >= max) break
      if (client?.preferredPeriod) {
        const [h, m] = time.split(':').map(Number)
        const [from, to] = PERIOD_RANGE[client.preferredPeriod]
        const minutes = h * 60 + m
        if (minutes < from || minutes >= to) continue
      }
      out.push({ date, time })
    }
  }
  return out
}
