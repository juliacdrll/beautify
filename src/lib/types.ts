export type Weekday = 'seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab' | 'dom'

export const WEEKDAYS: { key: Weekday; label: string }[] = [
  { key: 'seg', label: 'Segunda' },
  { key: 'ter', label: 'Terça' },
  { key: 'qua', label: 'Quarta' },
  { key: 'qui', label: 'Quinta' },
  { key: 'sex', label: 'Sexta' },
  { key: 'sab', label: 'Sábado' },
  { key: 'dom', label: 'Domingo' },
]

// Índice de Date.getDay() (0 = domingo) para a chave do dia
export const WEEKDAY_BY_INDEX: Weekday[] = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab']

export type DaySchedule = {
  open: boolean
  start: string
  end: string
  breakStart: string
  breakEnd: string
}

export type Schedule = Record<Weekday, DaySchedule>

export type Service = {
  photo?: string // foto opcional em data URL (reduzida no navegador, até ~650 KB)
  demo?: boolean // dado fictício de demonstração
  id: string
  name: string
  category: string // id da especialidade
  description: string
  price: number
  duration: number // minutos
  interval: number // dias até o retorno recomendado (0 = não se aplica)
  prepTime: number // minutos de preparação
  availability: 'todos' | 'dias-uteis' | 'fins-de-semana'
  requiresDeposit: boolean
}

export type Business = {
  id: string
  ownerId: string
  name: string
  slug: string
  logo?: string
  description: string
  city: string
  address: string
  homeService: boolean
  phone: string
  specialties: string[]
  teamMode: 'solo' | 'equipe'
  wantsTeamMembers: boolean
  services: Service[]
  schedule: Schedule
  onboardingCompleted: boolean
  loyalty?: LoyaltyConfig // ausente em negócios criados antes da fidelidade
  demoSpecialties?: string[] // especialidades acrescentadas pelos dados fictícios
  catalogTheme?: CatalogTheme // aparência do catálogo público
  createdAt: string
}

export type User = {
  id: string
  name: string
  phone: string
  email?: string
  passwordHash: string // não usado com o Supabase (a senha fica no Auth)
  salt: string
  createdAt: string
}

export type Client = {
  id: string
  businessId: string
  name: string
  phone: string
  email?: string
  birthDate?: string // AAAA-MM-DD
  notes: string // observações privadas da profissional
  preferredDays: Weekday[]
  preferredPeriod: 'manha' | 'tarde' | 'noite' | ''
  contactConsent: boolean
  loyaltyToken?: string // token do cartão fidelidade (link pessoal da cliente)
  returnContacts?: Record<string, string> // id do serviço → quando a mensagem de retorno foi enviada (ISO)
  demo?: boolean
  createdAt: string
}

export type AppointmentStatus =
  | 'pendente'
  | 'confirmado'
  | 'concluido'
  | 'cancelado_cliente'
  | 'cancelado_profissional'
  | 'reagendado'
  | 'nao_compareceu'

export type HistoryEntry = {
  at: string // ISO
  action: string // descrição curta, ex.: "Reagendado de 12/12 10:00 para 13/12 14:00"
  by: 'profissional' | 'cliente' | 'sistema'
  reason?: string
}

export type Appointment = {
  id: string
  businessId: string
  clientId: string
  serviceId: string
  date: string // AAAA-MM-DD
  time: string // HH:mm
  duration: number // snapshot da duração no momento do agendamento
  prepTime: number
  price: number
  paymentExpected: 'pix' | 'dinheiro' | 'cartao' | 'transferencia' | ''
  notes: string
  status: AppointmentStatus
  technical: Record<string, string> // ficha técnica preenchida na conclusão
  professionalId?: string // membro da equipe; ausente = proprietária
  history: HistoryEntry[]
  demo?: boolean
  createdAt: string
}

export type Block = {
  id: string
  businessId: string
  date: string
  start: string
  end: string
  reason: string
  createdAt: string
}

export type Payment = {
  id: string
  businessId: string
  appointmentId: string // "" quando a receita não está vinculada a um atendimento
  amount: number
  date: string
  method: 'pix' | 'dinheiro' | 'cartao' | 'transferencia'
  description?: string // receitas avulsas
  category?: string // receitas avulsas
  note?: string // receitas avulsas
  demo?: boolean
}

