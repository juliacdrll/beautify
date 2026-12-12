import { addDays, todayISO } from './db'
import { formatBRL } from './metrics'
import { revenueByService, monthEnd, monthStart } from './finance'
// formatBRL usado nas respostas de faturamento
import { availableSlots, occupies, weekdayKey, formatDateBR } from './scheduling'
import { automationsFor, render, SAMPLE_VARS } from './messages'

import type { Business, DB } from './types'
import { WEEKDAYS } from './types'

// Beautify Intelligence — motor de respostas baseado somente nos registros do negócio.
// Não inventa dados: quando faltam informações, a resposta diz isso.
// A ligação com um modelo de linguagem ainda não está configurada.

export type Answer = { title: string; lines: string[]; insufficient?: boolean }

export const SUGGESTED_QUESTIONS = [
  'Quais clientes estão há mais de 60 dias sem retornar?',
  'Qual serviço teve maior faturamento neste mês?',
  'Como posso preencher os horários vagos desta semana?',
  'Quais dias e horários têm mais procura?',
  'Sugira uma mensagem de campanha para clientes inativas',
]

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function answer(question: string, db: DB, business: Business): Answer {
  const q = norm(question)
  const today = todayISO()
  const apps = db.appointments.filter((a) => a.businessId === business.id)

  if (apps.length === 0) {
    return { title: 'Dados insuficientes', lines: ['Ainda não há agendamentos registrados. Crie atendimentos ou carregue dados fictícios no painel para ver análises.'], insufficient: true }
  }

  if (/inativ|sem retorno|sem voltar|dias sem|ha mais de|mais de \d+ dias/.test(q)) {
    const m = q.match(/(\d+)\s*dias/)
    const days = m ? Number(m[1]) : 60
    const lastVisit = new Map<string, string>()
    apps
      .filter((a) => a.status === 'concluido')
      .forEach((a) => {
        const cur = lastVisit.get(a.clientId)
        if (!cur || a.date > cur) lastVisit.set(a.clientId, a.date)
      })
    const inactive = [...lastVisit.entries()]
      .map(([id, date]) => ({ name: db.clients.find((c) => c.id === id)?.name ?? 'Cliente', date, days: Math.floor((Date.parse(today) - Date.parse(date)) / 86400000) }))
      .filter((c) => c.days >= days)
      .sort((a, b) => b.days - a.days)
    if (inactive.length === 0) return { title: `Clientes sem retorno há ${days} dias ou mais`, lines: ['Nenhuma cliente nesse critério.'] }
    return {
      title: `Clientes sem retorno há ${days} dias ou mais`,
      lines: [`${inactive.length} cliente(s):`, ...inactive.slice(0, 10).map((c) => `${c.name} — última visita em ${formatDateBR(c.date)} (${c.days} dias)`)],
    }
  }

  if (/maior faturamento|mais faturou|mais rentavel|faturamento.*servico|servico.*faturamento/.test(q)) {
    const from = monthStart(today)
    const to = monthEnd(today)
    const rows = revenueByService(db, business, from, to)
    if (rows.length === 0) return { title: 'Faturamento por serviço', lines: ['Não há recebimentos registrados neste mês.'], insufficient: true }
    return { title: 'Faturamento por serviço neste mês', lines: [`${rows[0].name} lidera com ${formatBRL(rows[0].revenue)}.`, ...rows.slice(1, 5).map((r) => `${r.name}: ${formatBRL(r.revenue)}`)] }
  }

  if (/horarios? vagos?|horarios? livres?|preencher|vagas?/.test(q)) {
    const services = business.services
    if (services.length === 0) return { title: 'Horários vagos', lines: ['Cadastre serviços para calcular os horários livres.'], insufficient: true }
    const shortest = [...services].sort((a, b) => a.duration - b.duration)[0]
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(today, i)
      const free = availableSlots({ business, appointments: db.appointments, blocks: db.blocks }, shortest, date).length
      return { date, free }
    })
    const open = days.filter((d) => d.free > 0)
    const sorted = [...open].sort((a, b) => b.free - a.free)
    const lines = days.map((d) => `${formatDateBR(d.date)}: ${d.free} horário(s) livre(s) para ${shortest.name}`)
    if (open.length === 0) lines.push('Nenhum horário livre nesta semana.')
    else lines.push(`Mais espaço: ${formatDateBR(sorted[0].date)}. Sugestão: divulgue esses horários para clientes com retorno previsto (use a aba Retorno inteligente).`)
    return { title: 'Horários vagos nesta semana', lines }
  }

  if (/procura|demanda|horario|dia.*mais|mais.*movimento|movimento/.test(q)) {
    const since = addDays(today, -90)
    const recent = apps.filter((a) => a.date >= since && occupies(a))
    if (recent.length < 3) return { title: 'Procura por dia e horário', lines: ['Dados insuficientes: são necessários pelo menos três agendamentos nos últimos 90 dias.'], insufficient: true }
    const byDay = new Map<string, number>()
    recent.forEach((a) => byDay.set(weekdayKey(a.date), (byDay.get(weekdayKey(a.date)) ?? 0) + 1))
    const dayRank = [...byDay.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${WEEKDAYS.find((w) => w.key === k)?.label}: ${n}`)
    const byHour = new Map<string, number>()
    recent.forEach((a) => byHour.set(a.time.slice(0, 2) + ':00', (byHour.get(a.time.slice(0, 2) + ':00') ?? 0) + 1))
    const hourRank = [...byHour.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([h, n]) => `${h} (${n})`)
    return { title: 'Procura nos últimos 90 dias', lines: [`Por dia da semana — ${dayRank.join(' · ')}`, `Horários mais procurados — ${hourRank.join(' · ')}`] }
  }

  if (/campanha|promo|mensagem|marketing|data comemorativa|datas comemorativas|ideia/.test(q)) {
    const mensagem = automationsFor(db).find((a) => a.key === 'recuperacao')?.template ?? ''
    const example = render(mensagem, SAMPLE_VARS)
    return {
      title: 'Sugestão de campanha',
      lines: [
        'Campanha de reativação para clientes inativas: envie a mensagem abaixo a quem está há 60 dias ou mais sem visita, após revisar o texto.',
        `Exemplo (dados fictícios): "${example}"`,
        'Datas comemorativas: prepare a campanha com antecedência e use somente o público que já autorizou o contato.',
      ],
    }
  }

  return {
    title: 'Não entendi a pergunta',
    lines: ['Tente uma das perguntas sugeridas, por exemplo sobre clientes inativas, faturamento por serviço, horários vagos ou procura.'],
  }
}
