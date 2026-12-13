import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Download, FileText, ShieldCheck, Trash2 } from 'lucide-react'
import { AppShell } from '../components/AppShell'
import { Button, Card, Feedback, Field, inputClass } from '../components/ui'
import { Modal } from '../components/Modal'
import { LEGAL } from '../lib/legal'
import { buildExport, deleteMyAccount } from '../lib/remote'
import { useStore } from '../lib/store'
import { fetchMyConsents } from './Legal'

type Consent = Awaited<ReturnType<typeof fetchMyConsents>>[number]

const DOC_LABEL: Record<Consent['document'], string> = { termos: 'Termos de Uso', privacidade: 'Política de Privacidade' }

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

export function PrivacidadeDadosPage() {
  const { db, signOut } = useStore()
  const navigate = useNavigate()
  const [consents, setConsents] = useState<Consent[] | null>(null)
  const [consentError, setConsentError] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchMyConsents()
      .then(setConsents)
      .catch(() => setConsentError(true))
  }, [])

  const download = () => {
    const data = buildExport(db, consents ?? [])
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `beautify-meus-dados-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const removeAccount = async () => {
    setError('')
    setDeleting(true)
    try {
      await deleteMyAccount()
      signOut()
      navigate('/entrar', { replace: true })
    } catch {
      setDeleting(false)
      setError('Não foi possível excluir a conta agora. Tente de novo ou escreva para ' + LEGAL.email + '.')
    }
  }

  return (
    <AppShell title="Privacidade e dados" subtitle="Seus direitos pela LGPD">
      <div className="grid max-w-2xl gap-5">
        <Card className="rounded-2xl p-6 sm:p-7">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-wine">
            <ShieldCheck className="size-5 text-rose" aria-hidden />
            Documentos aceitos
          </h2>
          {consentError && <p className="mt-3 text-sm text-ink/60">Não foi possível carregar os aceites agora.</p>}
          {!consentError && consents === null && <p className="mt-3 text-sm text-ink/60">Carregando…</p>}
          {consents && consents.length === 0 && <p className="mt-3 text-sm text-ink/60">Nenhum aceite registrado para esta conta.</p>}
          {consents && consents.length > 0 && (
            <ul className="mt-4 divide-y divide-blush rounded-lg border border-blush">
              {consents.map((c) => (
                <li key={`${c.document}-${c.version}-${c.accepted_at}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <span className="font-medium text-ink">
                    {DOC_LABEL[c.document]} <span className="font-normal text-ink/50">· versão {c.version}</span>
                  </span>
                  <span className="text-ink/60">aceito em {formatDateTime(c.accepted_at)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {[
              ['/termos', 'Termos de Uso'],
              ['/privacidade', 'Política de Privacidade'],
              ['/cookies', 'Política de Cookies'],
            ].map(([to, label]) => (
              <Link key={to} to={to} target="_blank" className="inline-flex items-center gap-1.5 text-rose hover:underline">
                <FileText className="size-4" aria-hidden />
                {label}
              </Link>
            ))}
          </div>
        </Card>

        <Card className="rounded-2xl p-6 sm:p-7">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-wine">
            <Download className="size-5 text-rose" aria-hidden />
            Baixar meus dados
          </h2>
          <p className="mt-1 text-sm text-ink/60">
            Um arquivo com tudo o que está na sua conta: negócio, serviços, clientes, agenda, financeiro, fidelidade, avaliações e os seus aceites.
          </p>
          <div className="mt-4">
            <Button onClick={download}>Baixar arquivo (.json)</Button>
          </div>
        </Card>

        <Card className="rounded-2xl border-[#f3c4cf] p-6 sm:p-7">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-wine">
            <Trash2 className="size-5 text-[#a3123a]" aria-hidden />
            Excluir minha conta
          </h2>
          <p className="mt-1 text-sm text-ink/60">
            Apaga na hora o seu login, o seu negócio e todos os registros dele, inclusive os dados das suas clientes. A sua página pública sai do ar. Ficam
            guardados só o que a lei exige: os registros de acesso por 6 meses (Marco Civil da Internet) e a prova do aceite dos documentos.
          </p>
          <p className="mt-2 text-sm font-medium text-ink">Isso não pode ser desfeito. Baixe seus dados antes, se quiser guardar uma cópia.</p>
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="rounded-lg border border-[#a3123a]/40 px-4 py-2 text-sm font-medium text-[#a3123a] transition-colors hover:bg-[#a3123a]/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#a3123a]/30"
            >
              Excluir minha conta
            </button>
          </div>
        </Card>
      </div>

      <Modal open={confirmOpen} title="Excluir conta definitivamente" onClose={() => (deleting ? undefined : setConfirmOpen(false))}>
          <div className="space-y-4">
            <p className="text-sm text-ink/80">
              Para confirmar, digite <strong>EXCLUIR</strong> abaixo. Todos os dados do negócio serão apagados e não poderão ser recuperados.
            </p>
            <Field label="Confirmação" htmlFor="confirm-delete">
              <input id="confirm-delete" className={inputClass} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            </Field>
            {error && <Feedback tone="error">{error}</Feedback>}
            <div className="flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setConfirmOpen(false)} disabled={deleting}>
                Cancelar
              </Button>
              <button
                type="button"
                disabled={typed.trim().toUpperCase() !== 'EXCLUIR' || deleting}
                onClick={removeAccount}
                className="rounded-lg bg-[#a3123a] px-4 py-2 text-sm font-medium text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
              >
                {deleting ? 'Excluindo…' : 'Excluir definitivamente'}
              </button>
            </div>
          </div>
      </Modal>
    </AppShell>
  )
}
