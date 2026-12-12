import { Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { DashboardPage } from './pages/Dashboard'
import { OnboardingPage } from './pages/Onboarding'
import { LoginPage, SignupPage } from './pages/AuthPages'
import { AgendaPage } from './pages/Agenda'
import { ClientesPage, ClienteDetalhePage } from './pages/Clientes'
import { ServicosPage } from './pages/Servicos'
import { PublicPage } from './pages/PublicPage'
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
import { useStore } from './lib/store'

// Rotas do ambiente profissional: exige conta e onboarding concluído
function RequireProfessional({ children }: { children: ReactNode }) {
  const { user, business } = useStore()
  if (!user) return <Navigate to="/entrar" replace />
  if (business && !business.onboardingCompleted) return <Navigate to="/onboarding" replace />
  return children
}

const pro = (el: ReactNode) => <RequireProfessional>{el}</RequireProfessional>

export default function App() {
  return (
    <Routes>
      <Route path="/entrar" element={<LoginPage />} />
      <Route path="/cadastro" element={<SignupPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route path="/p/:slug" element={<PublicPage />} />
      <Route path="/" element={pro(<DashboardPage />)} />
      <Route path="/agenda" element={pro(<AgendaPage />)} />
      <Route path="/clientes" element={pro(<ClientesPage />)} />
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
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
