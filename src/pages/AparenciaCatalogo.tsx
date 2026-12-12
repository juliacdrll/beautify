import { useState } from 'react'
import { AppShell } from '../components/AppShell'
import { Button, Card, Feedback, Field, GhostButton, inputClass } from '../components/ui'
import { CARD_LABEL, DEFAULT_CATALOG_THEME, FONT_CSS, RADIUS_PX, RATIO_CSS, cardStyle, isHex, pageStyle, themeOf } from '../lib/catalogTheme'
import { formatBRL } from '../lib/metrics'
import { useStore } from '../lib/store'
import { specialtyLabel } from '../lib/specialties'
import type { CatalogTheme } from '../lib/types'

const COLORS: { key: 'primary' | 'background' | 'surface' | 'text'; label: string }[] = [
  { key: 'primary', label: 'Cor de destaque (preços e botões)' },
  { key: 'background', label: 'Fundo da página' },
  { key: 'surface', label: 'Fundo dos cards' },
  { key: 'text', label: 'Cor do texto' },
]

export function AparenciaCatalogoPage() {
  const { business, updateCatalogTheme } = useStore()
  if (!business) return null
  return <AparenciaForm key={business.slug} slug={business.slug} name={business.name} saved={themeOf(business.catalogTheme)} services={business.services} description={business.description} onSave={updateCatalogTheme} />
}

