import type { AutomationConfig, AutomationKey, DB } from './types'

// Modelos padrão das automações. Edição e ativação ficam na tela Automações.
export const AUTOMATION_DEFAULTS: (AutomationConfig & { label: string; help: string })[] = [
  { key: 'confirmacao', label: 'Confirmação de agendamento', help: 'Enviada quando o horário é confirmado.', enabled: true, timing: 'Ao confirmar', template: 'Oi, {nome_cliente}! Seu horário de {servico} em {data} às {horario} está confirmado. Até lá!' },
  { key: 'lembrete', label: 'Lembrete de atendimento', help: 'Lembrete no dia do atendimento.', enabled: true, timing: '2 horas antes', template: 'Oi, {nome_cliente}! Lembrando do seu {servico} hoje às {horario}. Até já!' },
  { key: 'lembrete-vespera', label: 'Lembrete no dia anterior', help: 'Lembrete na véspera.', enabled: false, timing: '1 dia antes, às 18h', template: 'Oi, {nome_cliente}! Amanhã, às {horario}, é o seu {servico} com {nome_profissional}. Te espero!' },
  { key: 'pos-atendimento', label: 'Mensagem após atendimento', help: 'Agradecimento após o atendimento.', enabled: false, timing: '2 horas depois', template: 'Obrigada, {nome_cliente}, por vir! Espero que tenha gostado do seu {servico}.' },
  { key: 'avaliacao', label: 'Solicitação de avaliação', help: 'Pede a nota da experiência.', enabled: false, timing: '1 dia depois', template: 'Oi, {nome_cliente}! Como foi o seu {servico}? Conte para mim em uma nota de 1 a 5.' },
  { key: 'aniversario', label: 'Mensagem de aniversário', help: 'No dia do aniversário da cliente.', enabled: false, timing: 'No dia do aniversário', template: 'Feliz aniversário, {nome_cliente}! Preparei um mimo especial para você.' },
  { key: 'manutencao', label: 'Lembrete de manutenção', help: 'Quando o retorno recomendado se aproxima.', enabled: false, timing: '7 dias antes do retorno', template: 'Oi, {nome_cliente}! Está chegando o momento da sua manutenção de {servico}. Temos horários nesta semana. Quer conferir?' },
  { key: 'recuperacao', label: 'Recuperação de clientes inativas', help: 'Para clientes sem visita há muito tempo.', enabled: false, timing: 'Após 60 dias sem visita', template: 'Oi, {nome_cliente}! Sentimos sua falta. Que tal voltar para um {servico}?' },
  { key: 'cancelamento', label: 'Aviso de cancelamento', help: 'Quando o atendimento é cancelado.', enabled: true, timing: 'Ao cancelar', template: 'Oi, {nome_cliente}. Seu horário de {servico} em {data} às {horario} foi cancelado. Quer remarcar?' },
  { key: 'horarios-livres', label: 'Horários disponíveis', help: 'Aviso de horários vagos para quem tem interesse.', enabled: false, timing: 'Manual, quando houver vagas', template: 'Oi, {nome_cliente}! Abriram horários em {data} às {horario} para {servico}. Quer reservar?' },
  { key: 'fidelidade', label: 'Atualização de fidelidade', help: 'Saldo de selos ou pontos.', enabled: false, timing: 'Ao acumular', template: 'Oi, {nome_cliente}! Você está com {pontos} de {meta} no programa de fidelidade. Falta pouco!' },
]

export const VARIABLES = ['nome_cliente', 'nome_profissional', 'servico', 'data', 'horario', 'valor', 'pontos', 'meta'] as const

/** Exemplo fictício usado na prévia. */
export const SAMPLE_VARS: Record<string, string> = {
  nome_cliente: 'Amanda (fictícia)',
  nome_profissional: 'Julia',
  servico: 'Extensão clássica',
  data: '15/12/2026',
  horario: '10:30',
  valor: 'R$ 180,00',
  pontos: '1',
  meta: '2',
}

export function render(template: string, vars: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => (key in vars ? vars[key] : m))
}

/** Configuração efetiva: padrão mesclado com as alterações salvas. */
export function automationsFor(db: DB) {
  return AUTOMATION_DEFAULTS.map((d) => {
    const saved = db.automations.find((a) => a.key === d.key)
    return saved ? { ...d, ...saved } : d
  })
}

export const automationLabel = (key: AutomationKey) => AUTOMATION_DEFAULTS.find((d) => d.key === key)?.label ?? key
