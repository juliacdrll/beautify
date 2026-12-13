import { Check } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Badge, Card } from '../components/ui'

const PLANOS = [
  {
    nome: 'Essencial',
    para: 'Para quem trabalha sozinha',
    itens: ['Agenda e clientes', 'Catálogo público', 'Financeiro básico', 'Fidelidade e avaliações'],
  },
  {
    nome: 'Profissional',
    para: 'Para equipes e quem quer automatizar',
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
        <Badge tone="rose">Sem cobrança nesta versão</Badge>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        {PLANOS.map((p) => (
          <Card key={p.nome} className="flex flex-col">
            <h2 className="text-lg">{p.nome}</h2>
            <p className="mt-1 text-sm text-ink/60">{p.para}</p>
            <ul className="mt-5 flex-1 space-y-2.5">
              {p.itens.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-ink">
                  <Check className="mt-0.5 size-4 shrink-0 text-rose" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-6 rounded-lg bg-offwhite px-3 py-2 text-xs text-ink/60">
              Contratação disponível quando a cobrança for ligada. Os valores ainda não foram definidos.
            </p>
          </Card>
        ))}
      </div>
    </AppShell>
  )
}
