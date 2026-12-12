import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Button, Card, Feedback, Field, GhostButton, inputClass } from '../components/ui'
import { automationsFor, render, SAMPLE_VARS, VARIABLES } from '../lib/messages'
import { WHATSAPP_STATUS, WHATSAPP_STATUS_LABEL } from '../lib/whatsapp'
import { useStore } from '../lib/store'
import type { AutomationConfig } from '../lib/types'

export function AutomacoesPage() {
  const { db, business } = useStore()
  if (!business) return null
  const list = automationsFor(db)
  const active = list.filter((a) => a.enabled).length

  return (
    <AppShell title="Automações" subtitle="Mensagens configuráveis">
      <Card className="mb-6 flex flex-col gap-3 border-rose/30 bg-blush-light sm:flex-row sm:items-start">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-rose" aria-hidden />
        <div className="space-y-1 text-sm text-wine">
          <p>
            <strong className="font-semibold">WhatsApp: {WHATSAPP_STATUS_LABEL[WHATSAPP_STATUS]}.</strong> Nenhuma mensagem é enviada automaticamente.
          </p>
          <p className="text-ink/80">
            As automações ficam salvas e prontas para a integração oficial com a WhatsApp Business Platform. Enquanto ela não estiver configurada, use os links de envio manual nas telas de Retorno inteligente. Só clientes que autorizaram o contato são incluídos.
          </p>
        </div>
      </Card>

      <p className="mb-4 text-sm text-ink/70">{active} de {list.length} automações ativas.</p>
      <div className="grid gap-5 xl:grid-cols-2">
        {list.map((a) => (
          <AutomationCard key={a.key + a.template + a.enabled + a.timing} config={a} label={a.label} help={a.help} />
        ))}
      </div>
    </AppShell>
  )
}

function AutomationCard({ config, label, help }: { config: AutomationConfig & { label?: string; help?: string }; label: string; help: string }) {
  const { updateAutomation } = useStore()
  const [draft, setDraft] = useState<AutomationConfig>({ key: config.key, enabled: config.enabled, timing: config.timing, template: config.template })
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const dirty = draft.template !== config.template || draft.timing !== config.timing
  const preview = render(draft.template, SAMPLE_VARS)

  const insert = (v: string) => setDraft((d) => ({ ...d, template: `${d.template}{${v}}` }))

  const save = (next: AutomationConfig) => {
    setError('')
    const res = updateAutomation(next)
    if (!res.ok) return setError(res.error)
    setOk('Salvo.')
    setTimeout(() => setOk(''), 2000)
  }

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base">{label}</h2>
          <p className="text-xs text-ink/60">{help}</p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <span className={draft.enabled ? 'text-wine' : 'text-ink/50'}>{draft.enabled ? 'Ativa' : 'Inativa'}</span>
          <input
            type="checkbox"
            role="switch"
            aria-label={`Ativar ${label}`}
            className="size-4 accent-rose"
            checked={draft.enabled}
            onChange={(e) => {
              const next = { ...draft, enabled: e.target.checked }
              setDraft(next)
              save(next)
            }}
          />
        </label>
      </div>

      <Field label="Momento do envio" htmlFor={`t-${config.key}`}>
        <input id={`t-${config.key}`} className={inputClass} value={draft.timing} onChange={(e) => setDraft({ ...draft, timing: e.target.value })} />
      </Field>

      <Field label="Texto da mensagem" htmlFor={`m-${config.key}`} hint="Use as variáveis entre chaves.">
        <textarea id={`m-${config.key}`} rows={3} className={inputClass} value={draft.template} onChange={(e) => setDraft({ ...draft, template: e.target.value })} />
      </Field>

      <div className="flex flex-wrap gap-1.5">
        {VARIABLES.map((v) => (
          <button key={v} type="button" onClick={() => insert(v)} className="rounded-md border border-blush bg-white px-2 py-0.5 text-xs text-wine transition-colors hover:border-rose">
            {`{${v}}`}
          </button>
        ))}
      </div>

      <div className="rounded-lg bg-offwhite p-3">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink/60">Prévia (dados fictícios)</p>
        <p className="text-sm text-ink">{preview}</p>
      </div>

      {error && <Feedback tone="error">{error}</Feedback>}
      {ok && <Feedback tone="success">{ok}</Feedback>}
      <div className="flex justify-end gap-2">
        <GhostButton disabled={!dirty} onClick={() => setDraft({ key: config.key, enabled: config.enabled, timing: config.timing, template: config.template })}>
          Descartar
        </GhostButton>
        <Button disabled={!dirty} onClick={() => save(draft)}>Salvar texto</Button>
      </div>
    </Card>
  )
}
