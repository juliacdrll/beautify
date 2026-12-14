import { useMemo, useState } from 'react'
import { AppShell } from '../components/AppShell'
import { Badge, Button, Card, EmptyState, Feedback, GhostButton } from '../components/ui'

import { automationsFor, render } from '../lib/messages'
import { manualWhatsAppLink } from '../lib/whatsapp'
import { returnQueue, suggestSlots } from '../lib/returns'
import { formatDateBR } from '../lib/scheduling'
import { useStore } from '../lib/store'
import type { Client, Service } from '../lib/types'

export function RetornoPage() {
  const { db, business } = useStore()
  // Aviso fica no nível da página: a cliente sai da fila ao ser agendada e o item some
  const [notice, setNotice] = useState('')
  const items = useMemo(() => (business ? returnQueue(db, business) : []), [db, business])
  if (!business) return null

  return (
    <AppShell title="Retorno inteligente" subtitle="Clientes para reativar e manutenções">
      <Card className="mb-6 space-y-1 text-sm text-ink/80">
        <p>Clientes próximas do retorno recomendado (até 14 dias) ou já vencidas. Os horários sugeridos respeitam a agenda e as preferências da cliente.</p>
        <p className="text-xs text-ink/60">Nada é agendado sem a confirmação da cliente. Ao confirmar, o horário é checado de novo antes de ser registrado.</p>
      </Card>

      {notice && (
        <div className="mb-6">
          <Feedback tone="success">{notice}</Feedback>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState title="Ninguém para retornar agora" description="Quando um retorno recomendado se aproximar, a cliente aparece aqui. Defina o intervalo de retorno de cada serviço em Serviços." />
      ) : (
        <ul className="space-y-4">
          {items.map((it) => (
            <ReturnRow key={it.client.id + it.service.id} client={it.client} service={it.service} dueDate={it.dueDate} lastDate={it.lastDate} overdue={it.status === 'vencido'} daysOverdue={it.daysOverdue} onBooked={setNotice} />
          ))}
        </ul>
      )}
    </AppShell>
  )
}

function ReturnRow({ client, service, dueDate, lastDate, overdue, daysOverdue, onBooked }: { client: Client; service: Service; dueDate: string; lastDate: string; overdue: boolean; daysOverdue: number; onBooked: (msg: string) => void }) {
  const { db, business, createAppointment } = useStore()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<{ date: string; time: string } | null>(null)
  const [error, setError] = useState('')

  const slots = useMemo(() => (open && business ? suggestSlots(db, business, service, client) : []), [open, db, business, service, client])
  const template = automationsFor(db).find((a) => a.key === 'manutencao')?.template ?? ''
  // A mensagem indica o horário escolhido, para a cliente saber o que está sendo oferecido
  const message = picked
    ? `${render(template, { nome_cliente: client.name, servico: service.name, data: formatDateBR(picked.date), horario: picked.time })} Horário sugerido: ${formatDateBR(picked.date)} às ${picked.time}.`
    : ''
  const link = picked && client.contactConsent ? manualWhatsAppLink(client.phone, message) : null

  if (!business) return null

  return (
    <li>
      <Card className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="min-w-0 sm:flex-1">
            <p className="font-medium text-ink">{client.name}</p>
            <p className="text-xs text-ink/60">
              {service.name} · última visita {formatDateBR(lastDate)} · retorno em {formatDateBR(dueDate)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
          {overdue ? <Badge tone="wine">Vencido há {daysOverdue} dia(s)</Badge> : <Badge tone="rose">Próximo do retorno</Badge>}
          {!open && (
            <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
              Sugerir horários
            </Button>
          )}
          </div>
        </div>


        {open && (
          <div className="space-y-4 border-t border-blush pt-4">
            {!client.contactConsent && (
              <Feedback tone="error">Esta cliente não autorizou o contato. Não envie mensagens até obter a autorização.</Feedback>
            )}
            <div>
              <p className="mb-2 text-sm font-medium text-ink">Horários livres nos próximos 7 dias</p>
              {slots.length === 0 ? (
                <p className="text-sm text-ink/60">Nenhum horário livre compatível com as preferências da cliente. Tente ampliar a agenda.</p>
              ) : (
                <div role="group" aria-label="Horários sugeridos" className="flex flex-wrap gap-2">
                  {slots.map((s) => {
                    const on = picked?.date === s.date && picked?.time === s.time
                    return (
                      <button key={s.date + s.time} type="button" aria-pressed={on} onClick={() => { setPicked(s); setError('') }} className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${on ? 'border-rose bg-rose text-white' : 'border-blush bg-white text-wine hover:border-rose/50'}`}>
                        {formatDateBR(s.date)} · {s.time}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {picked && (
              <div className="space-y-3 rounded-lg bg-offwhite p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink/60">Mensagem sugerida</p>
                <p className="text-sm text-ink">{message}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {link ? (
                    <a href={link} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center rounded-lg border border-blush bg-white px-3 text-sm text-wine transition-colors hover:bg-blush-light">
                      Abrir no WhatsApp (envio manual)
                    </a>
                  ) : (
                    <span className="text-xs text-ink/60">Link disponível somente com autorização de contato.</span>
                  )}
                  <Button
                    size="sm"
                    onClick={() => {
                      setError('')
                      const res = createAppointment({ clientId: client.id, serviceId: service.id, date: picked.date, time: picked.time, paymentExpected: '', notes: 'Agendado após confirmação da cliente (retorno inteligente).' })
                      if (!res.ok) return setError(res.error)
                      onBooked(`${client.name} confirmou ${formatDateBR(picked.date)} às ${picked.time} (${service.name}). Horário registrado na agenda.`)
                      setOpen(false)
                      setPicked(null)
                    }}
                  >
                    Cliente confirmou este horário
                  </Button>
                </div>
                {error && <Feedback tone="error">{error}</Feedback>}
              </div>
            )}

            <div className="flex justify-end">
              <GhostButton onClick={() => { setOpen(false); setPicked(null) }}>Fechar sugestões</GhostButton>
            </div>
          </div>
        )}
      </Card>
    </li>
  )
}
