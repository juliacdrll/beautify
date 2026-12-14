import { useEffect, useMemo, useState, type FormEvent } from 'react'
import QRCode from 'qrcode'
import { Copy, MessageCircle, RefreshCw } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { CARD_ACCENTS, CARD_ICONS } from '../components/CardIcons'
import { LoyaltyCard } from '../components/LoyaltyCard'
import { Modal } from '../components/Modal'
import { Badge, Button, Card, EmptyState, Feedback, Field, inputClass } from '../components/ui'
import { cardStatus, getLoyalty } from '../lib/loyalty'
import { formatDateBR } from '../lib/scheduling'
import { useStore } from '../lib/store'
import { manualWhatsAppLink } from '../lib/whatsapp'
import { DEFAULT_LOYALTY, type CardAccent, type CardIconKey, type Client, type LoyaltyConfig, type LoyaltyModel } from '../lib/types'

const MODELS: { value: LoyaltyModel; label: string; help: string }[] = [
  { value: 'off', label: 'Desativado', help: 'Nenhum acúmulo é registrado.' },
  { value: 'visitas', label: 'Por visitas', help: 'Cada atendimento concluído gera um selo.' },
  { value: 'pontos', label: 'Por pontos', help: 'Pontos proporcionais ao valor pago.' },
  { value: 'procedimento', label: 'Por procedimento', help: 'Cada atendimento dos serviços participantes gera pontos fixos.' },
]

type Aba = 'programa' | 'aparencia' | 'clientes'
const ABAS: { value: Aba; label: string }[] = [
  { value: 'programa', label: 'Programa' },
  { value: 'aparencia', label: 'Aparência do cartão' },
  { value: 'clientes', label: 'Clientes e saldos' },
]

export function FidelidadePage() {
  const { business, updateLoyalty } = useStore()
  const [aba, setAba] = useState<Aba>('programa')
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const config = business ? getLoyalty(business) : DEFAULT_LOYALTY
  if (!business) return null

  return (
    <AppShell title="Fidelidade" subtitle="Programa de recompensas configurável">
      <nav aria-label="Seções da fidelidade" className="mb-6 flex gap-1 overflow-x-auto rounded-xl bg-blush-light p-1">
        {ABAS.map((a) => (
          <button
            key={a.value}
            type="button"
            aria-current={aba === a.value ? 'page' : undefined}
            onClick={() => {
              setAba(a.value)
              setFeedback(null)
            }}
            className={`shrink-0 rounded-lg px-3 py-2 text-sm font-medium sm:px-4 transition-colors ${aba === a.value ? 'bg-white text-wine shadow-sm' : 'text-ink/70 hover:text-ink'}`}
          >
            {a.label}
          </button>
        ))}
      </nav>

      {/* O formulário fica montado (só escondido) para não perder alterações ao trocar de aba */}
      <div hidden={aba === 'clientes'}>
        <Card>
          <ProgramaEditor
            key={JSON.stringify(config)}
            initial={config}
            services={business.services}
            section={aba === 'aparencia' ? 'aparencia' : 'programa'}
            onSave={(c) => {
              const res = updateLoyalty(c)
              setFeedback(res.ok ? { tone: 'success', text: 'Programa salvo.' } : { tone: 'error', text: res.error })
              return res
            }}
          />
          {feedback && aba !== 'clientes' && <div className="mt-4"><Feedback tone={feedback.tone}>{feedback.text}</Feedback></div>}
        </Card>
      </div>

      {aba === 'clientes' && <ClientesTab config={config} />}
    </AppShell>
  )
}

/* ---------- Aba Clientes: lista enxuta; o cartão de cada cliente abre numa janela ---------- */

