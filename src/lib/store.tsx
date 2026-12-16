import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { buildDemoData, digitsOnly, emptyDB, nowISO, todayISO, uid } from './db'
import { supabase } from './supabase'
import { authMessage, bookPublic, fetchAccess, fetchPublicCatalog, loadWorkspace, logAccess, pushChanges, type Access } from './remote'
import { LEGAL } from './legal'
import { findConflict, formatDateBR, STATUS_LABEL } from './scheduling'
import type { Appointment, AutomationConfig, CatalogTheme, Block, Business, Client, DB, Expense, HistoryEntry, LoyaltyConfig, LoyaltyMovement, Member, Payment, Review, Service, User } from './types'
import { accrualFor, getLoyalty, hasAccrual, loyaltyBalance, newCardToken } from './loyalty'

export type Result<T = void> = { ok: true; value: T } | { ok: false; error: string }

export type ClientInput = Pick<Client, 'name' | 'phone'> & Partial<Pick<Client, 'email' | 'birthDate' | 'notes' | 'preferredDays' | 'preferredPeriod' | 'contactConsent'>>

export type ServiceInput = Omit<Service, 'id'>

export type AppointmentAction =
  | { type: 'confirmar' }
  | { type: 'cancelar_cliente' | 'cancelar_profissional'; reason: string }
  | { type: 'nao_compareceu' }
  | { type: 'reagendar'; date: string; time: string; reason: string }
  | { type: 'concluir'; technical: Record<string, string>; amount: number; method: Payment['method'] | '' }

export type SyncStatus = 'ok' | 'saving' | 'error'

type Store = {
  db: DB
  ready: boolean // sessão verificada e dados carregados
  syncStatus: SyncStatus
  user: User | null
  business: Business | null
  access: Access | null
  signUp: (input: { name: string; email: string; phone: string; password: string; businessName: string; acceptedTerms: boolean }) => Promise<Result<{ needsConfirmation: boolean }>>
  signIn: (email: string, password: string) => Promise<Result<Business | null>>
  signOut: () => void
  updateBusiness: (patch: Partial<Business>) => void
  getBusinessBySlug: (slug: string) => Business | undefined
  loadPublicCatalog: (slug: string) => Promise<boolean>
  addService: (service: ServiceInput) => void
  updateService: (id: string, service: ServiceInput) => void
  removeService: (id: string) => void
  addClient: (input: ClientInput) => Result<Client>
  updateClient: (id: string, input: ClientInput) => Result
  markReturnContact: (clientId: string, serviceId: string, sent: boolean) => void
  createAppointment: (input: { clientId: string; serviceId: string; date: string; time: string; paymentExpected: Appointment['paymentExpected']; notes: string; professionalId?: string }) => Result<Appointment>
  addPayment: (input: { appointmentId: string; amount: number; method: Payment['method']; date: string }) => Result
  addRevenue: (input: { description: string; category: string; note: string; amount: number; method: Payment['method']; date: string }) => Result
  addExpense: (input: Omit<Expense, 'id' | 'businessId' | 'createdAt'>) => Result
  updateExpense: (id: string, input: Omit<Expense, 'id' | 'businessId' | 'createdAt'>) => Result
  updateLoyalty: (config: LoyaltyConfig) => Result
  redeemReward: (clientId: string) => Result
  ensureCardToken: (clientId: string) => string
  regenerateCardToken: (clientId: string) => string
  addReview: (appointmentId: string, rating: number, comment: string) => Result
  respondReview: (id: string, response: string) => Result
  addMember: (input: Omit<Member, 'id' | 'businessId' | 'createdAt'>) => Result
  updateMember: (id: string, input: Omit<Member, 'id' | 'businessId' | 'createdAt'>) => Result
  updateAutomation: (config: AutomationConfig) => Result
  updateCatalogTheme: (theme: CatalogTheme) => Result
  applyAppointmentAction: (id: string, action: AppointmentAction) => Result
  addBlock: (input: Pick<Block, 'date' | 'start' | 'end' | 'reason'>) => Result
  removeBlock: (id: string) => void
  publicBook: (slug: string, input: { name: string; phone: string; serviceId: string; date: string; time: string; consent: boolean }) => Promise<Result<Appointment>>
  seedDemo: () => void
  clearDemo: () => void
}

const StoreContext = createContext<Store | null>(null)

