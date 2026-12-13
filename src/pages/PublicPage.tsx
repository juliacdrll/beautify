import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check, Clock, MapPin, Search, Star } from 'lucide-react'
import { LogoMark } from '../components/Brand'
import { RATIO_CSS, cardStyle, pageStyle, themeOf } from '../lib/catalogTheme'
import { Modal } from '../components/Modal'
import { Button, EmptyState, Feedback, Field, GhostButton, inputClass } from '../components/ui'
import { addDays, todayISO } from '../lib/db'
import { formatBRL } from '../lib/metrics'
import { availableSlots, formatDateBR, serviceFitsDate } from '../lib/scheduling'
import { SPECIALTIES, specialtyLabel } from '../lib/specialties'
import { useStore } from '../lib/store'
import type { Business, DB, Service } from '../lib/types'
import { Stars } from './Avaliacoes'

type Sort = 'destaque' | 'preco' | 'duracao' | 'nome'

// Catálogo público da profissional: busca, filtro por especialidade e agendamento por serviço.
export function PublicPage() {
  const { slug = '' } = useParams()
  const { db, ready, getBusinessBySlug, loadPublicCatalog } = useStore()
  const business = getBusinessBySlug(slug)
  const [status, setStatus] = useState<'loading' | 'ok' | 'missing' | 'error'>('loading')

  // Busca o catálogo no banco ao abrir a página (depois de saber se há uma sessão)
  useEffect(() => {
    if (!ready) return
    let alive = true
    setStatus('loading')
    loadPublicCatalog(slug)
      .then((found) => alive && setStatus(found ? 'ok' : 'missing'))
      .catch(() => alive && setStatus('error'))
    return () => {
      alive = false
    }
  }, [ready, slug, loadPublicCatalog])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState<Sort>('destaque')
  const [booking, setBooking] = useState<Service | null>(null)

  const services = business?.services ?? []
  const categories = useMemo(() => [...new Set(services.map((s) => s.category))], [services])

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return services
      .filter((s) => !category || s.category === category)
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q))
      .sort((a, b) => {
        if (sort === 'preco') return a.price - b.price
        if (sort === 'duracao') return a.duration - b.duration
        if (sort === 'nome') return a.name.localeCompare(b.name)
        return 0
      })
  }, [services, query, category, sort])

  if (status === 'loading' && !business) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-offwhite p-6" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-4 text-sm text-ink/60">
          <LogoMark height={40} className="animate-pulse" />
          Carregando…
        </div>
      </div>
    )
  }

  if (status === 'error' && !business) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-offwhite p-6">
        <EmptyState title="Não foi possível carregar a página" description="Verifique a sua conexão e tente de novo em alguns instantes." />
      </div>
    )
  }

  if (!business) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-offwhite p-6">
        <EmptyState title="Página não encontrada" description="Confira o endereço recebido ou entre em contato com a profissional." />
      </div>
    )
  }

  // Aparência escolhida pela profissional (padrão BEAUTIFY quando não personalizada)
  const theme = themeOf(business.catalogTheme)

  // Serviços agrupados por categoria (na ordem do catálogo de especialidades)
  const groups = SPECIALTIES.filter((sp) => list.some((s) => s.category === sp.id)).map((sp) => ({
    id: sp.id,
    label: sp.label,
    items: list.filter((s) => s.category === sp.id),
  }))

  const reviews = db.reviews.filter((r) => r.businessId === business.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0

  return (
    <div className="min-h-dvh" style={pageStyle(theme)}>
      <header className="sticky top-0 z-20 border-b border-blush" style={{ background: theme.surface }}>
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-3">
          <LogoMark height={30} />
          <p className="min-w-0 flex-1 truncate font-display text-sm font-semibold text-wine">{business.name}</p>
          <a href="#catalogo" className="text-sm font-medium text-rose hover:underline">
            Serviços
          </a>
        </div>
      </header>

      <section className="border-b border-blush" style={{ background: theme.surface }}>
        <div className="mx-auto max-w-6xl px-5 pb-8 pt-8">
          <h1 className="text-2xl sm:text-3xl">{business.name}</h1>
          {business.description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink/75">{business.description}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink/70">
            <span className="flex items-center gap-2">
              <MapPin className="size-4" aria-hidden />
              {[business.city, business.address].filter(Boolean).join(' · ') || 'Localização a combinar'}
              {business.homeService && ' · atende em domicílio'}
            </span>
            {theme.showReviews && reviews.length > 0 && (
              <a href="#avaliacoes" className="flex items-center gap-2 hover:text-wine">
                <Star className="size-4 fill-rose text-rose" aria-hidden />
                {avg.toFixed(1).replace('.', ',')} · {reviews.length} avaliação(ões)
              </a>
            )}
          </div>
        </div>
      </section>

      <main id="catalogo" className="mx-auto max-w-6xl space-y-6 px-5 py-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Buscar serviço</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink/40" aria-hidden />
            <input className={`${inputClass} pl-9`} placeholder="Buscar serviço" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <select aria-label="Ordenar" className={`${inputClass} md:w-56`} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="destaque">Ordenar: destaque</option>
            <option value="preco">Menor preço</option>
            <option value="duracao">Menor duração</option>
            <option value="nome">Nome (A–Z)</option>
          </select>
        </div>

        {categories.length > 1 && (
          <div role="group" aria-label="Categorias" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
            <Chip on={category === ''} onClick={() => setCategory('')}>Todos</Chip>
            {categories.map((c) => (
              <Chip key={c} on={category === c} onClick={() => setCategory(c)}>{specialtyLabel(c)}</Chip>
            ))}
          </div>
        )}

        {list.length === 0 ? (
          <EmptyState title={services.length ? 'Nenhum serviço encontrado' : 'Serviços em breve'} description={services.length ? 'Tente outra busca ou categoria.' : 'A profissional ainda não publicou serviços.'} />
        ) : (
          <div className="space-y-10">
            {groups.map((g) => (
              <section key={g.id} aria-labelledby={`cat-${g.id}`}>
                <div className={`mb-4 flex items-baseline justify-between border-b border-blush pb-2 ${theme.showCategoryTitles ? '' : 'sr-only'}`}>
                  <h2 id={`cat-${g.id}`} className="text-xl">{g.label}</h2>
                  <span className="text-xs text-ink/60">{g.items.length} serviço(s)</span>
                </div>
                <ul className={`grid gap-4 sm:grid-cols-2 ${theme.columns === 3 ? 'lg:grid-cols-3' : ''}`}>
            {g.items.map((s) => (
              <li key={s.id}>
                <article className="flex h-full flex-col overflow-hidden p-5 transition-shadow hover:shadow-md" style={cardStyle(theme)}>
                  {s.photo && <img src={s.photo} alt={s.name} loading="lazy" className="-mx-5 -mt-5 mb-4 w-[calc(100%+2.5rem)] max-w-none object-cover" style={{ aspectRatio: RATIO_CSS[theme.imageRatio] }} />}
                  {/* A categoria já aparece no título da seção; o selo só volta quando os títulos estão ocultos */}
                  {(!theme.showCategoryTitles || s.requiresDeposit) && (
                    <div className="mb-3 flex items-start justify-between gap-3">
                      {!theme.showCategoryTitles && <span className="rounded-md bg-blush-light px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-wine">{specialtyLabel(s.category)}</span>}
                      {s.requiresDeposit && <span className="ml-auto text-[11px] text-ink/60">sinal exigido</span>}
                    </div>
                  )}
                  <h3 className="text-lg leading-snug">{s.name}</h3>
                  {theme.showDescription && s.description && <p className="mt-1 line-clamp-2 text-sm opacity-75">{s.description}</p>}
                  <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-ink/60">
                    <Clock className="size-3.5 shrink-0" aria-hidden />
                    <span>{s.duration} min{s.prepTime ? ` + ${s.prepTime} min de preparação` : ''}</span>
                    {s.interval > 0 && <span>· retorno em {s.interval} dias</span>}
                  </p>
                  <div className="mt-auto flex items-end justify-between gap-3 pt-5">
                    <p className="font-display text-2xl font-semibold" style={{ color: theme.primary }}>{formatBRL(s.price)}</p>
                    <Button onClick={() => setBooking(s)} style={{ background: theme.primary }}>Agendar</Button>
                  </div>
                </article>
              </li>
            ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        {theme.showReviews && reviews.length > 0 && (
          <section id="avaliacoes" aria-labelledby="av-title" className="pt-6">
            <h2 id="av-title" className="mb-4 text-xl">Avaliações</h2>
            <ul className="grid gap-4 md:grid-cols-3">
              {reviews.slice(0, 6).map((r) => (
                <li key={r.id} className="p-4 text-sm" style={cardStyle(theme)}>
                  <Stars value={r.rating} label={`${r.rating} de 5 estrelas`} />
                  {r.comment && <p className="mt-2 text-ink/80">“{r.comment}”</p>}
                  {r.response && <p className="mt-2 text-xs text-wine">Resposta: {r.response}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="flex flex-col items-center gap-2 pt-10 text-center text-xs text-ink/50">
          <p>{business.name} · agendamento online</p>
          <p>
            Tecnologia BEAUTIFY ·{' '}
            <Link to="/privacidade" target="_blank" className="hover:underline">
              Privacidade
            </Link>{' '}
            ·{' '}
            <Link to="/termos" target="_blank" className="hover:underline">
              Termos
            </Link>
          </p>
        </footer>
      </main>

      {booking && <BookingDialog key={booking.id} slug={slug} business={business} db={db} service={booking} onClose={() => setBooking(null)} />}
    </div>
  )
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`shrink-0 rounded-full border px-4 py-1.5 text-sm transition-colors ${on ? 'border-wine bg-wine text-blush-light' : 'border-blush bg-white text-ink/80 hover:border-rose/50'}`}>
      {children}
    </button>
  )
}

const DAYS_AHEAD = 14

// Diálogo de agendamento em etapas: data → horário → dados → confirmação.
function BookingDialog({ slug, business, db, service, onClose }: { slug: string; business: Business; db: DB; service: Service; onClose: () => void }) {
  const { publicBook } = useStore()
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [form, setForm] = useState({ name: '', phone: '', consent: false })
  const [error, setError] = useState('')
  const [done, setDone] = useState<{ date: string; time: string } | null>(null)

  // Dias da janela com a contagem de horários livres (recalculada a cada abertura)
  const days = useMemo(() => {
    const today = todayISO()
    return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i))
      .filter((d) => serviceFitsDate(service, d))
      .map((d) => ({ date: d, slots: availableSlots({ business, appointments: db.appointments, blocks: db.blocks }, service, d) }))
  }, [business, db.appointments, db.blocks, service])

  const slots = days.find((d) => d.date === date)?.slots ?? []

  const [sending, setSending] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSending(true)
    const res = await publicBook(slug, { ...form, serviceId: service.id, date, time })
    setSending(false)
    if (!res.ok) return setError(res.error)
    setDone({ date, time })
  }

  const title = done ? 'Solicitação enviada' : service.name

  return (
    <Modal open title={title} description={done ? undefined : `${formatBRL(service.price)} · ${service.duration} min`} onClose={onClose} width="max-w-xl">
      {done ? (
        <div className="space-y-4 text-center">
          <Check className="mx-auto size-12 rounded-full bg-blush-light p-3 text-rose" aria-hidden />
          <p className="text-sm text-ink/80">
            Você pediu <strong>{service.name}</strong> para {formatDateBR(done.date)} às {done.time}. A profissional vai confirmar o seu horário.
          </p>
          <Button onClick={onClose}>Fechar</Button>
        </div>
      ) : (
        <div className="space-y-6">
          <ol className="flex gap-2 text-xs text-ink/60" aria-label="Etapas">
            {['Data', 'Horário', 'Seus dados'].map((label, i) => (
              <li key={label} className={`flex items-center gap-1.5 ${step >= i + 1 ? 'text-wine' : ''}`}>
                <span className={`grid size-5 place-items-center rounded-full text-[11px] font-semibold ${step > i + 1 ? 'bg-wine text-blush' : step === i + 1 ? 'bg-rose text-white' : 'bg-blush text-wine'}`}>{i + 1}</span>
                {label}
                {i < 2 && <span className="mx-1 text-blush">—</span>}
              </li>
            ))}
          </ol>

          {step === 1 && (
            <section className="space-y-3">
              <p className="text-sm font-medium text-ink">Escolha o dia</p>
              {days.length === 0 ? (
                <p className="text-sm text-ink/60">Este serviço não tem dias disponíveis nas próximas semanas.</p>
              ) : (
                <div role="group" aria-label="Dias disponíveis" className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {days.map(({ date: d, slots: s }) => {
                    const [, m, dd] = d.split('-')
                    const on = date === d
                    return (
                      <button key={d} type="button" disabled={s.length === 0} aria-pressed={on} onClick={() => { setDate(d); setTime(''); setStep(2) }} className={`rounded-xl border px-2 py-2 text-center transition-colors disabled:opacity-40 ${on ? 'border-rose bg-blush-light' : 'border-blush bg-white hover:border-rose/50'}`}>
                        <span className="block text-[11px] uppercase text-ink/60">{new Date(d + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short' })}</span>
                        <span className="block font-display text-lg font-semibold text-wine">{dd}/{m}</span>
                        <span className="block text-[11px] text-ink/60">{s.length ? `${s.length} horário(s)` : 'lotado'}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {step === 2 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-ink">Horários em {formatDateBR(date)}</p>
                <GhostButton onClick={() => setStep(1)}>Trocar dia</GhostButton>
              </div>
              {slots.length === 0 ? (
                <p className="text-sm text-ink/60">Nenhum horário livre neste dia.</p>
              ) : (
                <div role="group" aria-label="Horários disponíveis" className="flex flex-wrap gap-2">
                  {slots.map((t) => (
                    <button key={t} type="button" aria-pressed={time === t} onClick={() => { setTime(t); setStep(3) }} className={`rounded-lg border px-3.5 py-2 text-sm transition-colors ${time === t ? 'border-rose bg-rose text-white' : 'border-blush bg-white text-wine hover:border-rose/50'}`}>
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {step === 3 && (
            <form onSubmit={submit} className="space-y-5" noValidate>
              <div className="flex items-center justify-between rounded-lg bg-offwhite p-3 text-sm">
                <span>{service.name} · {formatDateBR(date)} às {time}</span>
                <GhostButton onClick={() => setStep(2)}>Trocar</GhostButton>
              </div>
              <Field label="Seu nome" htmlFor="pub-name">
                <input id="pub-name" className={inputClass} autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <Field label="Telefone com DDD" htmlFor="pub-phone">
                <input id="pub-phone" inputMode="tel" autoComplete="tel" className={inputClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </Field>
              <label className="flex items-start gap-2 text-sm text-ink">
                <input type="checkbox" className="mt-1 size-4 accent-rose" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
                <span>Autorizo o contato pelo WhatsApp para confirmação e lembretes deste atendimento.</span>
              </label>
              <p className="text-xs leading-relaxed text-ink/60">
                Seu nome e telefone serão usados por <strong className="font-medium text-ink/80">{business.name}</strong> só para cuidar deste agendamento e
                do seu atendimento. Para pedir acesso, correção ou exclusão dos seus dados, fale com o estabelecimento. Veja a{' '}
                <Link to="/privacidade" target="_blank" className="text-rose underline">
                  Política de Privacidade
                </Link>
                .
              </p>
              {error && <Feedback tone="error">{error}</Feedback>}
              <div className="flex justify-end">
                <Button type="submit" size="lg" loading={sending}>Solicitar agendamento</Button>
              </div>
            </form>
          )}
        </div>
      )}
    </Modal>
  )
}
