import { useState, type FormEvent } from 'react'
import { Button, Feedback, Field, GhostButton, inputClass } from './ui'
import { todayISO } from '../lib/db'
import type { Payment } from '../lib/types'
import type { Result } from '../lib/store'

export const METHODS: { value: Payment['method']; label: string }[] = [
  { value: 'pix', label: 'Pix' },
  { value: 'cartao', label: 'Cartão' },
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'transferencia', label: 'Transferência' },
]

export const RECEITA_CATEGORIES = ['Serviço avulso', 'Venda de produto', 'Outros']

export type LancamentoValues = {
  description: string
  category: string
  amount: number
  method: Payment['method']
  date: string
  note: string
}

/**
 * Formulário único de lançamento financeiro. Receita e despesa usam
 * exatamente os mesmos campos, na mesma ordem e no mesmo lugar; só
 * mudam as opções de categoria e o texto do botão.
 */
export function LancamentoForm({
  kind,
  categories,
  initial,
  onSave,
  onCancel,
  onSaved,
}: {
  kind: 'receita' | 'despesa'
  categories: string[]
  initial?: Partial<LancamentoValues>
  onSave: (values: LancamentoValues) => Result
  onCancel?: () => void
  onSaved?: () => void
}) {
  // valor é mantido como texto enquanto digita
  const [form, setForm] = useState<Omit<LancamentoValues, 'amount'> & { amount: string }>({
    description: initial?.description ?? '',
    category: initial?.category ?? categories[0],
    amount: initial?.amount !== undefined ? String(initial.amount).replace('.', ',') : '',
    method: initial?.method ?? 'pix',
    date: initial?.date ?? todayISO(),
    note: initial?.note ?? '',
  })
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!form.description.trim()) return setError(kind === 'receita' ? 'Descreva a receita.' : 'Descreva a despesa.')
    const amount = Number(String(form.amount).replace(',', '.'))
    if (!(amount > 0)) return setError('Informe um valor maior que zero.')
    const res = onSave({ ...form, amount })
    if (!res.ok) return setError(res.error)
    if (onSaved) return onSaved()
    setForm((f) => ({ ...f, description: '', amount: '', note: '' }))
    setOk(kind === 'receita' ? 'Receita registrada.' : 'Despesa registrada.')
    setTimeout(() => setOk(''), 2000)
  }

  const label = kind === 'receita' ? 'Registrar receita' : 'Registrar despesa'

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Descrição" htmlFor={`${kind}-desc`}>
        <input id={`${kind}-desc`} className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </Field>
      <Field label="Categoria" htmlFor={`${kind}-cat`}>
        <select id={`${kind}-cat`} className={inputClass} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </Field>
      <Field label="Valor (R$)" htmlFor={`${kind}-amount`}>
        <input id={`${kind}-amount`} inputMode="decimal" className={inputClass} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
      </Field>
      <Field label="Forma de pagamento" htmlFor={`${kind}-method`}>
        <select id={`${kind}-method`} className={inputClass} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as Payment['method'] })}>
          {METHODS.map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
      </Field>
      <Field label="Data" htmlFor={`${kind}-date`}>
        <input id={`${kind}-date`} type="date" className={inputClass} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
      </Field>
      <Field label="Observação" htmlFor={`${kind}-note`}>
        <input id={`${kind}-note`} className={inputClass} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
      </Field>
      <div className="space-y-3 sm:col-span-2">
        {error && <Feedback tone="error">{error}</Feedback>}
        {ok && <Feedback tone="success">{ok}</Feedback>}
        <div className="flex justify-end gap-3">
          {onCancel && <GhostButton onClick={onCancel}>Cancelar</GhostButton>}
          <Button type="submit">{initial ? (kind === 'receita' ? 'Salvar receita' : 'Salvar correção') : label}</Button>
        </div>
      </div>
    </form>
  )
}
