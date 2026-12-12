import { WEEKDAY_BY_INDEX, type Appointment, type AppointmentStatus, type Block, type Business, type Service } from './types'

// Regras da agenda: horários, disponibilidade e conflitos. Funções puras.

export const SLOT_STEP = 30 // minutos entre opções de horário

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export const fromMinutes = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`

// Status que ocupam horário na agenda. Cancelamentos, reagendamentos e faltas liberam o horário.
const BLOCKING: AppointmentStatus[] = ['pendente', 'confirmado', 'concluido']
export const occupies = (a: Appointment) => BLOCKING.includes(a.status)

// Intervalo ocupado por um agendamento: atendimento + preparação
export const occupiedRange = (a: { time: string; duration: number; prepTime: number }) => {
  const start = toMinutes(a.time)
  return [start, start + a.duration + a.prepTime] as const
}

export const weekdayKey = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return WEEKDAY_BY_INDEX[new Date(y, m - 1, d).getDay()]
}

export function serviceFitsDate(service: Service, iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  const dow = new Date(y, m - 1, d).getDay()
  if (service.availability === 'dias-uteis') return dow >= 1 && dow <= 5
  if (service.availability === 'fins-de-semana') return dow === 0 || dow === 6
  return true
}

type Ctx = { business: Business; appointments: Appointment[]; blocks: Block[] }

/** Motivo do conflito, ou null se o horário estiver livre. */
export function findConflict(ctx: Ctx, args: { date: string; time: string; duration: number; prepTime: number; ignoreAppointmentId?: string }): string | null {
  const [start, end] = [toMinutes(args.time), toMinutes(args.time) + args.duration + args.prepTime]
  const day = ctx.business.schedule[weekdayKey(args.date)]
  if (!day.open) return 'O estabelecimento não atende neste dia.'
  if (start < toMinutes(day.start) || start + args.duration > toMinutes(day.end)) return 'Fora do horário de atendimento.'
  if (start < toMinutes(day.breakEnd) && start + args.duration > toMinutes(day.breakStart)) return 'Conflito com o intervalo.'

  const blk = ctx.blocks.find((b) => b.date === args.date && toMinutes(b.start) < end && toMinutes(b.end) > start)
  if (blk) return `Horário bloqueado${blk.reason ? `: ${blk.reason}` : ''}.`

  const appt = ctx.appointments.find((a) => {
    if (a.id === args.ignoreAppointmentId || a.date !== args.date || !occupies(a)) return false
    const [s, e] = occupiedRange(a)
    return s < end && e > start
  })
  if (appt) return `Conflito com outro agendamento às ${appt.time}.`
  return null
}

/** Horários de início livres para um serviço em uma data. */
export function availableSlots(ctx: Ctx, service: Service, date: string, ignoreAppointmentId?: string): string[] {
  if (!serviceFitsDate(service, date)) return []
  const day = ctx.business.schedule[weekdayKey(date)]
  if (!day.open) return []
  const slots: string[] = []
  for (let t = toMinutes(day.start); t + service.duration <= toMinutes(day.end); t += SLOT_STEP) {
    const time = fromMinutes(t)
    if (!findConflict(ctx, { date, time, duration: service.duration, prepTime: service.prepTime, ignoreAppointmentId })) {
      slots.push(time)
    }
  }
  return slots
}

// Transições permitidas por status
export function allowedActions(status: AppointmentStatus): string[] {
  switch (status) {
    case 'pendente':
      return ['confirmar', 'concluir', 'reagendar', 'cancelar_cliente', 'cancelar_profissional', 'nao_compareceu']
    case 'confirmado':
      return ['concluir', 'reagendar', 'cancelar_cliente', 'cancelar_profissional', 'nao_compareceu']
    default:
      return []
  }
}

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  pendente: 'Pendente',
  confirmado: 'Confirmado',
  concluido: 'Concluído',
  cancelado_cliente: 'Cancelado pela cliente',
  cancelado_profissional: 'Cancelado pela profissional',
  reagendado: 'Reagendado',
  nao_compareceu: 'Não compareceu',
}

export const formatDateBR = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}
