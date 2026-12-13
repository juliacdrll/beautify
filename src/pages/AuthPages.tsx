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
          <nav aria-label="Documentos legais" className="mt-6 flex justify-center gap-4 text-xs text-ink/50">
            <Link to="/termos" className="hover:text-wine hover:underline">Termos de Uso</Link>
            <Link to="/privacidade" className="hover:text-wine hover:underline">Privacidade</Link>
            <Link to="/cookies" className="hover:text-wine hover:underline">Cookies</Link>
          </nav>
        </div>
      </main>
    </div>
  )
}

export function LoginPage() {
  const { signIn, user } = useStore()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const res = await signIn(email, password)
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
        <Field label="E-mail" htmlFor="email">
          <input id="email" type="email" className={inputClass} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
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
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', businessName: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sentTo, setSentTo] = useState('')
  const [accepted, setAccepted] = useState(false)

  if (user) return <Navigate to="/onboarding" replace />

  if (sentTo)
    return (
      <AuthLayout
        title="Confirme seu e-mail"
        description="Falta só um passo para ativar a sua conta."
        footer={
          <Link to="/entrar" className="font-medium text-rose hover:underline">
            Já confirmei, quero entrar
          </Link>
        }
      >
        <Feedback tone="success">
          Enviamos um link de confirmação para <strong>{sentTo}</strong>. Abra o e-mail e clique no link para começar a configurar o seu negócio.
        </Feedback>
      </AuthLayout>
    )

  const set = (k: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!form.name.trim() || !form.businessName.trim()) return setError('Preencha nome e nome do negócio.')
    if (!accepted) return setError('Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.')
    setLoading(true)
    const res = await signUp({ ...form, acceptedTerms: accepted })
    setLoading(false)
    if (!res.ok) return setError(res.error)
    if (res.value.needsConfirmation) return setSentTo(form.email.trim())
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
        <Field label="E-mail" htmlFor="email" hint="Será usado para entrar na sua conta.">
          <input id="email" type="email" className={inputClass} autoComplete="email" value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Telefone" htmlFor="phone" hint="WhatsApp do negócio, com DDD.">
          <input id="phone" className={inputClass} inputMode="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />
        </Field>
        <Field label="Senha" htmlFor="password" hint="Mínimo de 6 caracteres.">
          <input id="password" type="password" className={inputClass} autoComplete="new-password" value={form.password} onChange={set('password')} />
        </Field>
        <label className="flex items-start gap-3 rounded-lg border border-blush bg-offwhite/60 p-3 text-sm leading-relaxed text-ink/80">
          <input
            type="checkbox"
            required
            aria-required="true"
            className="mt-0.5 size-4 shrink-0 accent-rose"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
          />
          <span>
            Tenho 18 anos ou mais, li e aceito os{' '}
            <Link to="/termos" target="_blank" className="font-medium text-rose underline">
              Termos de Uso
            </Link>{' '}
            e a{' '}
            <Link to="/privacidade" target="_blank" className="font-medium text-rose underline">
              Política de Privacidade
            </Link>
            .
          </span>
        </label>
        {error && <Feedback tone="error">{error}</Feedback>}
        <Button type="submit" size="lg" loading={loading} disabled={!accepted} className="w-full">
          Criar conta
        </Button>
      </form>
    </AuthLayout>
  )
}
