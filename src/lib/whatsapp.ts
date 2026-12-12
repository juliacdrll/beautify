import { digitsOnly } from './db'

// Preparação para a integração oficial com a WhatsApp Business Platform.
// Sem credenciais configuradas, o estado é sempre "não conectado" e nenhuma
// mensagem é enviada automaticamente.

export type WhatsAppStatus = 'nao_conectado' | 'conectado'

export const WHATSAPP_STATUS: WhatsAppStatus = 'nao_conectado'

export const WHATSAPP_STATUS_LABEL: Record<WhatsAppStatus, string> = {
  nao_conectado: 'Não conectado',
  conectado: 'Conectado',
}

/**
 * Link de envio manual (wa.me). A profissional revisa e envia pelo próprio
 * WhatsApp. Não é envio automático.
 */
export function manualWhatsAppLink(phone: string, text: string) {
  const digits = digitsOnly(phone)
  const full = digits.startsWith('55') ? digits : `55${digits}`
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`
}
