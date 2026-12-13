import { useState, type FormEvent } from 'react'
import { AppShell } from '../components/AppShell'
import { Button, Card, Feedback, Field, inputClass } from '../components/ui'
import { useStore } from '../lib/store'
import type { Business } from '../lib/types'

export function MeuNegocioPage() {
  const { business, updateBusiness } = useStore()
  if (!business) return null
  return <MeuNegocioForm key={business.id} business={business} onSave={updateBusiness} />
}

function MeuNegocioForm({ business, onSave }: { business: Business; onSave: (patch: Partial<Business>) => void }) {
  const [form, setForm] = useState({
    name: business.name,
    description: business.description,
    city: business.city,
    address: business.address,
    phone: business.phone,
    homeService: business.homeService,
  })
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))

  const save = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!form.name.trim()) return setError('Informe o nome comercial.')
    if (!form.city.trim()) return setError('Informe a cidade.')
    if (!form.address.trim() && !form.homeService) return setError('Informe o endereço ou marque atendimento em domicílio.')
    onSave({ ...form, name: form.name.trim(), description: form.description.trim(), city: form.city.trim(), address: form.address.trim(), phone: form.phone.trim() })
    setOk('Dados salvos. O catálogo público já mostra as novas informações.')
    setTimeout(() => setOk(''), 3000)
  }

  return (
    <AppShell title="Meu negócio" subtitle="Dados que aparecem para as clientes">
      <Card className="max-w-2xl">
        <form onSubmit={save} className="grid gap-5" noValidate>
          <Field label="Nome comercial" htmlFor="mn-name">
            <input id="mn-name" className={inputClass} value={form.name} onChange={(e) => set('name', e.target.value)} />
          </Field>
          <Field label="Sobre o negócio" htmlFor="mn-desc" hint="Aparece no topo do seu catálogo público.">
            <textarea id="mn-desc" rows={3} className={inputClass} value={form.description} onChange={(e) => set('description', e.target.value)} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Cidade" htmlFor="mn-city">
              <input id="mn-city" className={inputClass} value={form.city} onChange={(e) => set('city', e.target.value)} />
            </Field>
            <Field label="Telefone / WhatsApp" htmlFor="mn-phone">
              <input id="mn-phone" className={inputClass} inputMode="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            </Field>
          </div>
          <Field label="Endereço" htmlFor="mn-address">
            <input id="mn-address" className={inputClass} value={form.address} onChange={(e) => set('address', e.target.value)} />
          </Field>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" className="size-4 accent-rose" checked={form.homeService} onChange={(e) => set('homeService', e.target.checked)} />
            Também atendo em domicílio
          </label>
          <Field label="Link da página pública" htmlFor="mn-slug" hint="O endereço não muda. Ele é definido no cadastro.">
            <input id="mn-slug" className={`${inputClass} bg-offwhite font-mono`} value={`/p/${business.slug}`} readOnly />
          </Field>

          {error && <Feedback tone="error">{error}</Feedback>}
          {ok && <Feedback tone="success">{ok}</Feedback>}
          <div className="flex justify-end border-t border-blush pt-5">
            <Button type="submit">Salvar alterações</Button>
          </div>
        </form>
      </Card>
    </AppShell>
  )
}
