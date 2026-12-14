import type { User as AuthUser } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { CardAccent, CardIconKey, LoyaltyModel } from './types'
import { defaultSchedule, digitsOnly, emptyDB, slugify } from './db'
import type { Appointment, Block, Business, DB, Review, User } from './types'

// Cada coleção do app vira uma tabela no Supabase, com o registro guardado em jsonb.
type CollectionKey = Exclude<keyof DB, 'users' | 'sessionUserId' | 'businesses'>

export const TABLES: Record<CollectionKey, string> = {
  clients: 'clients',
  appointments: 'appointments',
  payments: 'payments',
  blocks: 'blocks',
  expenses: 'expenses',
  reviews: 'reviews',
  loyaltyMovements: 'loyalty_movements',
  members: 'members',
  automations: 'automations',
}

const COLLECTIONS = Object.keys(TABLES) as CollectionKey[]
const PAGE = 1000
const CHUNK = 500

// Automações não têm id próprio: a chave da mensagem faz esse papel
const rowId = (key: CollectionKey, row: Record<string, unknown>) => String(key === 'automations' ? row.key : row.id)

export function toAppUser(u: AuthUser): User {
  const meta = (u.user_metadata ?? {}) as Record<string, string>
  return {
    id: u.id,
    name: meta.name || u.email?.split('@')[0] || '',
    phone: meta.phone || '',
    email: u.email ?? '',
    passwordHash: '',
    salt: '',
    createdAt: u.created_at,
  }
}

async function fetchAll(table: string, businessId: string) {
  const rows: unknown[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select('data')
      .eq('business_id', businessId)
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...data.map((r) => r.data))
    if (data.length < PAGE) return rows
  }
}

/** Garante que a conta tenha um negócio (criado no primeiro acesso, com os dados do cadastro). */
async function ensureBusiness(u: AuthUser): Promise<Business> {
  const { data: existing, error } = await supabase.from('businesses').select('data').eq('owner_id', u.id).maybeSingle()
  if (error) throw error
  if (existing) return existing.data as Business

  const meta = (u.user_metadata ?? {}) as Record<string, string>
  const name = (meta.business_name || 'Meu negócio').trim()
  const base = slugify(name)
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? base : `${base}-${n}`
    const business: Business = {
      id: crypto.randomUUID(),
      ownerId: u.id,
      name,
      slug,
      description: '',
      city: '',
      address: '',
      homeService: false,
      phone: digitsOnly(meta.phone || ''),
      specialties: [],
      teamMode: 'solo',
      wantsTeamMembers: false,
      services: [],
      schedule: defaultSchedule(),
      onboardingCompleted: false,
      createdAt: new Date().toISOString(),
    }
    const { error: insertError } = await supabase.from('businesses').insert({ id: business.id, owner_id: u.id, slug, data: business })
    if (!insertError) return business
    if (insertError.code !== '23505') throw insertError // 23505 = endereço da página já em uso: tenta o próximo
    const { data: again } = await supabase.from('businesses').select('data').eq('owner_id', u.id).maybeSingle()
    if (again) return again.data as Business
  }
  throw new Error('Não foi possível criar o endereço da sua página.')
}

/** Carrega tudo do negócio da profissional logada. */
export async function loadWorkspace(u: AuthUser): Promise<DB> {
  const business = await ensureBusiness(u)
  const lists = await Promise.all(COLLECTIONS.map((k) => fetchAll(TABLES[k], business.id)))
  const db = emptyDB()
  db.users = [toAppUser(u)]
  db.sessionUserId = u.id
  db.businesses = [business]
  COLLECTIONS.forEach((k, i) => {
    ;(db[k] as unknown[]) = lists[i]
  })
  return db
}

/** Envia ao banco só o que mudou entre dois estados do app, para o negócio informado. */
export async function pushChanges(prev: DB, next: DB, businessId: string) {
  const prevBiz = prev.businesses.find((b) => b.id === businessId)
  const nextBiz = next.businesses.find((b) => b.id === businessId)
  if (nextBiz && JSON.stringify(prevBiz) !== JSON.stringify(nextBiz)) {
    const { error } = await supabase.from('businesses').update({ slug: nextBiz.slug, data: nextBiz }).eq('id', businessId)
    if (error) throw error
  }

  for (const key of COLLECTIONS) {
    if (prev[key] === next[key]) continue
    const own = (rows: DB[typeof key]) =>
      new Map(
        (rows as unknown as Record<string, unknown>[])
          .filter((r) => key === 'automations' || r.businessId === businessId)
          .map((r) => [rowId(key, r), r] as const),
      )
    const before = own(prev[key])
    const after = own(next[key])

    const upserts = [...after].filter(([id, row]) => JSON.stringify(before.get(id)) !== JSON.stringify(row))
    const deletes = [...before.keys()].filter((id) => !after.has(id))
    const table = TABLES[key]

    for (let i = 0; i < upserts.length; i += CHUNK) {
      const rows = upserts.slice(i, i + CHUNK).map(([id, data]) => ({ business_id: businessId, id, data }))
      const { error } = await supabase.from(table).upsert(rows)
      if (error) throw error
    }
    for (let i = 0; i < deletes.length; i += CHUNK) {
      const { error } = await supabase.from(table).delete().eq('business_id', businessId).in('id', deletes.slice(i, i + CHUNK))
      if (error) throw error
    }
  }
}

