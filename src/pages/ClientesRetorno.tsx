import { useMemo, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { CheckCheck, MessageCircle, Search, Undo2 } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Modal } from '../components/Modal'
import { Badge, Button, Card, EmptyState, Feedback, GhostButton, inputClass } from '../components/ui'
import { todayISO } from '../lib/db'
import { automationsFor, render } from '../lib/messages'
import { formatDayMonth, formatPhone } from '../lib/metrics'
import { returnQueue, type ReturnItem } from '../lib/returns'
import { formatDateBR } from '../lib/scheduling'
import { useStore } from '../lib/store'
import { manualWhatsAppLink } from '../lib/whatsapp'

// Abas no topo das telas de clientes: a carteira inteira e quem precisa marcar retorno
export function ClientesTabs({ pending }: { pending: number }) {
  const tab = 'flex-1 rounded-md px-3 py-2 text-center text-sm transition-colors sm:flex-none'
  return (
    <nav aria-label="Listas de clientes" className="mb-4 flex rounded-lg border border-blush bg-white p-1">
      <NavLink to="/clientes" end className={({ isActive }) => `${tab} ${isActive ? 'bg-wine text-blush-light' : 'text-ink/70 hover:text-wine'}`}>
        Todas
      </NavLink>
      <NavLink to="/clientes/retorno" className={({ isActive }) => `${tab} ${isActive ? 'bg-wine text-blush-light' : 'text-ink/70 hover:text-wine'}`}>
        <span className="sm:hidden">Retorno</span>
        <span className="hidden sm:inline">Precisam de retorno</span>
        {pending > 0 && <span className="ml-1.5 rounded-full bg-rose px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">{pending}</span>}
      </NavLink>
    </nav>
  )
}

/** Quantas clientes ainda não receberam a mensagem de retorno (para o contador da aba). */
export function usePendingReturns() {
  const { db, business } = useStore()
  return useMemo(() => (business ? returnQueue(db, business, HORIZON).filter((it) => !wasContacted(it)).length : 0), [db, business])
}

const HORIZON = 30 // dias à frente que já entram na lista

type Filter = 'avisar' | 'vencidas' | 'avisadas'

// A mensagem vale para o ciclo atual: depois de um novo atendimento, a cliente volta para "a avisar"
function contactDate(it: ReturnItem) {
  const at = it.client.returnContacts?.[it.service.id]
  return at && at.slice(0, 10) >= it.lastDate ? at : null
}
const wasContacted = (it: ReturnItem) => contactDate(it) !== null