function AparenciaForm({
  slug,
  name,
  saved,
  services,
  description,
  onSave,
}: {
  slug: string
  name: string
  saved: CatalogTheme
  services: { id: string; name: string; category: string; price: number; duration: number; description: string; photo?: string }[]
  description: string
  onSave: (t: CatalogTheme) => { ok: boolean; error?: string }
}) {
  const [draft, setDraft] = useState<CatalogTheme>(saved)
  const [hexText, setHexText] = useState<Record<string, string>>({ primary: saved.primary, background: saved.background, surface: saved.surface, text: saved.text })
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const set = <K extends keyof CatalogTheme>(k: K, v: CatalogTheme[K]) => setDraft((d) => ({ ...d, [k]: v }))

  const setColor = (key: 'primary' | 'background' | 'surface' | 'text', value: string) => {
    setHexText((h) => ({ ...h, [key]: value }))
    if (isHex(value)) set(key, value)
  }

  const save = () => {
    setError('')
    if (COLORS.some((c) => !isHex(hexText[c.key]))) return setError('Confira as cores: use o formato #RRGGBB.')
    const res = onSave({ ...draft })
    if (!res.ok) return setError(res.error ?? 'Não foi possível salvar.')
    setOk('Aparência salva. A página pública já usa a nova configuração.')
    setTimeout(() => setOk(''), 3000)
  }

  const sample = services.slice(0, 3)
  const isDirty = JSON.stringify(draft) !== JSON.stringify(saved)

  return (
    <AppShell title="Aparência do catálogo" subtitle="Personalize a página que os clientes veem">
      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <Card className="space-y-6">
          <section className="space-y-4">
            <h2 className="text-base">Cores</h2>
            {COLORS.map((c) => (
              <div key={c.key} className="flex items-center gap-3">
                <input
                  type="color"
                  aria-label={c.label}
                  value={isHex(hexText[c.key]) ? hexText[c.key] : '#000000'}
                  onChange={(e) => setColor(c.key, e.target.value.toUpperCase())}
                  className="size-10 cursor-pointer rounded-md border border-blush bg-white p-1"
                />
                <div className="min-w-0 flex-1">
                  <label htmlFor={`hex-${c.key}`} className="block text-sm text-ink">{c.label}</label>
                  <input id={`hex-${c.key}`} className={`${inputClass} mt-1 font-mono`} value={hexText[c.key]} onChange={(e) => setColor(c.key, e.target.value)} />
                </div>
              </div>
            ))}
          </section>

          <section className="grid gap-4">
            <h2 className="text-base">Formato</h2>
            <Field label="Cantos" htmlFor="ap-radius">
              <select id="ap-radius" className={inputClass} value={draft.radius} onChange={(e) => set('radius', e.target.value as CatalogTheme['radius'])}>
                <option value="reto">Retos</option>
                <option value="suave">Suaves</option>
                <option value="arredondado">Arredondados</option>
              </select>
            </Field>
            <Field label="Estilo dos cards" htmlFor="ap-card">
              <select id="ap-card" className={inputClass} value={draft.cardStyle} onChange={(e) => set('cardStyle', e.target.value as CatalogTheme['cardStyle'])}>
                {(Object.keys(CARD_LABEL) as CatalogTheme['cardStyle'][]).map((k) => (
                  <option key={k} value={k}>{CARD_LABEL[k]}</option>
                ))}
              </select>
            </Field>
            <Field label="Proporção das fotos" htmlFor="ap-ratio">
              <select id="ap-ratio" className={inputClass} value={draft.imageRatio} onChange={(e) => set('imageRatio', e.target.value as CatalogTheme['imageRatio'])}>
                <option value="4:3">4:3 (padrão)</option>
                <option value="1:1">Quadrada</option>
                <option value="16:9">Panorâmica (16:9)</option>
              </select>
            </Field>
            <Field label="Fonte" htmlFor="ap-font">
              <select id="ap-font" className={inputClass} value={draft.font} onChange={(e) => set('font', e.target.value as CatalogTheme['font'])}>
                <option value="Inter">Inter (moderna)</option>
                <option value="Montserrat">Montserrat (destaque)</option>
                <option value="Georgia">Georgia (clássica)</option>
              </select>
            </Field>
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-medium text-ink">Cards por linha</legend>
              <div className="flex gap-2">
                {([2, 3] as const).map((n) => (
                  <button key={n} type="button" aria-pressed={draft.columns === n} onClick={() => set('columns', n)} className={`flex-1 rounded-lg border px-3 py-2 text-sm transition-colors ${draft.columns === n ? 'border-rose bg-blush-light text-wine' : 'border-blush bg-white text-ink/70'}`}>
                    {n} por linha
                  </button>
                ))}
              </div>
            </fieldset>
          </section>

          <section className="space-y-3">
            <h2 className="text-base">Exibir na página</h2>
            {([
              ['showDescription', 'Descrição dos serviços'],
              ['showCategoryTitles', 'Título de cada categoria'],
              ['showReviews', 'Avaliações'],
            ] as const).map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" className="size-4 accent-rose" checked={draft[k]} onChange={(e) => set(k, e.target.checked)} />
                {label}
              </label>
            ))}
          </section>

          {error && <Feedback tone="error">{error}</Feedback>}
          {ok && <Feedback tone="success">{ok}</Feedback>}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-blush pt-5">
            <GhostButton onClick={() => setDraft({ ...DEFAULT_CATALOG_THEME })}>Restaurar padrão</GhostButton>
            <div className="flex gap-2">
              <a href={`/p/${slug}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-lg border border-blush bg-white px-4 text-sm text-wine transition-colors hover:bg-blush-light">
                Ver página
              </a>
              <Button disabled={!isDirty} onClick={save}>Salvar aparência</Button>
            </div>
          </div>
        </Card>

        <Card className="p-0">
          <div className="border-b border-blush px-5 py-3 text-xs text-ink/60">Prévia ao vivo, com os seus serviços</div>
          <div style={{ ...pageStyle(draft), borderRadius: 0 }} className="min-h-[420px] p-6">
            <div className="mb-6 flex items-center justify-between gap-3">
              <p className="text-xl font-semibold" style={{ color: draft.text }}>{name}</p>
              <span className="text-sm font-medium" style={{ color: draft.primary }}>Serviços</span>
            </div>
            {draft.showDescription && description && <p className="mb-5 text-sm opacity-80">{description}</p>}
            {draft.showCategoryTitles && <p className="mb-3 text-xs font-semibold uppercase tracking-wide opacity-60">Exemplo de categoria</p>}
            <div className={`grid gap-4 ${draft.columns === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
              {(sample.length ? sample : [{ id: 'x', name: 'Serviço de exemplo', category: 'manicure', price: 80, duration: 60, description: 'Descrição curta do serviço', photo: undefined }]).map((s) => (
                <article key={s.id} className="overflow-hidden p-4" style={cardStyle(draft)}>
                  <div className="mb-3 grid place-items-center overflow-hidden bg-black/5" style={{ aspectRatio: RATIO_CSS[draft.imageRatio], borderRadius: RADIUS_PX[draft.radius] }}>
                    {s.photo ? <img src={s.photo} alt="" className="size-full object-cover" /> : <span className="text-xs opacity-50">foto do serviço</span>}
                  </div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide opacity-60">{specialtyLabel(s.category)}</p>
                  <p className="mt-1 font-medium" style={{ fontFamily: FONT_CSS[draft.font] }}>{s.name}</p>
                  {draft.showDescription && <p className="mt-1 text-xs opacity-70">{s.description}</p>}
                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-semibold" style={{ color: draft.primary }}>{formatBRL(s.price)}</span>
                    <span className="text-xs opacity-60">{s.duration} min</span>
                  </div>
                </article>
              ))}
            </div>
            {draft.showReviews && <p className="mt-6 text-xs opacity-60">Avaliações aparecem aqui.</p>}
          </div>
        </Card>
      </div>
      <p className="mt-4 text-xs text-ink/60">Link público: /p/{slug}</p>
    </AppShell>
  )
}
