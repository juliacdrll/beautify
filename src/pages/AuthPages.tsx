import { useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { BrandLockup, LogoMark } from '../components/Brand'
import { Button, Feedback, Field, inputClass } from '../components/ui'
import { useStore } from '../lib/store'

function AuthLayout({ title, description, children, footer }: { title: string; description: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-wine-deep p-12 lg:flex">
        <div className="flex items-center gap-3">
          <LogoMark height={40} />
          <span className="font-display text-lg font-semibold text-blush">beautify</span>
        </div>
        <div className="space-y-6">
          <BrandLockup className="max-w-xl rounded-2xl" />
          <p className="max-w-md text-sm leading-relaxed text-blush/70">
            Organize clientes, agendamentos, financeiro e fidelização em um só lugar, com a sofisticação que o seu trabalho merece.
          </p>
        </div>
        <p className="text-xs text-blush/50">© BEAUTIFY — Beauty • Business • Technology</p>
      </aside>

      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <LogoMark height={34} />
            <span className="font-display text-base font-semibold text-wine">beautify</span>
          </div>
          <h1 className="text-2xl">{title}</h1>
          <p className="mb-8 mt-2 text-sm text-ink/70">{description}</p>
          {children}
          <div className="mt-8 text-center text-sm text-ink/70">{footer}</div>
        </div>
      </main>
    </div>
  )
}

export function LoginPage() {
  const { signIn, user } = useStore()
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const res = await signIn(phone, password)
    setLoading(false)
    if (!res.ok) return setError(res.error)
    navigate(res.value?.onboardingCompleted ? '/' : '/onboarding', { replace: true })
  }

  return (
    <AuthLayout
      title="Entrar"
      description="Acesse o painel do seu negócio."
      footer={
        <>
          Ainda não tem conta?{' '}
          <Link to="/cadastro" className="font-medium text-rose hover:underline">
            Criar conta
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <Field label="Telefone" htmlFor="phone" hint="Com DDD, somente números.">
          <input id="phone" className={inputClass} inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </Field>
        <Field label="Senha" htmlFor="password">
          <input id="password" type="password" className={inputClass} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        {error && <Feedback tone="error">{error}</Feedback>}
        <Button type="submit" size="lg" loading={loading} className="w-full">
          Entrar
        </Button>
      </form>
    </AuthLayout>
  )
}

export function SignupPage() {
  const { signUp, user } = useStore()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', phone: '', password: '', businessName: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (user) return <Navigate to="/onboarding" replace />

  const set = (k: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!form.name.trim() || !form.businessName.trim()) return setError('Preencha nome e nome do negócio.')
    setLoading(true)
    const res = await signUp(form)
    setLoading(false)
    if (!res.ok) return setError(res.error)
    navigate('/onboarding', { replace: true })
  }

  return (
    <AuthLayout
      title="Criar conta profissional"
      description="Leva menos de cinco minutos para configurar seu negócio."
      footer={
        <>
          Já tem uma conta?{' '}
          <Link to="/entrar" className="font-medium text-rose hover:underline">
            Entrar
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <Field label="Seu nome" htmlFor="name">
          <input id="name" className={inputClass} autoComplete="name" value={form.name} onChange={set('name')} />
        </Field>
        <Field label="Nome do negócio" htmlFor="businessName">
          <input id="businessName" className={inputClass} value={form.businessName} onChange={set('businessName')} />
        </Field>
        <Field label="Telefone" htmlFor="phone" hint="Será usado para entrar na sua conta.">
          <input id="phone" className={inputClass} inputMode="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />
        </Field>
        <Field label="Senha" htmlFor="password" hint="Mínimo de 6 caracteres.">
          <input id="password" type="password" className={inputClass} autoComplete="new-password" value={form.password} onChange={set('password')} />
        </Field>
        {error && <Feedback tone="error">{error}</Feedback>}
        <Button type="submit" size="lg" loading={loading} className="w-full">
          Criar conta
        </Button>
      </form>
    </AuthLayout>
  )
}