export function ClientesRetornoPage() {
  const { db, business, markReturnContact } = useStore()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Filter>('avisar')
  const [query, setQuery] = useState('')
  const [sending, setSending] = useState<ReturnItem | null>(null)
  const [notice, setNotice] = useState('')

  const all = useMemo(() => (business ? returnQueue(db, business, HORIZON) : []), [db, business])
  const counts = {
    avisar: all.filter((it) => !wasContacted(it)).length,
    vencidas: all.filter((it) => it.status === 'vencido' && !wasContacted(it)).length,
    avisadas: all.filter(wasContacted).length,
  }
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const digits = q.replace(/\D/g, '')
    return all
      .filter((it) => (filter === 'avisadas' ? wasContacted(it) : !wasContacted(it) && (filter === 'avisar' || it.status === 'vencido')))
      .filter((it) => !q || it.client.name.toLowerCase().includes(q) || it.service.name.toLowerCase().includes(q) || (digits.length > 0 && it.client.phone.includes(digits)))
  }, [all, filter, query])

  if (!business) return null

  const FILTERS: { key: Filter; label: string }[] = [
    { key: 'avisar', label: 'A avisar' },
    { key: 'vencidas', label: 'Vencidas' },
    { key: 'avisadas', label: 'Já avisadas' },
  ]

  return (
    <AppShell title="Clientes" subtitle="Quem precisa marcar retorno">
      <ClientesTabs pending={counts.avisar} />

      <p className="mb-4 text-sm text-ink/70">
        Clientes com retorno vencido ou previsto para os próximos {HORIZON} dias, pelo prazo de retorno de cada serviço. Quem já tem horário marcado não aparece.
      </p>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div role="group" aria-label="Filtrar" className="flex gap-2 overflow-x-auto pb-1 sm:pb-0">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors ${filter === f.key ? 'border-rose bg-rose text-white' : 'border-blush bg-white text-wine hover:border-rose/50'}`}
            >
              {f.label} <span className="tabular-nums opacity-80">{counts[f.key]}</span>
            </button>
          ))}
        </div>
        <label className="relative flex-1">
          <span className="sr-only">Pesquisar</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink/40" aria-hidden />
          <input className={`${inputClass} pl-9`} placeholder="Buscar por nome, serviço ou telefone" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>

      {notice && (
        <div className="mb-4">
          <Feedback tone="success">{notice}</Feedback>
        </div>
      )}

      {rows.length === 0 ? (
        <EmptyState
          title={filter === 'avisadas' ? 'Nenhuma mensagem enviada ainda' : 'Ninguém para avisar agora'}
          description={
            all.length === 0
              ? 'Defina o prazo de retorno de cada serviço em Serviços. Quando o retorno de uma cliente se aproximar, ela aparece aqui.'
              : filter === 'avisadas'
                ? 'Quando você enviar a mensagem de retorno, a cliente passa para esta lista.'
                : 'Todas as clientes desta lista já receberam a mensagem.'
          }
          action={all.length === 0 ? <Link to="/servicos" className="text-sm font-medium text-rose hover:underline">Ir para Serviços</Link> : undefined}
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="divide-y divide-blush">
            {rows.map((it) => {
              const sentAt = contactDate(it)
              return (
                <li key={it.client.id + it.service.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center md:px-5">
                  <button type="button" onClick={() => navigate(`/clientes/${it.client.id}`)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-blush-light font-display text-xs font-semibold text-wine">
                      {it.client.name.trim().charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-ink">{it.client.name}</span>
                      <span className="block truncate text-xs text-ink/60">
                        {it.service.name} · última visita {formatDateBR(it.lastDate)} · {formatPhone(it.client.phone)}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-2">
                        {it.status === 'vencido' ? (
                          <Badge tone="wine">Vencido há {it.daysOverdue} {it.daysOverdue === 1 ? 'dia' : 'dias'}</Badge>
                        ) : (
                          <Badge tone="rose">{it.dueDate === todayISO() ? 'Retorno hoje' : `Retorno em ${formatDayMonth(it.dueDate)}`}</Badge>
                        )}
                        {sentAt && <span className="text-xs text-ink/60">Avisada em {formatDateBR(sentAt.slice(0, 10))}</span>}
                        {!it.client.contactConsent && <span className="text-xs text-ink/60">Sem autorização de contato</span>}
                      </span>
                    </span>
                  </button>
                  <div className="flex gap-2 sm:shrink-0">
                    {sentAt ? (
                      <>
                        <Button size="sm" variant="secondary" className="flex-1 sm:flex-none" icon={<MessageCircle className="size-4" aria-hidden />} onClick={() => setSending(it)} disabled={!it.client.contactConsent}>
                          Reenviar
                        </Button>
                        <Button size="sm" variant="ghost" className="flex-1 sm:flex-none" icon={<Undo2 className="size-4" aria-hidden />} onClick={() => markReturnContact(it.client.id, it.service.id, false)}>
                          Desfazer
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" className="w-full sm:w-auto" icon={<MessageCircle className="size-4" aria-hidden />} onClick={() => setSending(it)} disabled={!it.client.contactConsent}>
                        Enviar mensagem
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {sending && (
        <SendModal
          key={sending.client.id + sending.service.id}
          item={sending}
          onClose={() => setSending(null)}
          onSent={() => {
            markReturnContact(sending.client.id, sending.service.id, true)
            setNotice(`Mensagem de retorno de ${sending.client.name} marcada como enviada.`)
            setSending(null)
          }}
        />
      )}
    </AppShell>
  )
}

function SendModal({ item, onClose, onSent }: { item: ReturnItem; onClose: () => void; onSent: () => void }) {
  const { db, business } = useStore()
  const template = automationsFor(db).find((a) => a.key === 'manutencao')?.template ?? ''
  const bookingLink = business ? `${window.location.origin}/p/${business.slug}` : ''
  const [text, setText] = useState(
    `${render(template, { nome_cliente: item.client.name.split(' ')[0], servico: item.service.name, nome_profissional: business?.name ?? '' })}${bookingLink ? `\n\nPara agendar: ${bookingLink}` : ''}`,
  )
  const link = manualWhatsAppLink(item.client.phone, text)

  return (
    <Modal open title={`Mensagem para ${item.client.name}`} description={`${item.service.name} · retorno ${item.status === 'vencido' ? 'vencido' : 'em ' + formatDateBR(item.dueDate)}`} onClose={onClose}>
      <div className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-ink">Texto (pode editar antes de enviar)</span>
          <textarea rows={6} className={inputClass} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <p className="text-xs text-ink/60">O WhatsApp abre com a mensagem pronta; o envio é feito por você. O modelo pode ser alterado em Automações → Lembrete de manutenção.</p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <GhostButton onClick={onClose}>Cancelar</GhostButton>
          <Button variant="secondary" icon={<CheckCheck className="size-4" aria-hidden />} onClick={onSent}>
            Já enviei por outro meio
          </Button>
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            onClick={onSent}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-rose px-4 text-sm font-medium text-white transition-colors hover:bg-[#bd2a74]"
          >
            <MessageCircle className="size-4" aria-hidden />
            Abrir no WhatsApp
          </a>
        </div>
      </div>
    </Modal>
  )
}