export type DB = {
  users: User[]
  sessionUserId: string | null
  businesses: Business[]
  clients: Client[]
  appointments: Appointment[]
  payments: Payment[]
  blocks: Block[]
  expenses: Expense[]
  reviews: Review[]
  loyaltyMovements: LoyaltyMovement[]
  members: Member[]
  automations: AutomationConfig[] // só as alterações; o restante usa o padrão de messages.ts
}

export type LoyaltyModel = 'off' | 'visitas' | 'pontos' | 'procedimento'

export type LoyaltyConfig = {
  model: LoyaltyModel
  target: number // visitas/selos ou pontos necessários para uma recompensa
  reward: string
  validityDays: number // 0 = sem validade
  serviceIds: string[] // serviços participantes (vazio = todos)
  pointsPerReal: number // modelo por pontos: pontos a cada R$ 1
  pointsPerProcedure: number // modelo por procedimento: pontos por atendimento
  cardName: string // nome exibido no cartão da cliente
  icon: CardIconKey // ícone da lista fixa (CardIcons.ts)
  accent: CardAccent // cor de destaque da paleta da marca
  rewardServiceId: string // serviço do catálogo que é o prêmio ('' = sem serviço)
}

export type CardIconKey = 'scissors' | 'sparkles' | 'heart' | 'flower' | 'crown' | 'gem' | 'star' | 'gift'
export type CardAccent = 'rose' | 'wine' | 'gold' | 'sage' | 'ink'

export const DEFAULT_LOYALTY: LoyaltyConfig = {
  model: 'off',
  target: 10,
  reward: '',
  validityDays: 0,
  serviceIds: [],
  pointsPerReal: 0.1,
  pointsPerProcedure: 1,
  cardName: 'Cartão fidelidade',
  icon: 'scissors',
  accent: 'rose',
  rewardServiceId: '',
}

export type LoyaltyMovement = {
  demo?: boolean // dado fictício de demonstração
  id: string
  businessId: string
  clientId: string
  appointmentId: string // '' para resgates
  kind: 'acumulo' | 'resgate'
  units: number // selos ou pontos (positivo para acúmulo; resgate é gravado como valor positivo com kind resgate)
  description: string
  at: string
}

export type Expense = {
  demo?: boolean // dado fictício de demonstração
  id: string
  businessId: string
  description: string
  category: string
  amount: number
  date: string
  method: Payment['method']
  note: string
  createdAt: string
}

export type Review = {
  demo?: boolean // dado fictício de demonstração
  id: string
  businessId: string
  appointmentId: string
  clientId: string
  rating: number // 1 a 5
  comment: string
  response: string
  createdAt: string
}

export type MemberRole = 'proprietaria' | 'administradora' | 'profissional' | 'recepcionista'

export type Member = {
  demo?: boolean // dado fictício de demonstração
  id: string
  businessId: string
  name: string
  role: MemberRole
  commissionPercent: number
  active: boolean
  createdAt: string
}

export type AutomationKey =
  | 'confirmacao'
  | 'lembrete'
  | 'lembrete-vespera'
  | 'pos-atendimento'
  | 'avaliacao'
  | 'aniversario'
  | 'manutencao'
  | 'recuperacao'
  | 'cancelamento'
  | 'horarios-livres'
  | 'fidelidade'

export type AutomationConfig = {
  key: AutomationKey
  enabled: boolean
  timing: string // texto livre do momento do envio, ex.: "2 horas antes"
  template: string // texto com variáveis {nome_cliente}, {servico}...
}

// Aparência do catálogo público, definida pela profissional
export type CatalogTheme = {
  primary: string // cor de destaque: preços, botões e selos
  background: string // fundo da página
  surface: string // fundo dos cards
  text: string // cor do texto
  radius: 'reto' | 'suave' | 'arredondado'
  font: 'Montserrat' | 'Inter' | 'Georgia'
  cardStyle: 'contorno' | 'sombra' | 'plano'
  imageRatio: '4:3' | '1:1' | '16:9'
  columns: 2 | 3
  showDescription: boolean
  showReviews: boolean
  showCategoryTitles: boolean
}
