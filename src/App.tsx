import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useState, type ReactNode } from 'react'
import { DashboardPage } from './pages/Dashboard'
import { OnboardingPage } from './pages/Onboarding'
import { LoginPage, SignupPage } from './pages/AuthPages'
import { AgendaPage } from './pages/Agenda'
import { ClientesPage, ClienteDetalhePage } from './pages/Clientes'
import { ClientesRetornoPage } from './pages/ClientesRetorno'
import { ServicosPage } from './pages/Servicos'
import { PublicPage } from './pages/PublicPage'
import { CartaoFidelidadePage } from './pages/CartaoFidelidade'
import { FinanceiroPage } from './pages/Financeiro'
import { RelatoriosPage } from './pages/Relatorios'
import { FidelidadePage } from './pages/Fidelidade'
import { AvaliacoesPage } from './pages/Avaliacoes'
import { EquipePage } from './pages/Equipe'
import { RetornoPage } from './pages/Retorno'
import { AutomacoesPage } from './pages/Automacoes'
import { InteligenciaPage } from './pages/Inteligencia'
import { ImportarPage } from './pages/Importar'
import { AparenciaCatalogoPage } from './pages/AparenciaCatalogo'
import { MeuNegocioPage } from './pages/MeuNegocio'
import { PreferenciasPage } from './pages/Preferencias'
import { AssinaturaPage } from './pages/Assinatura'
import { PrivacidadeDadosPage } from './pages/PrivacidadeDados'
import { CookiesPage, PrivacyPage, TermsPage } from './pages/Legal'
import { CookieNotice } from './components/CookieNotice'
import { useStore } from './lib/store'
import { Splash } from './components/Splash'
import { SyncNotice } from './components/SyncNotice'

// Telas que continuam abertas mesmo com o acesso vencido
const SEMPRE_LIBERADAS = ['/assinatura', '/privacidade-e-dados']

// Rotas do ambiente profissional: exige conta, onboarding concluído e acesso liberado
function RequireProfessional({ children }: { children: ReactNode }) {
  const { user, business, access } = useStore()
  const { pathname } = useLocation()
  if (!user) return <Navigate to="/entrar" replace />
  if (business && !business.onboardingCompleted) return <Navigate to="/onboarding" replace />
  // access nulo (ainda carregando) não bloqueia aqui: quem decide de verdade é o banco
  if (access && !access.allowed && !SEMPRE_LIBERADAS.includes(pathname)) return <Navigate to="/assinatura" replace />
  return children
}

const pro = (el: ReactNode) => <RequireProfessional>{el}</RequireProfessional>

// Onboarding só faz sentido com a conta aberta
function RequireUser({ children }: { children: ReactNode }) {
  const { user } = useStore()
  if (!user) return <Navigate to="/entrar" replace />
  return children
}

export default function App() {
  const { ready } = useStore()
  const { pathname } = useLocation()
  // A página pública é da profissional: abre direto, sem a abertura da marca BEAUTIFY
  const isPublic = pathname.startsWith('/p/') || ['/termos', '/privacidade', '/cookies'].includes(pathname)
  const [showSplash] = useState(!isPublic)

  if (!ready && !showSplash) return null

  return (
    <>
      {showSplash && <Splash ready={ready} />}
      {ready && <AppRoutes />}
      <SyncNotice />
      {ready && <CookieNotice />}
    </>
  )
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/entrar" element={<LoginPage />} />
      <Route path="/cadastro" element={<SignupPage />} />
      <Route path="/onboarding" element={<RequireUser><OnboardingPage /></RequireUser>} />
      <Route path="/p/:slug" element={<PublicPage />} />
      <Route path="/p/:slug/cartao/:token" element={<CartaoFidelidadePage />} />
      <Route path="/termos" element={<TermsPage />} />
      <Route path="/privacidade" element={<PrivacyPage />} />
      <Route path="/cookies" element={<CookiesPage />} />
      <Route path="/" element={pro(<DashboardPage />)} />
      <Route path="/agenda" element={pro(<AgendaPage />)} />
      <Route path="/clientes" element={pro(<ClientesPage />)} />
      <Route path="/clientes/retorno" element={pro(<ClientesRetornoPage />)} />
      <Route path="/clientes/:id" element={pro(<ClienteDetalhePage />)} />
      <Route path="/servicos" element={pro(<ServicosPage />)} />
      <Route path="/financeiro" element={pro(<FinanceiroPage />)} />
      <Route path="/relatorios" element={pro(<RelatoriosPage />)} />
      <Route path="/fidelidade" element={pro(<FidelidadePage />)} />
      <Route path="/avaliacoes" element={pro(<AvaliacoesPage />)} />
      <Route path="/equipe" element={pro(<EquipePage />)} />
      <Route path="/retorno" element={pro(<RetornoPage />)} />
      <Route path="/automacoes" element={pro(<AutomacoesPage />)} />
      <Route path="/inteligencia" element={pro(<InteligenciaPage />)} />
      <Route path="/importar" element={pro(<ImportarPage />)} />
      <Route path="/aparencia-catalogo" element={pro(<AparenciaCatalogoPage />)} />
      <Route path="/meu-negocio" element={pro(<MeuNegocioPage />)} />
      <Route path="/preferencias" element={pro(<PreferenciasPage />)} />
      <Route path="/assinatura" element={pro(<AssinaturaPage />)} />
      <Route path="/privacidade-e-dados" element={pro(<PrivacidadeDadosPage />)} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
