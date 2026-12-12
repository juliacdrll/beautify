import { useMemo, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Badge, Button, Card, Feedback, GhostButton, inputClass } from '../components/ui'
import { IMPORT_INFO, downloadTemplate, readSheet, validateClients, validateExpenses, validateServices, type ImportType, type RowResult } from '../lib/importer'
import { useStore } from '../lib/store'

type Summary = { imported: number; failed: { line: number; reason: string }[] }

export function ImportarPage() {
  const { db, business, addClient, addService, addExpense } = useStore()
  const [type, setType] = useState<ImportType>('clientes')
  const [fileName, setFileName] = useState('')
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null)
  const [readError, setReadError] = useState('')
  const [summary, setSummary] = useState<Summary | null>(null)
  const [busy, setBusy] = useState(false)

  const results = useMemo((): RowResult<unknown>[] => {
    if (!rows || !business) return []
    if (type === 'clientes') return validateClients(rows, db, business.id)
    if (type === 'servicos') return validateServices(rows, db, business.id)
    return validateExpenses(rows)
  }, [rows, type, db, business])

  if (!business) return null
  const valid = results.filter((r) => r.ok)
  const invalid = results.filter((r): r is Extract<RowResult<unknown>, { ok: false }> => !r.ok)
  const info = IMPORT_INFO[type]

  async function onFile(file: File | undefined) {
    setSummary(null)
    setReadError('')
    setRows(null)
    if (!file) return
    setFileName(file.name)
    if (file.size > 5_000_000) return setReadError('O arquivo passa de 5 MB. Divida a planilha em partes.')
    try {
      const data = await readSheet(file)
      if (data.length === 0) return setReadError('A planilha está vazia ou não tem linhas de dados.')
      if (data.length > 2000) return setReadError('Importe até 2000 linhas por vez.')
      setRows(data)
    } catch {
      setReadError('Não foi possível ler o arquivo. Use .xlsx, .xls ou .csv.')
    }
  }

  // Grava somente as linhas válidas. Cada uma passa pelas mesmas regras das telas de cadastro.
  function confirm() {
    setBusy(true)
    const failed: Summary['failed'] = []
    let imported = 0
    valid.forEach((r) => {
      if (!r.ok) return
      let res: { ok: boolean; error?: string }
      if (type === 'clientes') res = addClient(r.data as Parameters<typeof addClient>[0])
      else if (type === 'servicos') {
        addService(r.data as Parameters<typeof addService>[0])
        res = { ok: true }
      } else {
        addExpense(r.data as Parameters<typeof addExpense>[0])
        res = { ok: true }
      }
      if (res.ok) imported++
      else failed.push({ line: r.line, reason: res.error ?? 'erro desconhecido' })
    })
    setSummary({ imported, failed: [...invalid.map((r) => ({ line: r.line, reason: r.errors.join('; ') })), ...failed] })
    setRows(null)
    setFileName('')
    setBusy(false)
  }

  return (
    <AppShell title="Importar planilha">
      <div className="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <Card className="space-y-5">
          <div>
            <label htmlFor="imp-type" className="mb-1.5 block text-sm font-medium text-ink">O que você quer importar?</label>
            <select id="imp-type" className={inputClass} value={type} onChange={(e) => { setType(e.target.value as ImportType); setRows(null); setSummary(null) }}>
              <option value="clientes">Clientes</option>
              <option value="servicos">Serviços</option>
              <option value="despesas">Despesas</option>
            </select>
          </div>

          <div className="space-y-2 text-sm text-ink/80">
            <p className="font-medium text-ink">Colunas da planilha</p>
            <p className="text-xs text-ink/60">{info.columns.join(' · ')}</p>
            <p className="text-xs text-ink/60">
              Campos obrigatórios: {type === 'clientes' ? 'nome e telefone (com DDD)' : type === 'servicos' ? 'nome, categoria (uma especialidade), valor e duracao_min' : 'descricao, categoria, valor e data'}.
              Datas no formato dd/mm/aaaa. Valores com vírgula ou ponto.
            </p>
          </div>

          <Button variant="secondary" icon={<Download className="size-4" aria-hidden />} onClick={() => downloadTemplate(type)}>
            Baixar modelo
          </Button>

          <div className="border-t border-blush pt-5">
            <label htmlFor="imp-file" className="mb-1.5 block text-sm font-medium text-ink">Arquivo</label>
            <input id="imp-file" type="file" accept=".xlsx,.xls,.csv" className="block w-full text-sm text-ink file:mr-3 file:rounded-lg file:border file:border-blush file:bg-white file:px-3 file:py-2 file:text-sm file:text-wine" onChange={(e) => onFile(e.target.files?.[0])} />
            <p className="mt-1.5 text-xs text-ink/60">Nada é gravado antes da sua confirmação.</p>
          </div>

          {readError && <Feedback tone="error">{readError}</Feedback>}
          {summary && (
            <Feedback tone={summary.imported > 0 ? 'success' : 'error'}>
              {summary.imported} registro(s) importado(s).{summary.failed.length > 0 ? ` ${summary.failed.length} linha(s) não importada(s).` : ''}
            </Feedback>
          )}
        </Card>

        <Card className="space-y-4">
          {!rows ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-ink/60">
              <Upload className="size-6" aria-hidden />
              <p>Escolha uma planilha para ver a prévia antes de importar.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <p className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{fileName}</p>
                <Badge tone="success">{valid.length} válida(s)</Badge>
                {invalid.length > 0 && <Badge tone="wine">{invalid.length} com erro</Badge>}
              </div>

              <div className="max-h-96 overflow-auto rounded-lg border border-blush">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-offwhite text-ink/60">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Linha</th>
                      <th className="px-3 py-2 font-semibold">Situação</th>
                      <th className="px-3 py-2 font-semibold">Detalhe</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-blush">
                    {results.slice(0, 200).map((r) => (
                      <tr key={r.line}>
                        <td className="px-3 py-2 text-ink/70">{r.line}</td>
                        <td className="px-3 py-2">{r.ok ? <span className="text-[#1d6b3a]">pronta</span> : <span className="text-[#a3123a]">erro</span>}</td>
                        <td className="px-3 py-2 text-ink/80">{r.ok ? previewText(type, r.data) : r.errors.join('; ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {results.length > 200 && <p className="text-xs text-ink/60">Mostrando as primeiras 200 linhas de {results.length}.</p>}

              <div className="flex justify-end gap-3">
                <GhostButton onClick={() => { setRows(null); setFileName('') }}>Cancelar</GhostButton>
                <Button disabled={valid.length === 0 || busy} loading={busy} onClick={confirm}>
                  Importar {valid.length} registro(s)
                </Button>
              </div>
            </>
          )}
        </Card>
      </div>
    </AppShell>
  )
}

function previewText(type: ImportType, data: unknown) {
  const d = data as Record<string, unknown>
  if (type === 'clientes') return `${d.name} · ${d.phone}`
  if (type === 'servicos') return `${d.name} · R$ ${Number(d.price).toFixed(2).replace('.', ',')} · ${d.duration} min`
  return `${d.description} · ${d.category} · ${d.date}`
}
