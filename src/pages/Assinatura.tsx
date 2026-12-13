import { Check } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Badge, Card } from '../components/ui'


const PLANOS = [
  {
    nome: 'Essencial',
    para: 'Para quem trabalha sozinha',
    preco: 'R$ 69',
    link: 'https://mpago.la/1ZAbe3i',
    itens: ['Agenda e clientes', 'Catálogo público', 'Financeiro básico', 'Fidelidade e avaliações'],
  },
  {
    nome: 'Profissional',
    para: 'Para equipes e quem quer automatizar',
    preco: 'R$ 120',
    link: 'https://mpago.la/322uCPo',
    itens: ['Tudo do Essencial', 'Equipe e comissões', 'Automações e retorno inteligente', 'Beautify Intelligence', 'Importação de planilhas'],
  },
]

export function AssinaturaPage() {
  return (
    <AppShell title="Assinatura" subtitle="Seu plano e os benefícios de cada um">
      <Card className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-ink/60">Plano atual</p>
          <p className="text-lg font-semibold text-wine">Período de teste</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone="rose">Pagamento seguro pelo Mercado Pago</Badge>
        </div>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        {PLANOS.map((p) => (
          <Card key={p.nome} className="flex flex-col">
            <h2 className="text-lg">{p.nome}</h2>
            <p className="mt-1 text-sm text-ink/60">{p.para}</p>
            <p className="mt-4 font-display text-3xl font-semibold text-wine">
              {p.preco}
              <span className="ml-1 text-sm font-normal text-ink/60">/mês</span>
            </p>
            <ul className="mt-5 flex-1 space-y-2.5">
              {p.itens.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-ink">
                  <Check className="mt-0.5 size-4 shrink-0 text-rose" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
            <a
              href={p.link}
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-rose px-4 text-sm font-medium text-white transition-colors hover:bg-[#bd2a74]"
            >
              Assinar {p.nome}
            </a>
          </Card>
        ))}
      </div>
    </AppShell>
  )
}