const historyEntry = (action: string, by: HistoryEntry['by'] = 'profissional', reason?: string): HistoryEntry => ({
  at: nowISO(),
  action,
  by,
  reason: reason || undefined,
})

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(emptyDB)
  const [ready, setReady] = useState(false)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('ok')
  const [access, setAccess] = useState<Access | null>(null)
  // Referência ao estado mais recente, usada para validar regras antes de gravar
  const dbRef = useRef(db)
  dbRef.current = db
  // Último estado que já está no banco; a diferença para o estado atual é o que falta enviar
  const syncedRef = useRef<DB>(db)
  const queueRef = useRef<Promise<void>>(Promise.resolve())

  // Troca o estado inteiro de uma vez, como se ele já estivesse salvo (carregamentos do banco)
  const replaceFromServer = useCallback((next: DB) => {
    syncedRef.current = next
    setDb(next)
  }, [])

  const loadForUser = useCallback(
    async (authUser: Parameters<typeof loadWorkspace>[0]) => {
      const next = await loadWorkspace(authUser)
      replaceFromServer(next)
      const bizId = next.businesses[0]?.id
      if (bizId) setAccess(await fetchAccess(bizId).catch(() => null))
      return next
    },
    [replaceFromServer],
  )

  // Sessão salva no navegador: ao abrir o app, carrega os dados do Supabase
  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(async ({ data }) => {
      try {
        if (data.session?.user) {
          await loadForUser(data.session.user)
          logAccess('sessao')
        }
      } catch (err) {
        console.error('[beautify] falha ao carregar os dados', err)
      } finally {
        if (alive) setReady(true)
      }
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        replaceFromServer(emptyDB())
        setAccess(null)
      }
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [loadForUser, replaceFromServer])

  // Cada alteração feita no app vai para o banco, em ordem
  useEffect(() => {
    const prev = syncedRef.current
    if (prev === db) return
    syncedRef.current = db
    const bizId = db.businesses.find((b) => b.ownerId === db.sessionUserId)?.id
    if (!db.sessionUserId || !bizId) return
    setSyncStatus('saving')
    queueRef.current = queueRef.current
      .then(() => pushChanges(prev, db, bizId))
      .then(() => setSyncStatus('ok'))
      .catch((err) => {
        console.error('[beautify] falha ao salvar', err)
        setSyncStatus('error')
      })
  }, [db])

  const user = useMemo(() => db.users.find((u) => u.id === db.sessionUserId) ?? null, [db])
  const business = useMemo(() => (user ? db.businesses.find((b) => b.ownerId === user.id) ?? null : null), [db, user])

  // Atualiza apenas o negócio da sessão atual
  const mapOwnBusiness = (prev: DB, fn: (b: Business) => Business): DB => ({
    ...prev,
    businesses: prev.businesses.map((b) => (b.ownerId === prev.sessionUserId ? fn(b) : b)),
  })

  const ownBusinessId = (prev: DB) => prev.businesses.find((b) => b.ownerId === prev.sessionUserId)?.id

  const signUp: Store['signUp'] = useCallback(
    async ({ name, email, phone, password, businessName, acceptedTerms }) => {
      const cleanPhone = digitsOnly(phone)
      if (!acceptedTerms) return { ok: false, error: 'Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.' }
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) return { ok: false, error: 'Informe um e-mail válido.' }
      if (cleanPhone.length < 10) return { ok: false, error: 'Informe um telefone válido com DDD.' }
      if (password.length < 6) return { ok: false, error: 'A senha deve ter pelo menos 6 caracteres.' }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          // As versões aceitas ficam na conta e o banco guarda a prova do aceite (tabela consents)
          data: {
            name: name.trim(),
            phone: cleanPhone,
            business_name: businessName.trim(),
            terms_version: LEGAL.termsVersion,
            privacy_version: LEGAL.privacyVersion,
            terms_accepted_at: new Date().toISOString(),
          },
          emailRedirectTo: `${window.location.origin}/onboarding`,
        },
      })
      if (error) return { ok: false, error: authMessage(error.message) }
      // E-mail já cadastrado: o Supabase responde sem erro, mas sem identidades
      if (data.user && data.user.identities?.length === 0) return { ok: false, error: 'Já existe uma conta com este e-mail.' }
      if (!data.session || !data.user) return { ok: true, value: { needsConfirmation: true } }
      logAccess('cadastro')
      try {
        await loadForUser(data.user)
      } catch {
        return { ok: false, error: 'Conta criada, mas não foi possível preparar o seu painel. Tente entrar de novo.' }
      }
      return { ok: true, value: { needsConfirmation: false } }
    },
    [loadForUser],
  )

  const signIn: Store['signIn'] = useCallback(
    async (email, password) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) return { ok: false, error: authMessage(error.message) }
      logAccess('login')
      try {
        const next = await loadForUser(data.user)
        return { ok: true, value: next.businesses[0] ?? null }
      } catch {
        return { ok: false, error: 'Não foi possível carregar os seus dados. Tente de novo.' }
      }
    },
    [loadForUser],
  )

  const signOut = useCallback(() => {
    replaceFromServer(emptyDB())
    void supabase.auth.signOut()
  }, [replaceFromServer])

  const updateBusiness: Store['updateBusiness'] = useCallback((patch) => {
    setDb((prev) => mapOwnBusiness(prev, (b) => ({ ...b, ...patch })))
  }, [])

  const getBusinessBySlug = useCallback((slug: string) => db.businesses.find((b) => b.slug === slug), [db.businesses])

  // Página pública: traz do banco só o catálogo e os horários ocupados (sem dados de clientes)
  const loadPublicCatalog: Store['loadPublicCatalog'] = useCallback(async (slug) => {
    const own = dbRef.current.businesses.find((b) => b.ownerId === dbRef.current.sessionUserId)
    if (own?.slug === slug) return true
    const catalog = await fetchPublicCatalog(slug)
    if (!catalog) return false
    const id = catalog.business.id
    const keep = <T extends { businessId: string }>(rows: T[]) => rows.filter((r) => r.businessId !== id)
    setDb((prev) => ({
      ...prev,
      businesses: [...prev.businesses.filter((b) => b.id !== id), catalog.business],
      appointments: [...keep(prev.appointments), ...catalog.appointments],
      blocks: [...keep(prev.blocks), ...catalog.blocks],
      reviews: [...keep(prev.reviews), ...catalog.reviews],
    }))
    return true
  }, [])

  // ---- Serviços ----
  const addService: Store['addService'] = useCallback((service) => {
    setDb((prev) => mapOwnBusiness(prev, (b) => ({ ...b, services: [...b.services, { ...service, id: uid() }] })))
  }, [])

  const updateService: Store['updateService'] = useCallback((id, service) => {
    setDb((prev) => mapOwnBusiness(prev, (b) => ({ ...b, services: b.services.map((s) => (s.id === id ? { ...service, id } : s)) })))
  }, [])

  const removeService: Store['removeService'] = useCallback((id) => {
    // O histórico guarda o nome e o valor no momento do atendimento; o serviço pode sair do catálogo.
    setDb((prev) => mapOwnBusiness(prev, (b) => ({ ...b, services: b.services.filter((s) => s.id !== id) })))
  }, [])

  // ---- Clientes ----
  const addClient: Store['addClient'] = useCallback((input) => {
    const bizId = ownBusinessId(dbRef.current)
    if (!bizId) return { ok: false, error: 'Negócio não encontrado.' }
    const phone = digitsOnly(input.phone)
    if (!input.name.trim()) return { ok: false, error: 'Informe o nome da cliente.' }
    if (phone.length < 10) return { ok: false, error: 'Informe um telefone válido com DDD.' }
    if (dbRef.current.clients.some((c) => c.businessId === bizId && digitsOnly(c.phone) === phone && !c.demo)) {
      return { ok: false, error: 'Já existe uma cliente com este telefone.' }
    }
    const client: Client = {
      id: uid(),
      businessId: bizId,
      name: input.name.trim(),
      phone,
      email: input.email?.trim() || undefined,
      birthDate: input.birthDate || undefined,
      notes: input.notes ?? '',
      preferredDays: input.preferredDays ?? [],
      preferredPeriod: input.preferredPeriod ?? '',
      contactConsent: input.contactConsent ?? false,
      createdAt: nowISO(),
    }
    setDb((prev) => ({ ...prev, clients: [...prev.clients, client] }))
    return { ok: true, value: client }
  }, [])

  // Marca (ou desmarca) que a mensagem de retorno de um serviço já foi enviada para a cliente
  const markReturnContact: Store['markReturnContact'] = useCallback((clientId, serviceId, sent) => {
    setDb((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => {
        if (c.id !== clientId) return c
        const next = { ...(c.returnContacts ?? {}) }
        if (sent) next[serviceId] = nowISO()
        else delete next[serviceId]
        return { ...c, returnContacts: next }
      }),
    }))
  }, [])

  const updateClient: Store['updateClient'] = useCallback((id, input) => {
    if (!input.name.trim()) return { ok: false, error: 'Informe o nome da cliente.' }
    setDb((prev) => ({
      ...prev,
      clients: prev.clients.map((c) =>
        c.id === id
          ? {
              ...c,
              name: input.name.trim(),
              phone: digitsOnly(input.phone),
              email: input.email?.trim() || undefined,
              birthDate: input.birthDate || undefined,
              notes: input.notes ?? c.notes,
              preferredDays: input.preferredDays ?? c.preferredDays,
              preferredPeriod: input.preferredPeriod ?? c.preferredPeriod,
              contactConsent: input.contactConsent ?? c.contactConsent,
            }
          : c,
      ),
    }))
    return { ok: true, value: undefined }
  }, [])

  // ---- Agenda ----
  const createAppointment: Store['createAppointment'] = useCallback((input) => {
    const cur = dbRef.current
    const bizId = ownBusinessId(cur)
    const biz = cur.businesses.find((b) => b.id === bizId)
    const service = biz?.services.find((s) => s.id === input.serviceId)
    if (!biz || !service) return { ok: false, error: 'Selecione um serviço.' }
    const conflict = findConflict(
      { business: biz, appointments: cur.appointments, blocks: cur.blocks },
      { date: input.date, time: input.time, duration: service.duration, prepTime: service.prepTime },
    )
    if (conflict) return { ok: false, error: conflict }
    const createdAt = nowISO()
    const appt: Appointment = {
      id: uid(),
      businessId: biz.id,
      clientId: input.clientId,
      serviceId: service.id,
      date: input.date,
      time: input.time,
      duration: service.duration,
      prepTime: service.prepTime,
      price: service.price,
      professionalId: input.professionalId || undefined,
      paymentExpected: input.paymentExpected,
      notes: input.notes.trim(),
      status: 'confirmado',
      technical: {},
      history: [historyEntry(`Agendado para ${formatDateBR(input.date)} às ${input.time}`)],
      createdAt,
    }
    setDb((prev) => ({ ...prev, appointments: [...prev.appointments, appt] }))
    return { ok: true, value: appt }
  }, [])

  const applyAppointmentAction: Store['applyAppointmentAction'] = useCallback((id, action) => {
    const cur = dbRef.current
    const appt = cur.appointments.find((a) => a.id === id)
    if (!appt) return { ok: false, error: 'Agendamento não encontrado.' }
    const biz = cur.businesses.find((b) => b.id === appt.businessId)
    if (!biz) return { ok: false, error: 'Negócio não encontrado.' }
    const set = (patch: Partial<Appointment>, entry: HistoryEntry, extra: Partial<DB> = {}) =>
      setDb((prev) => ({
        ...prev,
        ...extra,
        appointments: (extra.appointments ?? prev.appointments).map((a) => (a.id === id ? { ...a, ...patch, history: [...a.history, entry] } : a)),
      }))

    if (action.type === 'confirmar') {
      if (appt.status !== 'pendente') return { ok: false, error: 'Só agendamentos pendentes podem ser confirmados.' }
      set({ status: 'confirmado' }, historyEntry('Confirmado'))
      return { ok: true, value: undefined }
    }

    if (action.type === 'cancelar_cliente' || action.type === 'cancelar_profissional') {
      if (!(appt.status === 'pendente' || appt.status === 'confirmado')) return { ok: false, error: 'Este atendimento não pode ser cancelado.' }
      const by = action.type === 'cancelar_cliente' ? 'cliente' : 'profissional'
      const label = action.type === 'cancelar_cliente' ? STATUS_LABEL.cancelado_cliente : STATUS_LABEL.cancelado_profissional
      const status = action.type === 'cancelar_cliente' ? 'cancelado_cliente' : 'cancelado_profissional'
      set({ status }, historyEntry(label, by, action.reason))
      return { ok: true, value: undefined }
    }

    if (action.type === 'nao_compareceu') {
      if (!(appt.status === 'pendente' || appt.status === 'confirmado')) return { ok: false, error: 'Status não aplicável.' }
      set({ status: 'nao_compareceu' }, historyEntry(STATUS_LABEL.nao_compareceu))
      return { ok: true, value: undefined }
    }

    if (action.type === 'reagendar') {
      if (!(appt.status === 'pendente' || appt.status === 'confirmado')) return { ok: false, error: 'Este atendimento não pode ser reagendado.' }
      const service = biz.services.find((s) => s.id === appt.serviceId)
      const duration = service?.duration ?? appt.duration
      const prep = service?.prepTime ?? appt.prepTime
      const conflict = findConflict(
        { business: biz, appointments: cur.appointments, blocks: cur.blocks },
        { date: action.date, time: action.time, duration, prepTime: prep, ignoreAppointmentId: id },
      )
      if (conflict) return { ok: false, error: conflict }
      const from = `${formatDateBR(appt.date)} às ${appt.time}`
      const to = `${formatDateBR(action.date)} às ${action.time}`
      // O registro original permanece com o status "Reagendado"; o novo horário vira outro registro vinculado.
      const moved: Appointment = {
        ...appt,
        id: uid(),
        date: action.date,
        time: action.time,
        status: 'confirmado',
        technical: {},
        history: [historyEntry(`Reagendado a partir de ${from}`, 'profissional', action.reason)],
        createdAt: nowISO(),
      }
      set({ status: 'reagendado' }, historyEntry(`Reagendado de ${from} para ${to}`, 'profissional', action.reason), {
        appointments: [...cur.appointments, moved],
      })
      return { ok: true, value: undefined }
    }

    if (action.type === 'concluir') {
      if (!(appt.status === 'pendente' || appt.status === 'confirmado')) return { ok: false, error: 'Este atendimento não pode ser concluído.' }
      const payment: Payment | null =
        action.amount > 0 && action.method
          ? { id: uid(), businessId: biz.id, appointmentId: id, amount: action.amount, date: todayISO(), method: action.method }
          : null
      // Fidelidade: gera selos/pontos uma única vez por atendimento
      const service = biz.services.find((s) => s.id === appt.serviceId)
      const accrual = accrualFor(getLoyalty(biz), appt, service)
      const movement: LoyaltyMovement | null =
        accrual && !hasAccrual(cur.loyaltyMovements, id)
          ? { id: uid(), businessId: biz.id, clientId: appt.clientId, appointmentId: id, kind: 'acumulo', units: accrual.units, description: accrual.description, at: nowISO() }
          : null
      setDb((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === id ? { ...a, status: 'concluido', technical: action.technical, history: [...a.history, historyEntry('Atendimento concluído')] } : a,
        ),
        payments: payment ? [...prev.payments, payment] : prev.payments,
        loyaltyMovements: movement ? [...prev.loyaltyMovements, movement] : prev.loyaltyMovements,
      }))
      return { ok: true, value: undefined }
    }

    return { ok: false, error: 'Ação desconhecida.' }
  }, [])

  // ---- Bloqueios ----
  const addBlock: Store['addBlock'] = useCallback((input) => {
    const cur = dbRef.current
    const bizId = ownBusinessId(cur)
    if (!bizId) return { ok: false, error: 'Negócio não encontrado.' }
    const toM = (t: string) => {
      const [h, m] = t.split(':').map(Number)
      return h * 60 + m
    }
    if (toM(input.start) >= toM(input.end)) return { ok: false, error: 'O fim do bloqueio deve ser depois do início.' }
    const block: Block = { id: uid(), businessId: bizId, ...input, reason: input.reason.trim(), createdAt: nowISO() }
    setDb((prev) => ({ ...prev, blocks: [...prev.blocks, block] }))
    return { ok: true, value: undefined }
  }, [])

  const removeBlock: Store['removeBlock'] = useCallback((id) => {
    setDb((prev) => ({ ...prev, blocks: prev.blocks.filter((b) => b.id !== id) }))
  }, [])

  // ---- Página pública (sem sessão) ----
  const publicBook: Store['publicBook'] = useCallback(
    async (slug, input) => {
      if (!input.name.trim()) return { ok: false, error: 'Informe seu nome.' }
      if (digitsOnly(input.phone).length < 10) return { ok: false, error: 'Informe um telefone válido com DDD.' }
      if (!input.consent) return { ok: false, error: 'Autorize o contato pelo WhatsApp para confirmar o agendamento.' }
      const res = await bookPublic(slug, input)
      if (!res.ok) return res
      const cur = dbRef.current
      const own = cur.businesses.find((b) => b.ownerId === cur.sessionUserId)
      if (own?.slug === slug) {
        // A própria profissional testando a página: recarrega para ver a cliente e o pedido completos
        const { data } = await supabase.auth.getUser()
        if (data.user) await loadForUser(data.user)
      } else {
        setDb((prev) => ({ ...prev, appointments: [...prev.appointments, res.value] }))
      }
      return res
    },
    [loadForUser],
  )

  // ---- Financeiro ----
  const ownBizNow = () => {
    const cur = dbRef.current
    return cur.businesses.find((b) => b.ownerId === cur.sessionUserId) ?? null
  }

  const addPayment: Store['addPayment'] = useCallback((input) => {
    const biz = ownBizNow()
    if (!biz) return { ok: false, error: 'Negócio não encontrado.' }
    if (!(input.amount > 0)) return { ok: false, error: 'Informe um valor maior que zero.' }
    const appt = dbRef.current.appointments.find((a) => a.id === input.appointmentId)
    if (!appt || appt.businessId !== biz.id) return { ok: false, error: 'Atendimento não encontrado.' }
    if (appt.status !== 'concluido') return { ok: false, error: 'Só é possível receber de atendimentos concluídos.' }
    const paid = dbRef.current.payments.filter((p) => p.appointmentId === appt.id).reduce((s, p) => s + p.amount, 0)
    const remaining = appt.price - paid
    if (input.amount > remaining + 0.001) return { ok: false, error: `O valor excede o saldo de ${remaining.toFixed(2).replace('.', ',')}.` }
    const payment: Payment = { id: uid(), businessId: biz.id, appointmentId: appt.id, amount: input.amount, date: input.date, method: input.method }
    setDb((prev) => ({ ...prev, payments: [...prev.payments, payment] }))
    return { ok: true, value: undefined }
  }, [])

  const addRevenue: Store['addRevenue'] = useCallback((input) => {
    const biz = ownBizNow()
    if (!biz) return { ok: false, error: 'Negócio não encontrado.' }
    if (!input.description.trim()) return { ok: false, error: 'Descreva a receita.' }
    if (!(input.amount > 0)) return { ok: false, error: 'Informe um valor maior que zero.' }
    const payment: Payment = {
      id: uid(),
      businessId: biz.id,
      appointmentId: '',
      amount: input.amount,
      date: input.date,
      method: input.method,
      description: input.description.trim(),
      category: input.category,
      note: input.note.trim(),
    }
    setDb((prev) => ({ ...prev, payments: [...prev.payments, payment] }))
    return { ok: true, value: undefined }
  }, [])

  const expenseError = (input: { description: string; amount: number }) => {
    if (!input.description.trim()) return 'Descreva a despesa.'
    if (!(input.amount > 0)) return 'Informe um valor maior que zero.'
    return null
  }

  const addExpense: Store['addExpense'] = useCallback((input) => {
    const biz = ownBizNow()
    if (!biz) return { ok: false, error: 'Negócio não encontrado.' }
    const err = expenseError(input)
    if (err) return { ok: false, error: err }
    const expense: Expense = { ...input, description: input.description.trim(), note: input.note.trim(), id: uid(), businessId: biz.id, createdAt: nowISO() }
    setDb((prev) => ({ ...prev, expenses: [...prev.expenses, expense] }))
    return { ok: true, value: undefined }
  }, [])

  // Despesas são corrigidas, não apagadas: o registro original fica preservado no histórico do sistema
  const updateExpense: Store['updateExpense'] = useCallback((id, input) => {
    const err = expenseError(input)
    if (err) return { ok: false, error: err }
    setDb((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) => (e.id === id ? { ...e, ...input, description: input.description.trim(), note: input.note.trim() } : e)),
    }))
    return { ok: true, value: undefined }
  }, [])

  // ---- Fidelidade ----
  const updateLoyalty: Store['updateLoyalty'] = useCallback((config) => {
    if (config.model !== 'off' && !(config.target > 0)) return { ok: false, error: 'A meta de recompensa deve ser maior que zero.' }
    if (config.model !== 'off' && !config.reward.trim()) return { ok: false, error: 'Descreva a recompensa.' }
    setDb((prev) => mapOwnBusiness(prev, (b) => ({ ...b, loyalty: config })))
    return { ok: true, value: undefined }
  }, [])

  const ensureCardToken: Store['ensureCardToken'] = useCallback((clientId) => {
    const cur = dbRef.current.clients.find((c) => c.id === clientId)
    if (cur?.loyaltyToken) return cur.loyaltyToken
    const token = newCardToken()
    setDb((prev) => ({ ...prev, clients: prev.clients.map((c) => (c.id === clientId ? { ...c, loyaltyToken: token } : c)) }))
    return token
  }, [])

  const regenerateCardToken: Store['regenerateCardToken'] = useCallback((clientId) => {
    const token = newCardToken()
    setDb((prev) => ({ ...prev, clients: prev.clients.map((c) => (c.id === clientId ? { ...c, loyaltyToken: token } : c)) }))
    return token
  }, [])

  const redeemReward: Store['redeemReward'] = useCallback((clientId) => {
    const cur = dbRef.current
    const biz = ownBizNow()
    if (!biz) return { ok: false, error: 'Negócio não encontrado.' }
    const config = getLoyalty(biz)
    if (config.model === 'off') return { ok: false, error: 'O programa de fidelidade está desativado.' }
    const balance = loyaltyBalance(config, cur.loyaltyMovements, clientId)
    if (balance < config.target) return { ok: false, error: `Saldo insuficiente: ${balance} de ${config.target}.` }
    const movement: LoyaltyMovement = {
      id: uid(),
      businessId: biz.id,
      clientId,
      appointmentId: '',
      kind: 'resgate',
      units: config.target,
      description: `Resgate: ${config.reward}`,
      at: nowISO(),
    }
    setDb((prev) => ({ ...prev, loyaltyMovements: [...prev.loyaltyMovements, movement] }))
    return { ok: true, value: undefined }
  }, [])

  // ---- Avaliações ----
  const addReview: Store['addReview'] = useCallback((appointmentId, rating, comment) => {
    const cur = dbRef.current
    const appt = cur.appointments.find((a) => a.id === appointmentId)
    if (!appt) return { ok: false, error: 'Atendimento não encontrado.' }
    if (appt.status !== 'concluido') return { ok: false, error: 'Só atendimentos concluídos podem ser avaliados.' }
    if (cur.reviews.some((r) => r.appointmentId === appointmentId)) return { ok: false, error: 'Este atendimento já foi avaliado.' }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, error: 'A nota deve ser de 1 a 5 estrelas.' }
    const review: Review = { id: uid(), businessId: appt.businessId, appointmentId, clientId: appt.clientId, rating, comment: comment.trim(), response: '', createdAt: nowISO() }
    setDb((prev) => ({ ...prev, reviews: [...prev.reviews, review] }))
    return { ok: true, value: undefined }
  }, [])

  const respondReview: Store['respondReview'] = useCallback((id, response) => {
    if (!response.trim()) return { ok: false, error: 'Escreva a resposta.' }
    setDb((prev) => ({ ...prev, reviews: prev.reviews.map((r) => (r.id === id ? { ...r, response: response.trim() } : r)) }))
    return { ok: true, value: undefined }
  }, [])

  // ---- Equipe ----
  const addMember: Store['addMember'] = useCallback((input) => {
    const biz = ownBizNow()
    if (!biz) return { ok: false, error: 'Negócio não encontrado.' }
    if (!input.name.trim()) return { ok: false, error: 'Informe o nome.' }
    if (input.commissionPercent < 0 || input.commissionPercent > 100) return { ok: false, error: 'A comissão deve estar entre 0% e 100%.' }
    const member: Member = { ...input, name: input.name.trim(), id: uid(), businessId: biz.id, createdAt: nowISO() }
    setDb((prev) => ({ ...prev, members: [...prev.members, member] }))
    return { ok: true, value: undefined }
  }, [])

  const updateMember: Store['updateMember'] = useCallback((id, input) => {
    if (!input.name.trim()) return { ok: false, error: 'Informe o nome.' }
    if (input.commissionPercent < 0 || input.commissionPercent > 100) return { ok: false, error: 'A comissão deve estar entre 0% e 100%.' }
    setDb((prev) => ({ ...prev, members: prev.members.map((m) => (m.id === id ? { ...m, ...input, name: input.name.trim() } : m)) }))
    return { ok: true, value: undefined }
  }, [])

  // ---- Automações ----
  // Aparência do catálogo público (só cores, formatos e opções de exibição)
  const updateCatalogTheme: Store['updateCatalogTheme'] = useCallback((theme) => {
    const hex = /^#[0-9a-fA-F]{6}$/
    if (!hex.test(theme.primary) || !hex.test(theme.background) || !hex.test(theme.surface) || !hex.test(theme.text)) {
      return { ok: false, error: 'Use cores no formato #RRGGBB.' }
    }
    setDb((prev) => mapOwnBusiness(prev, (b) => ({ ...b, catalogTheme: theme })))
    return { ok: true, value: undefined }
  }, [])

  const updateAutomation: Store['updateAutomation'] = useCallback((config) => {
    if (!config.template.trim()) return { ok: false, error: 'O texto da mensagem não pode ficar vazio.' }
    if (config.template.length > 600) return { ok: false, error: 'Use no máximo 600 caracteres.' }
    setDb((prev) => ({
      ...prev,
      automations: [...prev.automations.filter((a) => a.key !== config.key), { ...config, template: config.template.trim(), timing: config.timing.trim() }],
    }))
    return { ok: true, value: undefined }
  }, [])

  // Carrega 12 meses de operação fictícia. Substitui dados fictícios anteriores; nunca toca nos reais.
  const seedDemo = useCallback(() => {
    setDb((prev) => {
      const biz = prev.businesses.find((b) => b.ownerId === prev.sessionUserId)
      if (!biz) return prev
      const realServices = biz.services.filter((s) => !s.demo)
      // especialidades reais: as que não vieram de dados fictícios anteriores
      const realSpecialties = biz.specialties.filter((s) => !(biz.demoSpecialties ?? []).includes(s))
      const demo = buildDemoData({ ...biz, specialties: realSpecialties }, realServices)
      const bizNext = {
        ...biz,
        services: demo.services,
        specialties: [...new Set([...realSpecialties, ...demo.demoSpecialties])],
        demoSpecialties: demo.demoSpecialties,
      }
      const config = getLoyalty(bizNext)
      // Fidelidade fictícia: acúmulos gerados pelas mesmas regras dos atendimentos reais
      const loyaltyMovements: LoyaltyMovement[] = demo.appointments
        .filter((a) => a.status === 'concluido')
        .flatMap((a) => {
          const acc = accrualFor(config, a, demo.services.find((s) => s.id === a.serviceId))
          return acc
            ? [{ id: uid(), businessId: biz.id, clientId: a.clientId, appointmentId: a.id, kind: 'acumulo' as const, units: acc.units, description: acc.description, at: `${a.date}T12:00:00`, demo: true }]
            : []
        })
      return {
        ...prev,
        businesses: prev.businesses.map((b) => (b.id === biz.id ? bizNext : b)),
        clients: [...prev.clients.filter((c) => !c.demo), ...demo.clients],
        members: [...prev.members.filter((m) => !m.demo), ...demo.members],
        appointments: [...prev.appointments.filter((a) => !a.demo), ...demo.appointments],
        payments: [...prev.payments.filter((p) => !p.demo), ...demo.payments],
        expenses: [...prev.expenses.filter((e) => !e.demo), ...demo.expenses],
        reviews: [...prev.reviews.filter((r) => !r.demo), ...demo.reviews],
        loyaltyMovements: [...prev.loyaltyMovements.filter((m) => !m.demo), ...loyaltyMovements],
      }
    })
  }, [])

  // Remove todos os registros fictícios e mantém os reais intactos
  const clearDemo = useCallback(() => {
    setDb((prev) => ({
      ...prev,
      businesses: prev.businesses.map((b) => ({
        ...b,
        services: b.services.filter((s) => !s.demo),
        specialties: b.specialties.filter((s) => !(b.demoSpecialties ?? []).includes(s)),
        demoSpecialties: [],
      })),
      clients: prev.clients.filter((c) => !c.demo),
      members: prev.members.filter((m) => !m.demo),
      appointments: prev.appointments.filter((a) => !a.demo),
      payments: prev.payments.filter((p) => !p.demo),
      expenses: prev.expenses.filter((e) => !e.demo),
      reviews: prev.reviews.filter((r) => !r.demo),
      loyaltyMovements: prev.loyaltyMovements.filter((m) => !m.demo),
    }))
  }, [])

  const value: Store = {
    db,
    ready,
    syncStatus,
    access,
    loadPublicCatalog,
    user,
    business,
    signUp,
    signIn,
    signOut,
    updateBusiness,
    getBusinessBySlug,
    addService,
    updateService,
    removeService,
    addClient,
    updateClient,
    markReturnContact,
    createAppointment,
    addPayment,
    addRevenue,
    addExpense,
    updateExpense,
    updateLoyalty,
    redeemReward,
    ensureCardToken,
    regenerateCardToken,
    addReview,
    respondReview,
    addMember,
    updateMember,
    updateAutomation,
    updateCatalogTheme,
    applyAppointmentAction,
    addBlock,
    removeBlock,
    publicBook,
    seedDemo,
    clearDemo,
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore deve ser usado dentro de StoreProvider')
  return ctx
}
