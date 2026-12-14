import { useState, type FormEvent } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Modal } from '../components/Modal'
import { Badge, Button, Card, DangerButton, EmptyState, Feedback, Field, GhostButton, IconButton, inputClass } from '../components/ui'
import { useStore } from '../lib/store'
import { SPECIALTIES, specialtyLabel } from '../lib/specialties'
import type { Service } from '../lib/types'

type FormState = Omit<Service, 'id' | 'price' | 'duration' | 'interval' | 'prepTime'> & { price: string; duration: string; interval: string; prepTime: string }

const blank = (category = ''): FormState => ({
  name: '',
  category,
  description: '',
  price: '',
  duration: '60',
  interval: '0',
  prepTime: '0',
  availability: 'todos',
  requiresDeposit: false,
})

const fromService = (s: Service): FormState => ({
  ...s,
  price: String(s.price).replace('.', ','),
  duration: String(s.duration),
  interval: String(s.interval),
  prepTime: String(s.prepTime),
})

export function ServicosPage() {
  const { business, addService, updateService, removeService } = useStore()
  const [editing, setEditing] = useState<Service | 'new' | null>(null)
  const [toDelete, setToDelete] = useState<Service | null>(null)
  const services = business?.services ?? []

  if (!business) return null
  const selected = SPECIALTIES.filter((s) => business.specialties.includes(s.id))

  return (
    <AppShell
      title="Serviços"
      actions={
        <Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setEditing('new')}>
          Novo serviço
        </Button>
      }
    >
      <div className="mb-4 flex items-center justify-between gap-3 lg:hidden">
        <p className="text-sm text-ink/70">{services.length} serviço(s)</p>
        <Button size="sm" icon={<Plus className="size-4" aria-hidden />} onClick={() => setEditing('new')}>
          Novo
        </Button>
      </div>

      {services.length === 0 ? (
        <EmptyState title="Nenhum serviço cadastrado" description="Cadastre os procedimentos com valor e duração. A agenda usa essas informações para calcular os horários." />
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-blush">
            {services.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-4 sm:px-5">
                <div className="min-w-0 basis-full sm:flex-1 sm:basis-auto">
                  <p className="font-medium text-ink">{s.name}</p>
                  <p className="text-xs text-ink/60">
                    {s.duration} min{s.prepTime ? ` + ${s.prepTime} min de preparação` : ''} · {s.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    {s.interval > 0 ? ` · retorno em ${s.interval} dias` : ''}
                  </p>
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <Badge tone="rose">{specialtyLabel(s.category)}</Badge>
                  {s.requiresDeposit && <Badge>Sinal exigido</Badge>}
                  <span className="ml-auto flex items-center gap-1 sm:ml-0">
                    <IconButton label={`Editar ${s.name}`} onClick={() => setEditing(s)} icon={<Pencil className="size-4" aria-hidden />} />
                    <IconButton label={`Excluir ${s.name}`} onClick={() => setToDelete(s)} icon={<Trash2 className="size-4" aria-hidden />} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Modal
        open={editing !== null}
        title={editing === 'new' ? 'Novo serviço' : 'Editar serviço'}
        description="Duração e preparação são usadas para calcular a agenda."
        onClose={() => setEditing(null)}
        width="max-w-2xl"
      >
        {editing !== null && (
          <ServiceForm
            key={editing === 'new' ? 'new' : editing.id}
            initial={editing === 'new' ? null : editing}
            categories={selected}
            defaultCategory={selected[0]?.id ?? ''}
            onSave={(payload) => {
              if (editing === 'new') addService(payload)
              else updateService(editing.id, payload)
              setEditing(null)
            }}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      <Modal open={toDelete !== null} title="Excluir serviço?" description="Os atendimentos já registrados mantêm o nome e o valor do serviço. Esta ação não pode ser desfeita." onClose={() => setToDelete(null)}>
        <div className="flex justify-end gap-3">
          <GhostButton onClick={() => setToDelete(null)}>Cancelar</GhostButton>
          <DangerButton
            onClick={() => {
              if (toDelete) removeService(toDelete.id)
              setToDelete(null)
            }}
          >
            Excluir serviço
          </DangerButton>
        </div>
      </Modal>
    </AppShell>
  )
}

function ServiceForm({
  initial,
  categories,
  defaultCategory,
  onSave,
  onCancel,
}: {
  initial: Service | null
  categories: { id: string; label: string }[]
  defaultCategory: string
  onSave: (s: Omit<Service, 'id'>) => void
  onCancel: () => void
}) {
  const [form, setForm] = useState<FormState>(initial ? fromService(initial) : blank(defaultCategory))
  const [error, setError] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    const price = Number(form.price.replace(',', '.'))
    const duration = Number(form.duration)
    const prepTime = Number(form.prepTime) || 0
    const interval = Number(form.interval) || 0
    if (!form.name.trim()) return setError('Informe o nome do procedimento.')
    if (!form.category) return setError('Escolha a categoria.')
    if (form.price === '' || !(price >= 0)) return setError('Informe um valor válido.')
    if (!(duration > 0)) return setError('A duração deve ser maior que zero.')
    onSave({
      name: form.name.trim(),
      category: form.category,
      description: form.description.trim(),
      price,
      duration,
      prepTime,
      interval,
      availability: form.availability,
      requiresDeposit: form.requiresDeposit,
      photo: form.photo || undefined,
    })
  }

  // Foto opcional: redimensionada no navegador para caber no catálogo e no armazenamento local
  function onPhoto(file: File | undefined) {
    setError('')
    if (!file) return
    if (!file.type.startsWith('image/')) return setError('Escolha um arquivo de imagem (JPG, PNG ou WebP).')
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const max = 800
      const scale = Math.min(1, max / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
      const data = canvas.toDataURL('image/jpeg', 0.85)
      URL.revokeObjectURL(url)
      if (data.length > 400_000) return setError('A foto ficou grande demais. Use uma imagem menor.')
      setForm((f) => ({ ...f, photo: data }))
    }
    img.onerror = () => setError('Não foi possível abrir essa imagem.')
    img.src = url
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome do procedimento" htmlFor="sv-name">
          <input id="sv-name" className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Categoria" htmlFor="sv-cat" hint={categories.length ? undefined : 'Escolha especialidades no cadastro.'}>
          <select id="sv-cat" className={inputClass} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            <option value="">Selecione</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Valor (R$)" htmlFor="sv-price">
          <input id="sv-price" inputMode="decimal" className={inputClass} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
        </Field>
        <Field label="Duração (minutos)" htmlFor="sv-dur">
          <input id="sv-dur" inputMode="numeric" className={inputClass} value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
        </Field>
        <Field label="Preparação (minutos)" htmlFor="sv-prep">
          <input id="sv-prep" inputMode="numeric" className={inputClass} value={form.prepTime} onChange={(e) => setForm({ ...form, prepTime: e.target.value })} />
        </Field>
        <Field label="Retorno recomendado (dias)" htmlFor="sv-int" hint="0 = sem retorno programado.">
          <input id="sv-int" inputMode="numeric" className={inputClass} value={form.interval} onChange={(e) => setForm({ ...form, interval: e.target.value })} />
        </Field>
        <Field label="Disponibilidade" htmlFor="sv-avail">
          <select id="sv-avail" className={inputClass} value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value as Service['availability'] })}>
            <option value="todos">Todos os dias</option>
            <option value="dias-uteis">Dias úteis</option>
            <option value="fins-de-semana">Fins de semana</option>
          </select>
        </Field>
        <Field label="Descrição" htmlFor="sv-desc">
          <input id="sv-desc" className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" className="size-4 accent-rose" checked={form.requiresDeposit} onChange={(e) => setForm({ ...form, requiresDeposit: e.target.checked })} />
        Exigir sinal antecipado
      </label>
      <div className="space-y-2">
        <p className="text-sm font-medium text-ink">Foto (opcional)</p>
        <div className="flex items-center gap-4">
          <div className="grid h-20 w-28 shrink-0 place-items-center overflow-hidden rounded-lg border border-dashed border-blush bg-offwhite">
            {form.photo ? <img src={form.photo} alt="" className="size-full object-cover" /> : <span className="text-xs text-ink/50">sem foto</span>}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="sv-photo" className="inline-flex cursor-pointer text-sm font-medium text-rose hover:underline">
              {form.photo ? 'Trocar foto' : 'Enviar foto'}
            </label>
            <input id="sv-photo" type="file" accept="image/*" className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} />
            {form.photo && (
              <button type="button" onClick={() => setForm((f) => ({ ...f, photo: undefined }))} className="block text-xs text-ink/60 underline hover:text-wine">
                Remover foto
              </button>
            )}
            <p className="text-xs text-ink/60">Aparece no card do catálogo. JPG ou PNG.</p>
          </div>
        </div>
      </div>
      {error && <Feedback tone="error">{error}</Feedback>}
      <div className="flex justify-end gap-3 border-t border-blush pt-5">
        <GhostButton onClick={onCancel}>Cancelar</GhostButton>
        <Button type="submit">{initial ? 'Salvar alterações' : 'Adicionar serviço'}</Button>
      </div>
    </form>
  )
}
