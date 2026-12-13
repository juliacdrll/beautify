import { CARD_ACCENTS, CARD_ICONS } from './CardIcons'
import type { CardAccent, CardIconKey, LoyaltyModel } from '../lib/types'

type Props = {
  cardName: string
  icon: CardIconKey
  accent: CardAccent
  model: LoyaltyModel
  balance: number | null // null = programa desativado
  target: number
  progress: number // 0 a 100
  reward: string
  holder?: string // primeiro nome da cliente (opcional)
}

/** Cartão visual. Usado na prévia da dona e na página da cliente. */
export function LoyaltyCard({ cardName, icon, accent, model, balance, target, progress, reward, holder }: Props) {
  const { Icon } = CARD_ICONS[icon]
  const colors = CARD_ACCENTS[accent]
  const unit = model === 'visitas' ? 'selos' : 'pontos'
  const off = model === 'off' || balance === null
  const remaining = off ? 0 : Math.max(0, target - balance)
  const ready = !off && balance !== null && balance >= target

  return (
    <div className={`overflow-hidden rounded-2xl shadow-sm ${colors.bg} ${colors.text}`}>
      <div className="flex items-center gap-3 px-5 pt-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
          <Icon size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base font-semibold">{cardName || 'Cartão fidelidade'}</p>
          {holder && <p className="truncate text-xs opacity-80">{holder}</p>}
        </div>
      </div>

      <div className="px-5 py-5">
        {off ? (
          <p className="text-sm opacity-90">Este programa está desativado no momento.</p>
        ) : model === 'visitas' && target <= 20 ? (
          <>
            <div className="flex flex-wrap gap-2" role="img" aria-label={`${balance} de ${target} selos`}>
              {Array.from({ length: target }, (_, i) => (
                <span
                  key={i}
                  className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs ${i < (balance ?? 0) ? 'border-white bg-white text-ink' : 'border-white/50'}`}
                >
                  {i < (balance ?? 0) ? '✓' : ''}
                </span>
              ))}
            </div>
            <p className="mt-3 text-sm font-semibold">{balance ?? 0} de {target} selos</p>
          </>
        ) : (
          <div>
            <div className="mb-2 flex items-baseline justify-between text-sm">
              <span className="font-semibold">{balance ?? 0} {unit}</span>
              <span className="opacity-80">meta {target}</span>
            </div>
            <div className="h-2.5 rounded-full bg-white/30">
              <div className="h-2.5 rounded-full bg-white" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        <p className="mt-4 text-sm">
          {off
            ? ''
            : ready
              ? `Recompensa disponível: ${reward || 'prêmio'}`
              : `Faltam ${remaining} ${unit} para: ${reward || 'o prêmio'}`}
        </p>
      </div>
    </div>
  )
}
