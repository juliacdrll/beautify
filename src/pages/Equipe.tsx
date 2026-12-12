import { useMemo, useState, type FormEvent } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Modal } from '../components/Modal'
import { Badge, Button, Card, EmptyState, Feedback, Field, GhostButton, IconButton, inputClass } from '../components/ui'
import { formatBRL } from '../lib/metrics'
import { useStore } from '../lib/store'
import type { Member, MemberRole } from '../lib/types'

const ROLES: { value: MemberRole; label: string }[] = [
  { value: 'proprietaria', label: 'Proprietária' },
  { value: 'administradora', label: 'Administradora' },
  { value: 'profissional', label: 'Profissional' },
  { value: 'recepcionista', label: 'Recepcionista' },
]

// Permissões por perfil. Estas regras são só de interface: a aplicação real
// depende de políticas RLS no banco, ainda não configuradas.
const PERMISSIONS: { area: string; roles: Record<MemberRole, string> }[] = [
  { area: 'Agenda', roles: { proprietaria: 'Completa', administradora: 'Completa', profissional: 'Própria agenda', recepcionista: 'Completa' } },
  { area: 'Clientes', roles: { proprietaria: 'Completa', administradora: 'Completa', profissional: 'Próprias clientes', recepcionista: 'Cadastro e agenda' } },
  { area: 'Financeiro', roles: { proprietaria: 'Completo', administradora: 'Completo', profissional: 'Sem acesso', recepcionista: 'Recebimentos' } },
  { area: 'Equipe e comissões', roles: { proprietaria: 'Completo', administradora: 'Sem comissões', profissional: 'Própria comissão', recepcionista: 'Sem acesso' } },
]

export function EquipePage() {
  const { db, business, user } = useStore()
  const [editing, setEditing] = useState<Member | 'new' | null>(null)

  const rows = useMemo(() => {
    if (!business) return []
    const pct = (m: Member | null) => (m ? m.commissionPercent : 0)
    const stats = (id: string | null) => {
      const apps = db.appointments.filter((a) => a.businessId === business.id && a.status === 'concluido' && (id ? a.professionalId === id : !a.professionalId))
      const ids = new Set(apps.map((a) => a.id))
      const revenue = db.payments.filter((p) => ids.has(p.appointmentId)).reduce((s, p) => s + p.amount, 0)
      return { served: apps.length, revenue }
    }
    const owner = { id: null as string | null, name: user?.name ?? 'Proprietária', role: 'proprietaria' as const, pct: 0 }
    const ownerRow = { ...owner, ...stats(null), commission: 0, active: true }
    const memberRows = db.members
      .filter((m) => m.businessId === business.id)
      .map((m) => {
        const s = stats(m.id)
        return { id: m.id, name: m.name, role: m.role, pct: m.commissionPercent, active: m.active, ...s, commission: s.revenue * (pct(m) / 100), member: m }
      })
    return [ownerRow, ...memberRows]
  }, [db, business, user])

  if (!business) return null

  return (
    <AppShell title="Equipe" actions={<Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setEditing('new')}>Novo membro</Button>}>
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card className="p-0">
          <div className="hidden grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] gap-4 border-b border-blush bg-offwhite px-5 py-3 text-xs font-semibold uppercase tracking-wide text-ink/60 md:grid">
            <span>Profissional</span>
            <span>Perfil</span>
            <span>Atendimentos</span>
            <span>Receita</span>
            <span>Comissão</span>
            <span />
          </div>
          <ul className="divide-y divide-blush">
            {rows.map((r) => (
              <li key={r.id ?? 'owner'} className="grid gap-2 px-5 py-4 md:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] md:items-center md:gap-4">
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{r.name}</p>
                  {!r.active && <Badge>Inativo</Badge>}
                </div>
                <span className="text-sm text-ink/80">{ROLES.find((x) => x.value === r.role)?.label}</span>
                <span className="text-sm text-ink/80">{r.served}</span>
                <span className="text-sm text-ink/80">{formatBRL(r.revenue)}</span>
                <span className="text-sm text-ink/80">{r.id ? `${r.pct}% · ${formatBRL(r.commission)}` : '—'}</span>
                <span>
                  {'member' in r && r.member && <IconButton label={`Editar ${r.name}`} onClick={() => setEditing(r.member)} icon={<Pencil className="size-4" aria-hidden />} />}
                </span>
              </li>
            ))}
          </ul>
          {db.members.filter((m) => m.businessId === business.id).length === 0 && (
            <div className="p-5">
              <EmptyState title="Equipe não cadastrada" description="Adicione profissionais para atribuir agendamentos e calcular comissões. Enquanto isso, todos os atendimentos são da proprietária." />
            </div>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 text-base">Permissões por perfil</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-ink/60">
                  <th className="py-2 pr-3 font-semibold">Área</th>
                  {ROLES.map((r) => (
                    <th key={r.value} className="py-2 pr-3 font-semibold">{r.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-blush">
                {PERMISSIONS.map((p) => (
                  <tr key={p.area}>
                    <td className="py-2 pr-3 font-medium text-ink">{p.area}</td>
                    {ROLES.map((r) => (
                      <td key={r.value} className="py-2 pr-3 text-ink/80">{p.roles[r.value]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-ink/60">As permissões acima são exibidas como referência. A restrição real de acesso só vale com o banco de dados configurado (RLS).</p>
        </Card>
      </div>

      <Modal open={editing !== null} title={editing === 'new' ? 'Novo membro da equipe' : 'Editar membro'} onClose={() => setEditing(null)}>
        {editing !== null && <MemberForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>
    </AppShell>
  )
}

function MemberForm({ initial, onDone }: { initial: Member | null; onDone: () => void }) {
  const { addMember, updateMember } = useStore()
  const [form, setForm] = useState({
    name: initial?.name ?? '',
    role: initial?.role ?? ('profissional' as MemberRole),
    commissionPercent: String(initial?.commissionPercent ?? 40),
    active: initial?.active ?? true,
  })
  const [error, setError] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const input = { name: form.name, role: form.role, commissionPercent: Number(form.commissionPercent.replace(',', '.')) || 0, active: form.active }
    const res = initial ? updateMember(initial.id, input) : addMember(input)
    if (!res.ok) return setError(res.error)
    onDone()
  }
  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <Field label="Nome" htmlFor="mb-name">
        <input id="mb-name" className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Perfil" htmlFor="mb-role">
          <select id="mb-role" className={inputClass} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as MemberRole })}>
            {ROLES.filter((r) => r.value !== 'proprietaria').map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Comissão (%)" htmlFor="mb-comm" hint="Percentual sobre a receita dos atendimentos concluídos.">
          <input id="mb-comm" inputMode="decimal" className={inputClass} value={form.commissionPercent} onChange={(e) => setForm({ ...form, commissionPercent: e.target.value })} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" className="size-4 accent-rose" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
        Ativo (aparece na agenda)
      </label>
      {error && <Feedback tone="error">{error}</Feedback>}
      <div className="flex justify-end gap-3 border-t border-blush pt-5">
        <GhostButton onClick={onDone}>Cancelar</GhostButton>
        <Button type="submit">{initial ? 'Salvar' : 'Adicionar membro'}</Button>
      </div>
    </form>
  )
}
