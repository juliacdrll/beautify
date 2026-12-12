import { useMemo, useState } from 'react'
import { Star } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Badge, Button, Card, EmptyState, Feedback, GhostButton, inputClass } from '../components/ui'
import { formatDateBR } from '../lib/scheduling'
import { useStore } from '../lib/store'
import type { Review } from '../lib/types'

export function AvaliacoesPage() {
  const { db, business, addReview } = useStore()
  const [rating, setRating] = useState<Record<string, number>>({})
  const [comment, setComment] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const data = useMemo(() => {
    if (!business) return null
    const reviews = db.reviews.filter((r) => r.businessId === business.id)
    const done = db.appointments.filter((a) => a.businessId === business.id && a.status === 'concluido').sort((a, b) => b.date.localeCompare(a.date))
    const pending = done.filter((a) => !reviews.some((r) => r.appointmentId === a.id))
    const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0
    return { reviews: [...reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), pending, avg }
  }, [db, business])

  if (!business || !data) return null
  const clientName = (id: string) => db.clients.find((c) => c.id === id)?.name ?? 'Cliente'
  const serviceName = (appointmentId: string) => {
    const a = db.appointments.find((x) => x.id === appointmentId)
    return business.services.find((s) => s.id === a?.serviceId)?.name ?? 'Serviço removido'
  }

  return (
    <AppShell title="Avaliações">
      <div className="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <div className="space-y-6">
          <Card>
            <p className="text-sm text-ink/70">Média geral</p>
            <p className="mt-2 flex items-baseline gap-2 font-display text-3xl font-semibold text-wine">
              {data.reviews.length ? data.avg.toFixed(1).replace('.', ',') : '—'}
              <span className="text-sm font-normal text-ink/60">· {data.reviews.length} avaliação(ões)</span>
            </p>
            <Stars value={Math.round(data.avg)} />
          </Card>

          <Card>
            <h2 className="mb-1 text-base">Atendimentos sem avaliação</h2>
            <p className="mb-4 text-xs text-ink/60">Somente atendimentos concluídos podem ser avaliados. Registre a nota recebida da cliente.</p>
            {data.pending.length === 0 ? (
              <EmptyState title="Tudo avaliado" description="Quando houver novos atendimentos concluídos, eles aparecem aqui." />
            ) : (
              <ul className="space-y-4">
                {data.pending.slice(0, 8).map((a) => (
                  <li key={a.id} className="space-y-2 rounded-lg border border-blush p-4">
                    <p className="text-sm font-medium text-ink">{clientName(a.clientId)} · {serviceName(a.id)}</p>
                    <p className="text-xs text-ink/60">{formatDateBR(a.date)}</p>
                    <Stars value={rating[a.id] ?? 0} onChange={(v) => setRating({ ...rating, [a.id]: v })} label="Nota da cliente" />
                    <input aria-label="Comentário" className={inputClass} placeholder="Comentário (opcional)" value={comment[a.id] ?? ''} onChange={(e) => setComment({ ...comment, [a.id]: e.target.value })} />
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        onClick={() => {
                          setError('')
                          const res = addReview(a.id, rating[a.id] ?? 0, comment[a.id] ?? '')
                          if (!res.ok) return setError(res.error)
                          setOk('Avaliação registrada.')
                          setTimeout(() => setOk(''), 2000)
                        }}
                      >
                        Registrar avaliação
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {error && <div className="mt-4"><Feedback tone="error">{error}</Feedback></div>}
            {ok && <div className="mt-4"><Feedback tone="success">{ok}</Feedback></div>}
          </Card>
        </div>

        <Card>
          <h2 className="mb-4 text-base">Histórico de avaliações</h2>
          {data.reviews.length === 0 ? (
            <EmptyState title="Nenhuma avaliação ainda" description="As avaliações registradas aparecem aqui, com espaço para sua resposta." />
          ) : (
            <ul className="space-y-5">
              {data.reviews.map((r) => (
                <ReviewItem key={r.id} review={r} clientName={clientName(r.clientId)} service={serviceName(r.appointmentId)} />
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AppShell>
  )
}

function ReviewItem({ review, clientName, service }: { review: Review; clientName: string; service: string }) {
  const { respondReview } = useStore()
  const [reply, setReply] = useState('')
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  return (
    <li className="space-y-2 border-b border-blush pb-5 last:border-0">
      <div className="flex flex-wrap items-center gap-3">
        <Stars value={review.rating} />
        <Badge>{clientName}</Badge>
        <span className="text-xs text-ink/60">{service} · {formatDateBR(review.createdAt.slice(0, 10))}</span>
      </div>
      {review.comment && <p className="text-sm text-ink/80">“{review.comment}”</p>}
      {review.response && !editing ? (
        <div className="rounded-lg bg-offwhite p-3 text-sm">
          <p className="text-xs font-semibold text-wine">Sua resposta</p>
          <p className="mt-1 text-ink/80">{review.response}</p>
          <GhostButton className="mt-1" onClick={() => { setReply(review.response); setEditing(true) }}>Editar resposta</GhostButton>
        </div>
      ) : (
        <div className="space-y-2">
          <textarea aria-label="Resposta à avaliação" rows={2} className={inputClass} placeholder="Responder à cliente" value={reply} onChange={(e) => setReply(e.target.value)} />
          {error && <Feedback tone="error">{error}</Feedback>}
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const res = respondReview(review.id, reply)
                if (!res.ok) return setError(res.error)
                setEditing(false)
                setError('')
              }}
            >
              Salvar resposta
            </Button>
          </div>
        </div>
      )}
    </li>
  )
}

export function Stars({ value, onChange, label }: { value: number; onChange?: (v: number) => void; label?: string }) {
  return (
    <div role={onChange ? 'radiogroup' : 'img'} aria-label={label ?? `${value} de 5 estrelas`} className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= value
        const content = <Star className={`size-4 ${filled ? 'fill-rose text-rose' : 'text-blush'}`} aria-hidden />
        return onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} estrela${n > 1 ? 's' : ''}`} onClick={() => onChange(n)} className="rounded p-0.5 hover:scale-110">
            {content}
          </button>
        ) : (
          <span key={n}>{content}</span>
        )
      })}
    </div>
  )
}
