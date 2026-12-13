import { addDays, todayISO } from './db'
import { DEFAULT_LOYALTY, type Appointment, type Business, type LoyaltyConfig, type LoyaltyMovement, type Service } from './types'

// Regras de fidelidade. Funções puras, usadas pela loja e pelas telas.

export const getLoyalty = (b: Business): LoyaltyConfig => ({ ...DEFAULT_LOYALTY, ...b.loyalty })

/** Unidades (selos ou pontos) geradas por um atendimento concluído, ou null se não gera. */
export function accrualFor(config: LoyaltyConfig, appt: Appointment, service: Service | undefined): { units: number; description: string } | null {
  if (config.model === 'off') return null
  if (config.serviceIds.length > 0 && !config.serviceIds.includes(appt.serviceId)) return null
  if (config.model === 'visitas') return { units: 1, description: 'Selo por atendimento' }
  if (config.model === 'pontos') {
    const units = Math.floor(appt.price * config.pointsPerReal)
    return units > 0 ? { units, description: `Pontos pelo valor de ${service?.name ?? 'atendimento'}` } : null
  }
  // procedimento
  const units = Math.max(0, Math.floor(config.pointsPerProcedure))
  return units > 0 ? { units, description: `Pontos por ${service?.name ?? 'procedimento'}` } : null
}

/**
 * Saldo disponível da cliente. Acúmulos expiram após `validityDays`
 * (aproximação: expiração por acúmulo, sem reatribuição a resgates).
 */
export function loyaltyBalance(config: LoyaltyConfig, movements: LoyaltyMovement[], clientId: string, today = todayISO()) {
  const mine = movements.filter((m) => m.clientId === clientId)
  const cutoff = config.validityDays > 0 ? addDays(today, -config.validityDays) : null
  const earned = mine
    .filter((m) => m.kind === 'acumulo' && (!cutoff || m.at.slice(0, 10) >= cutoff))
    .reduce((s, m) => s + m.units, 0)
  const redeemed = mine.filter((m) => m.kind === 'resgate').reduce((s, m) => s + m.units, 0)
  return Math.max(0, earned - redeemed)
}

export const hasAccrual = (movements: LoyaltyMovement[], appointmentId: string) =>
  movements.some((m) => m.kind === 'acumulo' && m.appointmentId === appointmentId)

/** Token aleatório (32 caracteres) que identifica o cartão da cliente. Não é adivinhável. */
export function newCardToken(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

/** Situação do cartão: saldo, meta, se o prêmio está pronto e progresso (0 a 100). */
export function cardStatus(config: LoyaltyConfig, movements: LoyaltyMovement[], clientId: string, today = todayISO()) {
  const balance = loyaltyBalance(config, movements, clientId, today)
  const target = Math.max(1, config.target)
  return {
    balance,
    target: config.target,
    ready: balance >= config.target,
    progress: Math.min(100, Math.round((balance / target) * 100)),
  }
}