export type PublicCatalog = { business: Business; appointments: Appointment[]; blocks: Block[]; reviews: Review[] }

export async function fetchPublicCatalog(slug: string): Promise<PublicCatalog | null> {
  const { data, error } = await supabase.rpc('get_public_catalog', { p_slug: slug })
  if (error) throw error
  return (data as PublicCatalog | null) ?? null
}

export async function bookPublic(slug: string, input: { name: string; phone: string; serviceId: string; date: string; time: string; consent: boolean }) {
  const { data, error } = await supabase.rpc('book_public', {
    p_slug: slug,
    p_service_id: input.serviceId,
    p_date: input.date,
    p_time: input.time,
    p_name: input.name,
    p_phone: input.phone,
    p_consent: input.consent,
  })
  if (error) return { ok: false as const, error: error.message || 'Não foi possível agendar agora. Tente de novo.' }
  return { ok: true as const, value: data as Appointment }
}

/** Traduz as mensagens do login do Supabase. */
export function authMessage(message: string) {
  const m = message.toLowerCase()
  if (m.includes('invalid login')) return 'E-mail ou senha incorretos.'
  if (m.includes('email not confirmed')) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
  if (m.includes('already registered') || m.includes('already been registered')) return 'Já existe uma conta com este e-mail.'
  if (m.includes('password')) return 'A senha deve ter pelo menos 6 caracteres.'
  if (m.includes('database error saving new user') || m.includes('termos de uso')) return 'Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.'
  if (m.includes('email')) return 'Informe um e-mail válido.'
  return 'Não foi possível concluir agora. Tente de novo.'
}

/** Registro de acesso (Marco Civil, art. 15). Falha aqui não impede o uso do app. */
export function logAccess(event: 'login' | 'cadastro' | 'sessao') {
  void supabase.rpc('log_access', { p_event: event }).then(({ error }) => {
    if (error) console.error('[beautify] falha ao registrar acesso', error)
  })
}

/** Exclui a conta da profissional logada e, em cascata, todos os dados do negócio. */
export async function deleteMyAccount() {
  const { error } = await supabase.rpc('delete_my_account')
  if (error) throw error
  await supabase.auth.signOut({ scope: 'local' })
}

/** Cópia de todos os dados do negócio da profissional (portabilidade, LGPD art. 18, V). */
export function buildExport(db: DB, consents: unknown[]) {
  const business = db.businesses.find((b) => b.ownerId === db.sessionUserId)
  const own = <T extends { businessId?: string }>(rows: T[]) => rows.filter((r) => !business || r.businessId === undefined || r.businessId === business.id)
  const user = db.users[0]
  return {
    geradoEm: new Date().toISOString(),
    conta: user ? { id: user.id, nome: user.name, email: user.email, telefone: user.phone, criadaEm: user.createdAt } : null,
    aceites: consents,
    negocio: business ?? null,
    clientes: own(db.clients),
    agendamentos: own(db.appointments),
    pagamentos: own(db.payments),
    bloqueios: own(db.blocks),
    despesas: own(db.expenses),
    avaliacoes: own(db.reviews),
    fidelidade: own(db.loyaltyMovements),
    equipe: own(db.members),
    automacoes: db.automations,
  }
}

export type LoyaltyCardView = {
  cardName: string
  icon: CardIconKey
  accent: CardAccent
  model: LoyaltyModel
  target: number
  reward: string
  validityDays: number
  firstName: string
  balance: number | null
  ready: boolean
  progress: number
  movements: { at: string; kind: 'acumulo' | 'resgate'; units: number; description: string }[]
}

/** Cartão da cliente pelo token pessoal. Devolve null se o token não existir. */
export async function fetchLoyaltyCard(slug: string, token: string): Promise<LoyaltyCardView | null> {
  const { data, error } = await supabase.rpc('get_loyalty_card', { p_slug: slug, p_token: token })
  if (error) throw error
  return (data as LoyaltyCardView | null) ?? null
}

// Situação de acesso do negócio: teste, assinatura ativa, pagamento pendente ou cancelada
export type Access = {
  status: 'trial' | 'active' | 'past_due' | 'canceled'
  trialEndsAt: string | null
  allowed: boolean
}

/** Lê a assinatura do negócio. O banco é quem decide o acesso de verdade; isto só orienta a tela. */
export async function fetchAccess(businessId: string): Promise<Access | null> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('status, trial_ends_at')
    .eq('business_id', businessId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const trialEndsAt = data.trial_ends_at as string
  const status = data.status as Access['status']
  const trialActive = status === 'trial' && new Date(trialEndsAt).getTime() > Date.now()
  return { status, trialEndsAt, allowed: status === 'active' || trialActive }
}
