import { addDays, todayISO } from './db'
import { DEFAULT_LOYALTY, type Appointment, type Business, type LoyaltyConfig, type LoyaltyMovement, type Service } from './types'

// Regras de fidelidade. Funções puras, usadas pela loja e pelas telas.

export const getLoyalty = (b: Business): LoyaltyConfig => b.loyalty ?? DEFAULT_LOYALTY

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
