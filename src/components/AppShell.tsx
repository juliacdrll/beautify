import { useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { LogOut, Menu, X, Lock, LayoutDashboard, CalendarDays, Users, Heart, Star, Scissors, Wallet, BarChart3, UsersRound, Sparkles, Zap, Store, Globe, SlidersHorizontal, CreditCard, Repeat, Upload, MessageCircle, Palette, ShieldCheck } from 'lucide-react'
import { LogoMark } from './Brand'
import { IconButton } from './ui'
import { useStore } from '../lib/store'
import type { LucideIcon } from 'lucide-react'

type NavItem = { label: string; icon: LucideIcon; to?: string; external?: boolean }
type NavGroup = { title: string; items: NavItem[] }

// Estrutura do menu (spec §18). Itens sem `to` ainda não existem e aparecem
// como "Em breve", sem ação, até a etapa correspondente ser construída.
const NAV: NavGroup[] = [
  {
    title: 'Principal',
    items: [
      { label: 'Visão geral', icon: LayoutDashboard, to: '/' },
      { label: 'Agenda', icon: CalendarDays, to: '/agenda' },
    ],
  },
  {
    title: 'Relacionamento',
    items: [
      { label: 'Clientes', icon: Users, to: '/clientes' },
      { label: 'Precisam de retorno', icon: MessageCircle, to: '/clientes/retorno' },
      { label: 'Retorno inteligente', icon: Repeat, to: '/retorno' },
      { label: 'Fidelidade', icon: Heart, to: '/fidelidade' },
      { label: 'Avaliações', icon: Star, to: '/avaliacoes' },
    ],
  },
  {
    title: 'Gestão',
    items: [
      { label: 'Serviços', icon: Scissors, to: '/servicos' },
      { label: 'Financeiro', icon: Wallet, to: '/financeiro' },
      { label: 'Relatórios', icon: BarChart3, to: '/relatorios' },
      { label: 'Equipe', icon: UsersRound, to: '/equipe' },
    ],
  },
  {
    title: 'Inteligência',
    items: [
      { label: 'Beautify Intelligence', icon: Sparkles, to: '/inteligencia' },
      { label: 'Automações', icon: Zap, to: '/automacoes' },
    ],
  },
  {
    title: 'Configurações',
    items: [
      { label: 'Meu negócio', icon: Store, to: '/meu-negocio' },
      { label: 'Página pública', icon: Globe, to: '/p/__slug__', external: true },
      { label: 'Aparência do catálogo', icon: Palette, to: '/aparencia-catalogo' },
      { label: 'Importar planilha', icon: Upload, to: '/importar' },
      { label: 'Preferências', icon: SlidersHorizontal, to: '/preferencias' },
      { label: 'Assinatura', icon: CreditCard, to: '/assinatura' },
      { label: 'Privacidade e dados', icon: ShieldCheck, to: '/privacidade-e-dados' },
    ],
  },
]

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, business, signOut } = useStore()
  const navigate = useNavigate()

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 pb-6 pt-6">
        <LogoMark height={36} />
        <div className="leading-tight">
          <p className="font-display text-base font-semibold tracking-tight text-blush">beautify</p>
          <p className="truncate text-xs text-blush/60">{business?.name ?? 'Seu negócio'}</p>
        </div>
      </div>

      <nav aria-label="Menu principal" className="sidebar-scroll flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {NAV.map((group) => (
          <div key={group.title}>
            <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-blush/50">{group.title}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                if (!item.to) {
                  return (
                    <li key={item.label}>
                      <span
                        aria-disabled="true"
                        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-blush/40"
                      >
                        <Icon className="size-4" aria-hidden />
                        <span className="flex-1">{item.label}</span>
                        <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wide">
                          <Lock className="size-3" aria-hidden />
                          Em breve
                        </span>
                      </span>
                    </li>
                  )
                }
                if (item.external) {
                  return (
                    <li key={item.label}>
                      <a
                        href={`/p/${business?.slug ?? ''}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-blush/80 transition-colors hover:bg-white/5 hover:text-white"
                      >
                        <Icon className="size-4" aria-hidden />
                        {item.label}
                      </a>
                    </li>
                  )
                }
                return (
                  <li key={item.label}>
                    <NavLink
                      to={item.to!}
                      end
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        `relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                          isActive
                            ? 'bg-rose/15 font-medium text-white before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-rose'
                            : 'text-blush/80 hover:bg-white/5 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="size-4" aria-hidden />
                      {item.label}
                    </NavLink>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-3 border-t border-white/10 px-4 py-4">
        <div className="flex items-center gap-3">
          <div
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-full bg-rose/20 font-display text-xs font-semibold text-blush"
          >
            {initials(user?.name ?? 'BE')}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user?.name}</p>
            <p className="text-xs text-blush/60">Proprietária</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            signOut()
            navigate('/entrar')
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-blush/80 transition-colors hover:border-white/20 hover:bg-white/5 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/40"
        >
          <LogOut className="size-4" aria-hidden />
          Sair
        </button>
      </div>
    </div>
  )
}