function ClientesTab({ config }: { config: LoyaltyConfig }) {
  const { db, business, redeemReward } = useStore()
  const [search, setSearch] = useState('')
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [cartaoDe, setCartaoDe] = useState<Client | null>(null)

  const rows = useMemo(() => {
    if (!business) return []
    const q = search.trim().toLowerCase()
    return db.clients
      .filter((c) => c.businessId === business.id && (!q || c.name.toLowerCase().includes(q)))
      .map((c) => ({ client: c, status: cardStatus(config, db.loyaltyMovements, c.id) }))
      .sort((a, b) => (b.status.balance ?? 0) - (a.status.balance ?? 0))
  }, [db, business, config, search])

  if (!business) return null
  const unit = config.model === 'visitas' ? 'selos' : 'pontos'

  return (
    <Card>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-base">Clientes e saldos</h2>
        <input aria-label="Buscar cliente" className={`${inputClass} sm:w-56`} placeholder="Buscar cliente" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      {feedback && <div className="mb-4"><Feedback tone={feedback.tone}>{feedback.text}</Feedback></div>}

      {config.model === 'off' ? (
        <EmptyState title="Programa desativado" description="Ative um modelo na aba Programa para começar a registrar selos e pontos." />
      ) : rows.length === 0 ? (
        <EmptyState title="Nenhuma cliente" description="Os saldos aparecem aqui conforme as clientes concluírem atendimentos." />
      ) : (
        <ul className="divide-y divide-blush">
          {rows.map(({ client, status }) => (
            <li key={client.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{client.name}</p>
                <p className="text-xs text-ink/60">{status.balance ?? 0} de {config.target} {unit}</p>
              </div>
              {status.ready ? <Badge tone="success">Recompensa disponível</Badge> : <Badge>{status.progress}%</Badge>}
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setCartaoDe(client)}>Cartão</Button>
                <Button
                  size="sm"
                  variant={status.ready ? 'primary' : 'secondary'}
                  disabled={!status.ready}
                  onClick={() => {
                    const res = redeemReward(client.id)
                    setFeedback(res.ok ? { tone: 'success', text: `Recompensa resgatada para ${client.name}.` } : { tone: 'error', text: res.error })
                  }}
                >
                  Resgatar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {cartaoDe && <CartaoClienteModal client={cartaoDe} config={config} onClose={() => setCartaoDe(null)} />}
    </Card>
  )
}

/* ---------- Janela do cartão de uma cliente: link, QR, mensagem para enviar e movimentos ---------- */

function CartaoClienteModal({ client, config, onClose }: { client: Client; config: LoyaltyConfig; onClose: () => void }) {
  const { db, business, ensureCardToken, regenerateCardToken } = useStore()
  const [token, setToken] = useState<string | null>(null)
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)
  const [confirmTrocar, setConfirmTrocar] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')

  const slug = business?.slug ?? ''
  const url = token ? `${window.location.origin}/p/${slug}/cartao/${token}` : ''
  const primeiroNome = client.name.trim().split(' ')[0] || ''
  const unidade = config.model === 'visitas' ? 'selos' : 'pontos'

  // Gera o token na primeira abertura (ou reaproveita o existente)
  useEffect(() => {
    try {
      setToken(ensureCardToken(client.id))
    } catch {
      setErro('Não foi possível gerar o link deste cartão.')
    }
    // ensureCardToken é estável; o efeito roda só ao abrir para esta cliente
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client.id])

  // QR code e mensagem padrão, sempre que o link muda
  useEffect(() => {
    if (!url) return
    QRCode.toDataURL(url, { margin: 1, width: 200, color: { dark: '#4a0e28', light: '#ffffff' } }).then(setQr).catch(() => setQr(''))
    setMensagem(
      `Oi${primeiroNome ? `, ${primeiroNome}` : ''}! Este é o seu cartão fidelidade de ${business?.name ?? 'nosso salão'}. Você acompanha seus ${unidade} por aqui: ${url}`,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(mensagem || url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setErro('Não foi possível copiar. Selecione o texto e copie manualmente.')
    }
  }

  const whatsappHref = client.phone && mensagem ? manualWhatsAppLink(client.phone, mensagem) : null
  const movimentos = db.loyaltyMovements.filter((m) => m.clientId === client.id).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6)

  return (
    <Modal open title={`Cartão de ${client.name}`} description="Envie o link para a cliente ou mostre o QR code." onClose={onClose} width="max-w-xl">
      <div className="space-y-5 overflow-y-auto px-6 py-5">
        {erro && <Feedback tone="error">{erro}</Feedback>}

        {url && (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            {qr && <img src={qr} alt={`QR code do cartão de ${client.name}`} className="h-40 w-40 shrink-0 rounded-lg border border-blush bg-white p-1" />}
            <div className="min-w-0 flex-1 space-y-3">
              <p className="break-all rounded-lg bg-offwhite px-3 py-2 text-xs text-ink">{url}</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" icon={<Copy className="size-4" aria-hidden />} onClick={copy}>
                  {copied ? 'Copiado' : 'Copiar mensagem'}
                </Button>
                {whatsappHref && (
                  <a href={whatsappHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-3 py-2 text-sm font-medium text-white hover:opacity-90">
                    <MessageCircle className="size-4" aria-hidden /> Enviar pelo WhatsApp
                  </a>
                )}
              </div>
              {!client.phone && <p className="text-xs text-ink/60">Esta cliente não tem telefone cadastrado. Copie a mensagem e envie por onde preferir.</p>}
            </div>
          </div>
        )}

        <Field label="Mensagem" htmlFor="cartao-msg" hint="Você pode editar antes de enviar. O WhatsApp abre com o texto; o envio é feito por você.">
          <textarea id="cartao-msg" rows={4} className={inputClass} value={mensagem} onChange={(e) => setMensagem(e.target.value)} />
        </Field>

        <div className="rounded-lg border border-blush p-4">
          {!confirmTrocar ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-ink/60">Se o link vazou, gere outro. O atual deixa de funcionar.</p>
              <Button size="sm" variant="secondary" icon={<RefreshCw className="size-4" aria-hidden />} onClick={() => setConfirmTrocar(true)}>Gerar novo link</Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-ink">Confirma? O link atual para de funcionar.</p>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setConfirmTrocar(false)}>Cancelar</Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setToken(regenerateCardToken(client.id))
                    setConfirmTrocar(false)
                  }}
                >
                  Gerar novo link
                </Button>
              </div>
            </div>
          )}
        </div>

        {movimentos.length > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-medium text-ink">Últimos movimentos</h3>
            <ul className="space-y-1 text-xs text-ink/70">
              {movimentos.map((m) => (
                <li key={m.id}>
                  {formatDateBR(m.at.slice(0, 10))} · {m.kind === 'acumulo' ? `+${m.units}` : `−${m.units}`} · {m.description}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Modal>
  )
}

/* ---------- Formulário Programa / Aparência (um formulário, um botão salvar) ---------- */

function ProgramaEditor({
  initial,
  services,
  section,
  onSave,
}: {
  initial: LoyaltyConfig
  services: { id: string; name: string }[]
  section: 'programa' | 'aparencia'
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
    <form onSubmit={submit} className="space-y-6" noValidate>
      {section === 'aparencia' ? (
        <div className="space-y-5">
          {form.model === 'off' ? (
            <p className="text-sm text-ink/70">Ative um modelo na aba Programa para ver a prévia do cartão.</p>
          ) : (
            <div className="space-y-2">
              <p className="text-sm font-medium text-ink">Prévia</p>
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
          )}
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
        </div>
      ) : (
        <div className="space-y-6">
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
        </div>
      )}

      {error && <Feedback tone="error">{error}</Feedback>}
      <div className="flex justify-end">
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}
