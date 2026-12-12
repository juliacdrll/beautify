import type { Appointment, Business, Client, DB, DaySchedule, Expense, Member, Payment, Review, Schedule, Service, Weekday } from './types'
import { WEEKDAYS } from './types'
import { availableSlots, findConflict, weekdayKey } from './scheduling'

// Persistência local (navegador). Ao configurar o Supabase, este módulo
// é o único ponto a substituir por chamadas ao banco com RLS.
const KEY = 'beautify:v2'

export const emptyDB = (): DB => ({
  users: [],
  sessionUserId: null,
  businesses: [],
  clients: [],
  appointments: [],
  payments: [],
  blocks: [],
  expenses: [],
  reviews: [],
  loyaltyMovements: [],
  members: [],
  automations: [],
})

export function loadDB(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...emptyDB(), ...JSON.parse(raw) }
  } catch {
    // dados corrompidos: começa do zero
  }
  return emptyDB()
}

export function saveDB(db: DB) {
  localStorage.setItem(KEY, JSON.stringify(db))
}

export const uid = () => crypto.randomUUID()

export async function hashPassword(password: string, salt: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${password}`))
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}

export const digitsOnly = (v: string) => v.replace(/\D/g, '')

export function slugify(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'profissional'
}

export function toISO(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export const todayISO = () => toISO(new Date())

export function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split('-').map(Number)
  return toISO(new Date(y, m - 1, d + days))
}

export function nowISO() {
  return new Date().toISOString()
}

export const defaultDay = (open: boolean): DaySchedule => ({
  open,
  start: '09:00',
  end: '18:00',
  breakStart: '12:00',
  breakEnd: '13:00',
})

export function defaultSchedule(): Schedule {
  const s = {} as Schedule
  WEEKDAYS.forEach(({ key }: { key: Weekday }) => {
    s[key] = defaultDay(!['sab', 'dom'].includes(key))
  })
  return s
}

// ---------- Dados de demonstração ----------
// Gerador determinístico (mesmos dados a cada carga). Todos os registros
// recebem demo: true e aparecem como fictícios na interface.

function prng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

const DEMO_CLIENTS = [
  'Amanda', 'Beatriz', 'Carla', 'Daniela', 'Fernanda', 'Gabriela', 'Helena', 'Isabela', 'Juliana', 'Karen',
  'Letícia', 'Mariana', 'Natália', 'Olívia', 'Patrícia', 'Renata', 'Sofia', 'Tatiana',
]
type CatalogItem = { name: string; category: string; description: string; price: number; duration: number; interval: number; prep: number; availability?: Service['availability']; deposit?: boolean }

// Catálogo fictício organizado por especialidade (ids de specialties.ts)
export const DEMO_CATALOG: CatalogItem[] = [
  { name: 'Extensão clássica', category: 'extensao-cilios', description: 'Fio a fio, efeito natural', price: 180, duration: 90, interval: 21, prep: 10 },
  { name: 'Extensão volume russo', category: 'extensao-cilios', description: 'Fios ultrafinos em leque, volume marcante', price: 220, duration: 120, interval: 21, prep: 10 },
  { name: 'Manutenção de cílios', category: 'extensao-cilios', description: 'Reposição parcial com mapeamento', price: 120, duration: 60, interval: 21, prep: 10 },
  { name: 'Design com pinça', category: 'sobrancelhas', description: 'Desenho personalizado ao formato do rosto', price: 70, duration: 45, interval: 30, prep: 0 },
  { name: 'Henna para sobrancelhas', category: 'sobrancelhas', description: 'Coloração natural que dura até 15 dias', price: 60, duration: 30, interval: 30, prep: 0 },
  { name: 'Esmaltação em gel', category: 'manicure', description: 'Esmaltação em gel com acabamento brilhante', price: 85, duration: 60, interval: 21, prep: 0 },
  { name: 'Manicure tradicional', category: 'manicure', description: 'Cutilagem, lixamento e esmaltação', price: 45, duration: 40, interval: 14, prep: 0 },
  { name: 'Pedicure completo', category: 'manicure', description: 'Cuidado completo com esfoliação e esmaltação', price: 80, duration: 60, interval: 21, prep: 0 },
  { name: 'Alongamento em fibra de vidro', category: 'alongamento-unhas', description: 'Alongamento resistente com molde', price: 180, duration: 90, interval: 30, prep: 0 },
  { name: 'Alongamento em gel', category: 'alongamento-unhas', description: 'Alongamento leve e natural', price: 160, duration: 75, interval: 30, prep: 0 },
  { name: 'Escova modelada', category: 'cabeleireiro', description: 'Escova com finalização e brilho', price: 120, duration: 60, interval: 30, prep: 0 },
  { name: 'Hidratação capilar', category: 'cabeleireiro', description: 'Tratamento de reconstrução e hidratação', price: 110, duration: 60, interval: 45, prep: 0 },
  { name: 'Corte feminino', category: 'cabeleireiro', description: 'Corte com consultoria de estilo', price: 90, duration: 45, interval: 45, prep: 0 },
  { name: 'Corte masculino', category: 'barbearia', description: 'Corte na máquina e tesoura', price: 60, duration: 40, interval: 21, prep: 0 },
  { name: 'Barba completa', category: 'barbearia', description: 'Modelagem, toalha quente e hidratação', price: 50, duration: 30, interval: 21, prep: 0 },
  { name: 'Limpeza de pele', category: 'estetica-facial', description: 'Higienização com extração e máscara', price: 150, duration: 60, interval: 30, prep: 0 },
  { name: 'Peeling de diamante', category: 'estetica-facial', description: 'Renovação suave da pele', price: 180, duration: 60, interval: 30, prep: 0, deposit: true },
  { name: 'Drenagem linfática', category: 'estetica-corporal', description: 'Massagem para circulação e bem-estar', price: 130, duration: 60, interval: 14, prep: 0 },
  { name: 'Massagem modeladora', category: 'estetica-corporal', description: 'Massagem com creme modelador', price: 140, duration: 60, interval: 21, prep: 0 },
  { name: 'Maquiagem social', category: 'maquiagem', description: 'Maquiagem para eventos e ocasiões', price: 180, duration: 60, interval: 0, prep: 0 },
  { name: 'Maquiagem para noiva', category: 'maquiagem', description: 'Teste e dia da noiva com fixação', price: 350, duration: 120, interval: 0, prep: 0, deposit: true },
]

const DEMO_MEMBERS = [
  { name: 'Bianca', commission: 35 },
  { name: 'Camila', commission: 40 },
]
const REVIEW_COMMENTS = ['Atendimento impecável!', 'Ficou lindo e durável.', 'Adorei o cuidado com cada detalhe.', 'Ótimo custo-benefício.', 'Super recomendo!', 'Pontual e muito simpática.', '']
const EXPENSE_PRODUCTS = ['Esmaltes e acetona', 'Adesivos e cola', 'Descartáveis', 'Pinças e ferramentas']
const MANUAL_REVENUE = ['Venda de esmalte', 'Kit de cílios', 'Óleo para cutículas']

/**
 * Gera 12 meses de operação fictícia + 2 semanas de agenda futura.
 * Respeita o expediente, os intervalos e os conflitos já existentes.
 */
export function buildDemoData(business: Business, realServices: Service[]) {
  const rnd = prng(20251212)
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)]
  const between = (a: number, b: number) => Math.round(a + rnd() * (b - a))
  const today = todayISO()
  const created = nowISO()

  // Catálogo fictício complementar, em todas as especialidades
  // não repete serviços reais que já têm o mesmo nome
  const extra: Service[] = DEMO_CATALOG.filter((s) => !realServices.some((r) => r.name.toLowerCase() === s.name.toLowerCase())).map((s) => ({
    id: uid(),
    name: s.name,
    category: s.category,
    description: s.description,
    price: s.price,
    duration: s.duration,
    interval: s.interval,
    prepTime: s.prep,
    availability: s.availability ?? 'todos',
    requiresDeposit: s.deposit ?? false,
    demo: true,
  }))
  const services = [...realServices, ...extra]
  // Especialidades que o catálogo fictício acrescenta (para remover depois, sem tocar nas reais)
  const demoSpecialties = [...new Set(extra.map((s) => s.category))].filter((c) => !business.specialties.includes(c))

  const clients: Client[] = DEMO_CLIENTS.map((first, i) => ({
    id: uid(),
    businessId: business.id,
    name: `${first} (fictícia)`,
    phone: `119990000${pad(i + 10)}`,
    birthDate: `${1985 + (i % 15)}-${pad((i % 12) + 1)}-${pad(((i * 3) % 27) + 1)}`,
    notes: i % 5 === 0 ? 'Prefere horário mais cedo. (dado fictício)' : '',
    preferredDays: i % 3 === 0 ? (['seg', 'qua'] as Weekday[]) : i % 3 === 1 ? (['sex'] as Weekday[]) : [],
    preferredPeriod: (['manha', 'tarde', '', 'noite'] as const)[i % 4],
    contactConsent: i % 7 !== 0,
    demo: true,
    createdAt: created,
  }))

  const members: Member[] = DEMO_MEMBERS.map((m) => ({
    id: uid(),
    businessId: business.id,
    name: `${m.name} (fictícia)`,
    role: 'profissional',
    commissionPercent: m.commission,
    active: true,
    createdAt: created,
    demo: true,
  }))

  // Agenda: começa 12 meses atrás e vai até 14 dias à frente
  const appointments: Appointment[] = []
  const bizCtx = { business: { ...business, services }, appointments, blocks: [] as DB['blocks'] }
  const start = addDays(today, -365)
  const end = addDays(today, 14)
  const payments: Payment[] = []
  const reviews: Review[] = []
  const methods: Payment['method'][] = ['pix', 'cartao', 'dinheiro', 'transferencia']

  for (let d = start; d <= end; d = addDays(d, 1)) {
    const dayKey = weekdayKey(d)
    if (!business.schedule[dayKey].open) continue
    if (rnd() < 0.2) continue // dias mais fracos
    const count = pick([1, 1, 2, 2, 2, 3])
    for (let k = 0; k < count; k++) {
      const service = pick(services)
      const slots = availableSlots(bizCtx, service, d)
      if (slots.length === 0) continue
      const time = pick(slots)
      // evita o mesmo horário duas vezes no dia
      if (findConflict(bizCtx, { date: d, time, duration: service.duration, prepTime: service.prepTime })) continue

      const future = d >= today
      let status: Appointment['status']
      if (future) status = rnd() < 0.7 ? 'confirmado' : 'pendente'
      else {
        const r = rnd()
        status = r < 0.88 ? 'concluido' : r < 0.93 ? 'cancelado_cliente' : r < 0.95 ? 'cancelado_profissional' : r < 0.98 ? 'nao_compareceu' : 'reagendado'
      }
      const client = pick(clients)
      const useMember = rnd() < 0.35
      const member = useMember ? pick(members) : undefined
      const id = uid()
      const appt: Appointment = {
        id,
        businessId: business.id,
        clientId: client.id,
        serviceId: service.id,
        date: d,
        time,
        duration: service.duration,
        prepTime: service.prepTime,
        price: service.price,
        paymentExpected: 'pix',
        notes: '',
        status,
        technical: {},
        professionalId: member?.id,
        history: [{ at: `${d}T08:00:00`, action: 'Agendamento criado (dado fictício)', by: 'sistema' }],
        demo: true,
        createdAt: `${d}T08:00:00`,
      }
      if (status === 'concluido') {
        appt.history.push({ at: `${d}T${time}:00`, action: 'Atendimento concluído', by: 'profissional' })
        const paid = rnd() < 0.95 ? service.price : Math.round(service.price / 2)
        payments.push({ id: uid(), businessId: business.id, appointmentId: id, amount: paid, date: d, method: pick(methods), demo: true })
        if (rnd() < 0.4) {
          const rating = pick([5, 5, 5, 4, 4, 4, 3, 2])
          reviews.push({
            id: uid(),
            businessId: business.id,
            appointmentId: id,
            clientId: client.id,
            rating,
            comment: pick(REVIEW_COMMENTS),
            response: rnd() < 0.5 ? 'Obrigada pelo carinho! Até a próxima.' : '',
            createdAt: `${d}T18:00:00`,
            demo: true,
          })
        }
      } else if (status === 'cancelado_cliente') {
        appt.history.push({ at: `${d}T10:00:00`, action: 'Cancelado pela cliente', by: 'cliente', reason: 'Imprevisto (dado fictício)' })
      } else if (status === 'cancelado_profissional') {
        appt.history.push({ at: `${d}T10:00:00`, action: 'Cancelado pela profissional', by: 'profissional', reason: 'Agenda ajustada' })
      } else if (status === 'nao_compareceu') {
        appt.history.push({ at: `${d}T${time}:00`, action: 'Não compareceu', by: 'sistema' })
      }
      appointments.push(appt)
    }
  }

  // Receitas avulsas (uma ou duas por mês)
  const expenses: Expense[] = []
  const manualRevenue: Payment[] = []
  for (let i = 11; i >= 0; i--) {
    const [y, m] = today.split('-').map(Number)
    const first = `${new Date(y, m - 1 - i, 1).getFullYear()}-${pad(new Date(y, m - 1 - i, 1).getMonth() + 1)}`
    const monthDays = (dd: number) => `${first}-${pad(dd)}`
    const inPast = (iso: string) => iso <= today

    // receitas avulsas
    for (let k = 0; k < between(1, 2); k++) {
      const date = monthDays(between(2, 27))
      if (!inPast(date)) continue
      manualRevenue.push({
        id: uid(),
        businessId: business.id,
        appointmentId: '',
        amount: between(60, 140),
        date,
        method: pick(methods),
        description: pick(MANUAL_REVENUE),
        category: 'Venda de produto',
        note: '(dado fictício)',
        demo: true,
      })
    }

    // despesas recorrentes do mês
    const monthRevenue = [...payments, ...manualRevenue]
      .filter((p) => p.date.startsWith(first))
      .reduce((s, p) => s + p.amount, 0)
    const recurring: { day: number; description: string; category: string; amount: number }[] = [
      { day: 5, description: 'Aluguel da sala', category: 'Aluguel', amount: 1500 },
      { day: 12, description: EXPENSE_PRODUCTS[i % EXPENSE_PRODUCTS.length], category: 'Produtos', amount: between(160, 320) },
      { day: 18, description: 'Anúncios em redes sociais', category: 'Marketing', amount: between(120, 260) },
      { day: 22, description: EXPENSE_PRODUCTS[(i + 2) % EXPENSE_PRODUCTS.length], category: 'Produtos', amount: between(90, 200) },
      { day: 25, description: 'Taxas da maquininha', category: 'Taxas de pagamento', amount: Math.round(monthRevenue * 0.025) },
      { day: 28, description: 'Impostos (Simples)', category: 'Impostos', amount: Math.round(monthRevenue * 0.04) },
    ]
    if (i % 4 === 2) recurring.push({ day: 9, description: 'Compra de equipamento', category: 'Equipamentos', amount: 480 })
    recurring.forEach((r) => {
      const date = monthDays(r.day)
      if (!inPast(date) || r.amount <= 0) return
      expenses.push({
        id: uid(),
        businessId: business.id,
        description: r.description,
        category: r.category,
        amount: r.amount,
        date,
        method: 'pix',
        note: '(dado fictício)',
        createdAt: `${date}T09:00:00`,
        demo: true,
      })
    })
  }

  return { services, demoSpecialties, clients, members, appointments, payments: [...payments, ...manualRevenue], expenses, reviews }
}
