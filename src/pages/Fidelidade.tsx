import { useEffect, useMemo, useState, type FormEvent } from 'react'
import QRCode from 'qrcode'
import { AppShell } from '../components/AppShell'
import { CARD_ACCENTS, CARD_ICONS } from '../components/CardIcons'
import { LoyaltyCard } from '../components/LoyaltyCard'
import { Badge, Button, Card, EmptyState, Feedback, Field, inputClass } from '../components/ui'
import { cardStatus, getLoyalty, loyaltyBalance } from '../lib/loyalty'
import { formatDateBR } from '../lib/scheduling'
import { useStore } from '../lib/store'
import { DEFAULT_LOYALTY, type CardAccent, type CardIconKey, type LoyaltyConfig, type LoyaltyModel } from '../lib/types'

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
                const status = cardStatus(config, db.loyaltyMovements, client.id)
                const ready = status.ready
                const pct = status.progress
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
                    <CardLinkPanel clientId={client.id} clientName={client.name} slug={business.slug} token={client.loyaltyToken} onError={(text) => setFeedback({ tone: 'error', text })} />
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

/** Link pessoal do cartão da cliente, com QR code e troca de link (em duas etapas). */
function CardLinkPanel({ clientId, clientName, slug, token, onError }: { clientId: string; clientName: string; slug: string; token?: string; onError: (text: string) => void }) {
  const { ensureCardToken, regenerateCardToken } = useStore()
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState<string | undefined>(token)
  const [qr, setQr] = useState('')
  const [confirmTrocar, setConfirmTrocar] = useState(false)
  const [copied, setCopied] = useState(false)

  const url = current ? `${window.location.origin}/p/${slug}/cartao/${current}` : ''

  useEffect(() => {
    if (!url) return
    QRCode.toDataURL(url, { margin: 1, width: 180, color: { dark: '#4a0e28', light: '#ffffff' } }).then(setQr).catch(() => setQr(''))
  }, [url])

  const toggle = () => {
    if (!open) {
      try {
        setCurrent(ensureCardToken(clientId))
      } catch {
        onError(`Não foi possível gerar o link de ${clientName}.`)
        return
      }
    }
    setConfirmTrocar(false)
    setOpen(!open)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      onError('Não foi possível copiar. Selecione o link e copie manualmente.')
    }
  }

  return (
    <div>
      <button type="button" onClick={toggle} className="text-xs font-medium text-rose hover:underline" aria-expanded={open}>
        {open ? 'Ocultar cartão da cliente' : 'Cartão da cliente (link e QR)'}
      </button>
      {open && current && (
        <div className="mt-2 flex flex-col gap-3 rounded-lg border border-blush bg-offwhite p-3 sm:flex-row sm:items-start">
          {qr && <img src={qr} alt={`QR code do cartão de ${clientName}`} className="h-36 w-36 rounded bg-white p-1" />}
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-xs text-ink/60">Envie este link ou mostre o QR code. Quem tiver o link vê o cartão.</p>
            <p className="break-all rounded bg-white px-2 py-1.5 text-xs text-ink">{url}</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={copy}>{copied ? 'Copiado' : 'Copiar link'}</Button>
              {!confirmTrocar ? (
                <Button size="sm" variant="secondary" onClick={() => setConfirmTrocar(true)}>Gerar novo link</Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => {
                    setCurrent(regenerateCardToken(clientId))
                    setConfirmTrocar(false)
                  }}
                >
                  Confirmar: o link atual deixa de funcionar
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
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

  const sampleBalance = form.model === 'off' ? null : Math.min(form.target, Math.max(0, Math.floor(form.target * 0.6)))

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <p className="text-sm font-medium text-ink">Prévia do cartão</p>
        <LoyaltyCard
          cardName={form.cardName}
          icon={form.icon}
          accent={form.accent}
          model={form.model}
          balance={sampleBalance}
          target={form.target}
          progress={sampleBalance === null ? 0 : Math.min(100, Math.round((sampleBalance / Math.max(1, form.target)) * 100))}
          reward={form.reward}
          holder="Exemplo de cliente"
        />
      </div>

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
          <fieldset className="space-y-4 rounded-lg border border-blush p-4">
            <legend className="px-1 text-sm font-medium text-ink">Aparência do cartão</legend>
            <Field label="Nome do cartão" htmlFor="lo-card-name" hint="Como aparece para a cliente. Ex.: Clube da Lu">
              <input id="lo-card-name" className={inputClass} maxLength={40} value={form.cardName} onChange={(e) => setForm({ ...form, cardName: e.target.value })} />
            </Field>
            <div>
              <p className="mb-2 text-sm font-medium text-ink">Ícone</p>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(CARD_ICONS) as CardIconKey[]).map((key) => {
                  const { Icon, label } = CARD_ICONS[key]
                  const on = form.icon === key
                  return (
                    <button key={key} type="button" aria-label={label} aria-pressed={on} onClick={() => setForm({ ...form, icon: key })} className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${on ? 'border-rose bg-blush-light text-wine' : 'border-blush bg-white text-ink/70 hover:border-rose/50'}`}>
                      <Icon size={18} aria-hidden="true" />
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-ink">Cor</p>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(CARD_ACCENTS) as CardAccent[]).map((key) => {
                  const on = form.accent === key
                  return (
                    <button key={key} type="button" aria-label={CARD_ACCENTS[key].label} aria-pressed={on} onClick={() => setForm({ ...form, accent: key })} className={`h-9 w-9 rounded-full border-2 transition ${CARD_ACCENTS[key].swatch} ${on ? 'border-ink ring-2 ring-rose/40' : 'border-white'}`} />
                  )
                })}
              </div>
            </div>
          </fieldset>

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
          <Field label="Serviço do prêmio (opcional)" htmlFor="lo-reward-service" hint="Se o prêmio for um serviço do catálogo, escolha aqui.">
            <select id="lo-reward-service" className={inputClass} value={form.rewardServiceId} onChange={(e) => setForm({ ...form, rewardServiceId: e.target.value })}>
              <option value="">Sem serviço vinculado</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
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
