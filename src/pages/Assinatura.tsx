import { Check, ShieldCheck, Sparkles, Star } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Badge } from '../components/ui'
import { useStore } from '../lib/store'

const PLANOS = [
  {
    nome: 'Essencial',
    para: 'Para quem trabalha sozinha',
    preco: 'R$ 69',
    link: 'https://mpago.la/1ZAbe3i',
    destaque: false,
    itens: ['Agenda e clientes', 'Catálogo público com agendamento', 'Financeiro básico', 'Fidelidade e avaliações'],
  },
  {
    nome: 'Profissional',
    para: 'Para equipes e quem quer automatizar',
    preco: 'R$ 120',
    link: 'https://mpago.la/322uCPo',
    destaque: true,
    itens: ['Tudo do Essencial', 'Equipe e comissões', 'Automações e retorno inteligente', 'Beautify Intelligence', 'Importação de planilhas'],
  },
]

function situacao(access: { status: string; trialEndsAt: string | null; allowed: boolean } | null) {
  if (!access) return { titulo: 'Carregando', selo: null }
  if (access.status === 'active') return { titulo: 'Assinatura ativa', selo: null }
  if (access.status === 'trial' && access.allowed) {
    const fim = access.trialEndsAt ? new Date(access.trialEndsAt).toLocaleDateString('pt-BR') : ''
    return { titulo: 'Teste gratuito', selo: `Termina em ${fim}` }
  }
  if (access.status === 'past_due') return { titulo: 'Pagamento pendente', selo: 'Regularize para voltar a usar' }
  return { titulo: 'Acesso suspenso', selo: 'Escolha um plano para continuar' }
}

export function AssinaturaPage() {
  const { access } = useStore()
  const st = situacao(access)
  return (
    <AppShell title="Assinatura" subtitle="Seu plano e os benefícios de cada um">
      {/* Cabeçalho de destaque */}
      <section className="relative mb-8 overflow-hidden rounded-2xl bg-wine-deep px-6 py-8 text-blush-light shadow-lg sm:px-10 sm:py-10">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-rose/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-20 right-24 size-48 rounded-full bg-gold/20 blur-3xl" />
        <div className="relative max-w-2xl">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium uppercase tracking-[0.14em] text-blush">
            <Sparkles className="size-3.5" aria-hidden /> Assinatura BEAUTIFY
          </p>
          <h2 className="mt-4 text-2xl text-white sm:text-3xl">Organize seu negócio com a agenda, os clientes e a fidelidade no mesmo lugar</h2>
          <p className="mt-3 text-sm text-blush/80 sm:text-base">
            Escolha o plano que combina com o seu momento. A cobrança é mensal e o pagamento é feito com segurança pelo Mercado Pago.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-blush/90">
            <span className="inline-flex items-center gap-2"><ShieldCheck className="size-4 text-gold" aria-hidden /> Pagamento seguro</span>
            <span className="inline-flex items-center gap-2"><Check className="size-4 text-gold" aria-hidden /> Cobrança mensal</span>
          </div>
        </div>
      </section>

      {/* Plano atual */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blush bg-white px-5 py-4 shadow-sm">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-ink/60">Plano atual</p>
          <p className="font-display text-lg font-semibold text-wine">{st.titulo}</p>
        </div>
        {st.selo && <Badge tone="rose">{st.selo}</Badge>}
      </div>

      {/* Planos */}
      <div className="grid gap-6 md:grid-cols-2">
        {PLANOS.map((p) => (
          <article
            key={p.nome}
            className={`relative flex flex-col rounded-2xl p-6 shadow-sm transition-shadow hover:shadow-xl sm:p-8 ${
              p.destaque ? 'bg-wine text-blush-light ring-2 ring-rose' : 'border border-blush bg-white'
            }`}
          >
            {p.destaque && (
              <span className="absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-rose px-3 py-1 text-xs font-semibold text-white shadow">
                <Star className="size-3.5 fill-current" aria-hidden /> Recomendado
              </span>
            )}

            <h3 className={`text-xl ${p.destaque ? 'text-white' : ''}`}>{p.nome}</h3>
            <p className={`mt-1 text-sm ${p.destaque ? 'text-blush/80' : 'text-ink/60'}`}>{p.para}</p>

            <p className="mt-6 flex items-baseline gap-1">
              <span className={`font-display text-5xl font-semibold tracking-tight ${p.destaque ? 'text-white' : 'text-wine'}`}>{p.preco}</span>
              <span className={`text-sm ${p.destaque ? 'text-blush/80' : 'text-ink/60'}`}>/mês</span>
            </p>

            <ul className="mt-6 flex-1 space-y-3">
              {p.itens.map((item) => (
                <li key={item} className={`flex items-start gap-2.5 text-sm ${p.destaque ? 'text-blush-light' : 'text-ink'}`}>
                  <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${p.destaque ? 'bg-rose text-white' : 'bg-blush-light text-rose'}`}>
                    <Check className="size-3.5" aria-hidden />
                  </span>
                  {item}
                </li>
              ))}
            </ul>

            <a
              href={p.link}
              target="_blank"
              rel="noreferrer"
              className={`mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold transition-colors ${
                p.destaque ? 'bg-rose text-white shadow-lg shadow-rose/30 hover:bg-[#bd2a74]' : 'border border-wine/15 bg-offwhite text-wine hover:border-rose/50 hover:bg-blush-light'
              }`}
            >
              Assinar {p.nome}
            </a>
          </article>
        ))}
      </div>

      <p className="mt-8 text-center text-xs text-ink/50">
        Ao assinar, você é levada para a página de pagamento do Mercado Pago. Os termos de uso e a política de privacidade do BEAUTIFY valem para a sua conta.
      </p>
    </AppShell>
  )
}
