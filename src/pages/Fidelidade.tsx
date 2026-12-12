import { useMemo, useState, type FormEvent } from 'react'
import { AppShell } from '../components/AppShell'
import { Badge, Button, Card, EmptyState, Feedback, Field, inputClass } from '../components/ui'
import { getLoyalty, loyaltyBalance } from '../lib/loyalty'
import { formatDateBR } from '../lib/scheduling'
import { useStore } from '../lib/store'
import { DEFAULT_LOYALTY, type LoyaltyConfig, type LoyaltyModel } from '../lib/types'

const MODELS: { value: LoyaltyModel; label: string; help: string }[] = [
  { value: 'off', label: 'Desativado', help: 'Nenhum acúmulo é registrado.' },
  { value: 'visitas', label: 'Por visitas', help: 'Cada atendimento concluído gera um selo.' },
  { value: 'pontos', label: 'Por pontos', help: 'Pontos proporcionais ao valor pago.' },
  { value: 'procedimento', label: 'Por procedimento', help: 'Cada atendimento dos serviços participantes gera pontos fixos.' },
]

export function FidelidadePage() {
  const { db, business, updateLoyalty, redeemReward } = useStore()
  const [search, setSearch] = useState('')
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const config = business ? getLoyalty(business) : DEFAULT_LOYALTY
  const rows = useMemo(() => {
    if (!business) return []
    const q = search.trim().toLowerCase()
    return db.clients
      .filter((c) => c.businessId === business.id && (!q || c.name.toLowerCase().includes(q)))
      .map((c) => {
        const balance = loyaltyBalance(config, db.loyaltyMovements, c.id)
        const last = db.loyaltyMovements.filter((m) => m.clientId === c.id).sort((a, b) => b.at.localeCompare(a.at))[0]
        return { client: c, balance, last }
      })
      .sort((a, b) => b.balance - a.balance)
  }, [db, business, config, search])

  if (!business) return null

  const unit = config.model === 'visitas' ? 'selos' : 'pontos'

  return (
    <AppShell title="Fidelidade" subtitle="Programa de recompensas configurável">
      <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
        <Card>
          <h2 className="mb-1 text-base">Programa</h2>
          <p className="mb-5 text-xs text-ink/60">Alterações valem para atendimentos concluídos a partir de agora.</p>
          <ConfigForm
            key={JSON.stringify(config)}
            initial={config}
            services={business.services}
            onSave={(c) => {
              const res = updateLoyalty(c)
              setFeedback(res.ok ? { tone: 'success', text: 'Programa salvo.' } : { tone: 'error', text: res.error })
              return res
            }}
          />
          {feedback && <div className="mt-4"><Feedback tone={feedback.tone}>{feedback.text}</Feedback></div>}
        </Card>

        <Card>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base">Clientes e saldos</h2>
            <input aria-label="Buscar cliente" className={`${inputClass} sm:w-56`} placeholder="Buscar cliente" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {config.model === 'off' ? (
            <EmptyState title="Programa desativado" description="Escolha um modelo ao lado para começar a registrar selos e pontos." />
          ) : rows.length === 0 ? (
            <EmptyState title="Nenhuma cliente" description="Os saldos aparecem aqui conforme as clientes concluírem atendimentos." />
          ) : (
            <ul className="divide-y divide-blush">
              {rows.map(({ client, balance, last }) => {
                const ready = balance >= config.target
                const pct = Math.min(100, (balance / config.target) * 100)
                return (
                  <li key={client.id} className="space-y-2 py-3">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{client.name}</p>
                        <p className="text-xs text-ink/60">
                          {balance} de {config.target} {unit}{last ? ` · último movimento ${formatDateBR(last.at.slice(0, 10))}` : ''}
                        </p>
                      </div>
                      {ready ? <Badge tone="success">Recompensa disponível</Badge> : <Badge>{Math.round(pct)}%</Badge>}
                      <Button
                        size="sm"
                        variant={ready ? 'primary' : 'secondary'}
                        disabled={!ready}
                        onClick={() => {
                          const res = redeemReward(client.id)
                          setFeedback(res.ok ? { tone: 'success', text: `Recompensa resgatada para ${client.name}.` } : { tone: 'error', text: res.error })
                        }}
                      >
                        Resgatar
                      </Button>
                    </div>
                    <div className="h-1.5 rounded-full bg-blush-light">
                      <div className="h-1.5 rounded-full bg-rose" style={{ width: `${pct}%` }} />
                    </div>
                    <MovementList clientId={client.id} />
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </AppShell>
  )
}

function MovementList({ clientId }: { clientId: string }) {
  const { db } = useStore()
  const list = db.loyaltyMovements.filter((m) => m.clientId === clientId).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 4)
  if (list.length === 0) return null
  return (
    <ul className="space-y-0.5 pl-1 text-xs text-ink/60">
      {list.map((m) => (
        <li key={m.id}>
          {formatDateBR(m.at.slice(0, 10))} · {m.kind === 'acumulo' ? `+${m.units}` : `−${m.units}`} · {m.description}
        </li>
      ))}
    </ul>
  )
}

function ConfigForm({
  initial,
  services,
  onSave,
}: {
  initial: LoyaltyConfig
  services: { id: string; name: string }[]
  onSave: (c: LoyaltyConfig) => { ok: boolean; error?: string }
}) {
  const [form, setForm] = useState<LoyaltyConfig>(initial)
  const [error, setError] = useState('')
  const toggleService = (id: string) =>
    setForm((f) => ({ ...f, serviceIds: f.serviceIds.includes(id) ? f.serviceIds.filter((x) => x !== id) : [...f.serviceIds, id] }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    const res = onSave(form)
    if (!res.ok) setError(res.error ?? 'Erro ao salvar.')
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium text-ink">Modelo</legend>
        {MODELS.map((m) => (
          <label key={m.value} className="flex cursor-pointer items-start gap-3 rounded-lg border border-blush bg-white px-4 py-3 text-sm has-[:checked]:border-rose has-[:checked]:bg-blush-light">
            <input type="radio" name="model" className="mt-1 accent-rose" checked={form.model === m.value} onChange={() => setForm({ ...form, model: m.value })} />
            <span>
              <span className="font-medium text-ink">{m.label}</span>
              <span className="block text-xs text-ink/60">{m.help}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {form.model !== 'off' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={form.model === 'visitas' ? 'Selos para recompensa' : 'Pontos para recompensa'} htmlFor="lo-target">
              <input id="lo-target" inputMode="numeric" className={inputClass} value={String(form.target)} onChange={(e) => setForm({ ...form, target: Number(e.target.value) })} />
            </Field>
            <Field label="Validade dos acúmulos (dias)" htmlFor="lo-validity" hint="0 = sem validade.">
              <input id="lo-validity" inputMode="numeric" className={inputClass} value={String(form.validityDays)} onChange={(e) => setForm({ ...form, validityDays: Number(e.target.value) || 0 })} />
            </Field>
          </div>
          <Field label="Recompensa" htmlFor="lo-reward" hint="Ex.: Esmaltação de cortesia">
            <input id="lo-reward" className={inputClass} value={form.reward} onChange={(e) => setForm({ ...form, reward: e.target.value })} />
          </Field>
          {form.model === 'pontos' && (
            <Field label="Pontos a cada R$ 1" htmlFor="lo-ppr" hint="Ex.: 0,1 = 1 ponto a cada R$ 10. Pontos são arredondados para baixo por atendimento.">
              <input id="lo-ppr" inputMode="decimal" className={inputClass} value={String(form.pointsPerReal).replace('.', ',')} onChange={(e) => setForm({ ...form, pointsPerReal: Number(e.target.value.replace(',', '.')) || 0 })} />
            </Field>
          )}
          {form.model === 'procedimento' && (
            <Field label="Pontos por atendimento" htmlFor="lo-ppp">
              <input id="lo-ppp" inputMode="numeric" className={inputClass} value={String(form.pointsPerProcedure)} onChange={(e) => setForm({ ...form, pointsPerProcedure: Number(e.target.value) || 0 })} />
            </Field>
          )}
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium text-ink">Serviços participantes</legend>
            <p className="mb-2 text-xs text-ink/60">Sem seleção, todos os serviços participam.</p>
            <div className="flex flex-wrap gap-2">
              {services.map((s) => {
                const on = form.serviceIds.includes(s.id)
                return (
                  <button key={s.id} type="button" aria-pressed={on} onClick={() => toggleService(s.id)} className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${on ? 'border-rose bg-blush-light text-wine' : 'border-blush bg-white text-ink/70 hover:border-rose/50'}`}>
                    {s.name}
                  </button>
                )
              })}
            </div>
          </fieldset>
        </>
      )}

      {error && <Feedback tone="error">{error}</Feedback>}
      <div className="flex justify-end">
        <Button type="submit">Salvar programa</Button>
      </div>
    </form>
  )
}
