import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { LoyaltyCard } from '../components/LoyaltyCard'
import { fetchLoyaltyCard, type LoyaltyCardView } from '../lib/remote'
import { formatDateBR } from '../lib/scheduling'

// Cartão fidelidade da cliente. Acesso só pelo token pessoal na URL; sem login e sem busca.
export function CartaoFidelidadePage() {
  const { slug = '', token = '' } = useParams()
  const [state, setState] = useState<{ status: 'loading' } | { status: 'ok'; card: LoyaltyCardView } | { status: 'missing' } | { status: 'error' }>({ status: 'loading' })

  useEffect(() => {
    // Impede que mecanismos de busca indexem o cartão
    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'robots'
      document.head.appendChild(meta)
    }
    meta.content = 'noindex, nofollow'
    document.title = 'Meu cartão fidelidade'
  }, [])

  useEffect(() => {
    let alive = true
    setState({ status: 'loading' })
    fetchLoyaltyCard(slug, token)
      .then((card) => {
        if (!alive) return
        setState(card ? { status: 'ok', card } : { status: 'missing' })
      })
      .catch(() => alive && setState({ status: 'error' }))
    return () => {
      alive = false
    }
  }, [slug, token])

  return (
    <main className="mx-auto min-h-screen max-w-md bg-offwhite px-4 py-8">
      {state.status === 'loading' && <p className="text-center text-sm text-ink/60">Carregando seu cartão…</p>}

      {state.status === 'missing' && (
        <div className="rounded-2xl border border-blush bg-white p-6 text-center">
          <p className="font-display text-base font-semibold text-ink">Cartão não encontrado</p>
          <p className="mt-2 text-sm text-ink/60">Confira o link com o salão. Se ele mudou, peça o novo link.</p>
        </div>
      )}

      {state.status === 'error' && (
        <div className="rounded-2xl border border-blush bg-white p-6 text-center">
          <p className="font-display text-base font-semibold text-ink">Não foi possível abrir o cartão agora</p>
          <p className="mt-2 text-sm text-ink/60">Tente de novo em alguns minutos.</p>
        </div>
      )}

      {state.status === 'ok' && (
        <div className="space-y-6">
          <LoyaltyCard
            cardName={state.card.cardName}
            icon={state.card.icon}
            accent={state.card.accent}
            model={state.card.model}
            balance={state.card.balance}
            target={state.card.target}
            progress={state.card.progress}
            reward={state.card.reward}
            holder={state.card.firstName ? `Olá, ${state.card.firstName}` : undefined}
          />

          {state.card.model !== 'off' && state.card.movements.length > 0 && (
            <section className="rounded-2xl border border-blush bg-white p-5">
              <h2 className="mb-3 font-display text-sm font-semibold text-ink">Últimos movimentos</h2>
              <ul className="divide-y divide-blush text-sm">
                {state.card.movements.map((m, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-ink/80">{m.description}</span>
                    <span className="shrink-0 text-xs text-ink/60">{formatDateBR(m.at.slice(0, 10))}</span>
                    <span className={`shrink-0 font-medium ${m.kind === 'acumulo' ? 'text-rose' : 'text-ink/60'}`}>
                      {m.kind === 'acumulo' ? `+${m.units}` : `−${m.units}`}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="text-center text-xs text-ink/50">Para ver o saldo atualizado, abra este link de novo.</p>
        </div>
      )}
    </main>
  )
}
