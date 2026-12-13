import { useStore } from '../lib/store'

/** Aviso discreto quando uma alteração não chegou ao banco (por exemplo, sem internet). */
export function SyncNotice() {
  const { syncStatus } = useStore()
  if (syncStatus !== 'error') return null
  return (
    <div role="alert" className="fixed bottom-24 left-1/2 lg:bottom-4 z-50 -translate-x-1/2 rounded-xl border border-rose/30 bg-white px-4 py-3 text-sm text-ink shadow-lg">
      Não conseguimos salvar a última alteração. Confira a sua internet e recarregue a página.
    </div>
  )
}
