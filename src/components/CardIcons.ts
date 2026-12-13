import { Crown, Flower2, Gem, Gift, Heart, Scissors, Sparkles, Star, type LucideIcon } from 'lucide-react'
import type { CardAccent, CardIconKey } from '../lib/types'

export const CARD_ICONS: Record<CardIconKey, { label: string; Icon: LucideIcon }> = {
  scissors: { label: 'Tesoura', Icon: Scissors },
  sparkles: { label: 'Brilho', Icon: Sparkles },
  heart: { label: 'Coração', Icon: Heart },
  flower: { label: 'Flor', Icon: Flower2 },
  crown: { label: 'Coroa', Icon: Crown },
  gem: { label: 'Joia', Icon: Gem },
  star: { label: 'Estrela', Icon: Star },
  gift: { label: 'Presente', Icon: Gift },
}

// Classes fixas (Tailwind precisa ver o nome completo para gerar o CSS).
export const CARD_ACCENTS: Record<CardAccent, { label: string; bg: string; text: string; swatch: string }> = {
  rose: { label: 'Rosa', bg: 'bg-rose', text: 'text-white', swatch: 'bg-rose' },
  wine: { label: 'Vinho', bg: 'bg-wine', text: 'text-white', swatch: 'bg-wine' },
  gold: { label: 'Dourado', bg: 'bg-gold', text: 'text-ink', swatch: 'bg-gold' },
  sage: { label: 'Sálvia', bg: 'bg-sage', text: 'text-white', swatch: 'bg-sage' },
  ink: { label: 'Tinta', bg: 'bg-ink', text: 'text-white', swatch: 'bg-ink' },
}
