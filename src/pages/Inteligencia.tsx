import { useState, type FormEvent } from 'react'
import { AppShell } from '../components/AppShell'
import { Button, Card, inputClass } from '../components/ui'
import { answer, SUGGESTED_QUESTIONS, type Answer } from '../lib/intelligence'
import { useStore } from '../lib/store'

export function InteligenciaPage() {
  const { db, business } = useStore()
  const [question, setQuestion] = useState('')
  const [result, setResult] = useState<{ q: string; a: Answer } | null>(null)

  if (!business) return null

  const ask = (q: string) => {
    const text = q.trim()
    if (!text) return
    setQuestion(text)
    setResult({ q: text, a: answer(text, db, business) })
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    ask(question)
  }

  return (
    <AppShell title="Beautify Intelligence" subtitle="Assistente de negócios">
      <Card className="mb-6 space-y-1 text-sm text-ink/80">
        <p>As respostas usam somente os dados registrados no sistema. Se faltarem informações, a resposta diz isso.</p>
        <p className="text-xs text-ink/60">Esta versão usa regras locais, sem modelo de linguagem.</p>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_1.2fr]">
        <Card className="space-y-5">
          <form onSubmit={submit} className="space-y-3">
            <label htmlFor="bi-q" className="text-sm font-medium text-ink">Sua pergunta</label>
            <textarea id="bi-q" rows={3} className={inputClass} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ex.: Quais clientes estão há mais de 60 dias sem retornar?" />
            <div className="flex justify-end">
              <Button type="submit" disabled={!question.trim()}>Perguntar</Button>
            </div>
          </form>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink/60">Perguntas sugeridas</p>
            <div className="flex flex-col gap-2">
              {SUGGESTED_QUESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => ask(s)} className="rounded-lg border border-blush bg-white px-3 py-2 text-left text-sm text-ink transition-colors hover:border-rose/50 hover:bg-blush-light/50">
                  {s}
                </button>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          {!result ? (
            <p className="text-sm text-ink/60">Escolha uma pergunta sugerida ou escreva a sua para ver a análise.</p>
          ) : (
            <div className="space-y-4" aria-live="polite">
              <p className="text-xs text-ink/60">“{result.q}”</p>
              <h2 className="text-base">{result.a.title}</h2>
              {result.a.insufficient && <p className="text-xs font-medium text-wine">Dados insuficientes para uma conclusão confiável.</p>}
              <ul className="list-inside list-disc space-y-1.5 text-sm text-ink/90">
                {result.a.lines.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  )
}