// Atalhos da barra inferior no celular: as telas usadas no dia a dia, com um toque.
// O restante do menu fica em "Mais".
const BOTTOM_NAV: { label: string; icon: LucideIcon; to: string }[] = [
  { label: 'Início', icon: LayoutDashboard, to: '/' },
  { label: 'Agenda', icon: CalendarDays, to: '/agenda' },
  { label: 'Clientes', icon: Users, to: '/clientes' },
  { label: 'Fidelidade', icon: Heart, to: '/fidelidade' },
]

function BottomNav({ onMore }: { onMore: () => void }) {
  const item = 'flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors'
  return (
    <nav
      aria-label="Atalhos"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-blush bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg">
        {BOTTOM_NAV.map(({ label, icon: Icon, to }) => (
          <li key={to} className="flex flex-1">
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) => `${item} ${isActive ? 'text-rose' : 'text-ink/60 hover:text-wine'}`}
            >
              {({ isActive }) => (
                <>
                  <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${isActive ? 'bg-blush-light' : ''}`}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
        <li className="flex flex-1">
          <button type="button" onClick={onMore} className={`${item} text-ink/60 hover:text-wine`}>
            <span className="grid h-7 w-12 place-items-center rounded-full">
              <Menu className="size-5" aria-hidden />
            </span>
            Mais
          </button>
        </li>
      </ul>
    </nav>
  )
}

export function AppShell({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const { user } = useStore()
  const firstName = user?.name.split(' ')[0] ?? ''

  return (
    <div className="min-h-dvh bg-offwhite lg:grid lg:grid-cols-[260px_1fr]">
      {/* Sidebar fixa no desktop */}
      <aside className="hidden bg-wine-deep lg:sticky lg:top-0 lg:block lg:h-dvh">
        <SidebarContent />
      </aside>

      {/* Navegação mobile */}
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-blush bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link to="/" className="flex items-center gap-2">
          <LogoMark height={28} />
          <span className="font-display text-sm font-semibold text-wine">beautify</span>
        </Link>
        <IconButton label="Abrir menu" onClick={() => setOpen(true)} icon={<Menu className="size-5" aria-hidden />} />
      </div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Fechar menu" className="absolute inset-0 bg-wine-deep/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85%] bg-wine-deep shadow-2xl">
            <div className="absolute right-3 top-3 z-10">
              <IconButton label="Fechar menu" onClick={() => setOpen(false)} className="text-blush hover:bg-white/10" icon={<X className="size-5" aria-hidden />} />
            </div>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <div className="min-w-0">
        <header className="hidden items-center justify-between gap-4 border-b border-blush bg-white px-8 py-5 lg:flex">
          <div className="min-w-0">
            <p className="text-sm text-ink/60">{subtitle ?? `Olá, ${firstName}`}</p>
            <h1 className="truncate text-2xl">{title}</h1>
          </div>
          <div className="flex items-center gap-3">{actions}</div>
        </header>

        <div className="px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-16 lg:pt-8">
          {/* No celular as ações da tela (ex.: "Novo agendamento") ficam logo abaixo do título */}
          <div className="mb-5 space-y-3 lg:hidden">
            <div>
              <h1 className="text-xl">{title}</h1>
              {subtitle && <p className="text-sm text-ink/60">{subtitle}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2 [&>button]:flex-1 sm:[&>button]:flex-none">{actions}</div>}
          </div>
          {children}
        </div>
      </div>

      <BottomNav onMore={() => setOpen(true)} />
    </div>
  )
}
