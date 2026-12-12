import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { IconButton } from './ui'

export function Modal({ open, title, description, onClose, children, width = 'max-w-lg' }: { open: boolean; title: string; description?: string; onClose: () => void; children: ReactNode; width?: string }) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  // Executa somente ao abrir/fechar (não a cada re-render, para não roubar o foco)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    panelRef.current?.querySelector<HTMLElement>('input, select, textarea')?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <button type="button" aria-label="Fechar" className="absolute inset-0 bg-wine-deep/60" onClick={onClose} tabIndex={-1} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative flex max-h-[92dvh] w-full ${width} flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-blush px-6 py-4">
          <div>
            <h2 id={titleId} className="text-lg">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-ink/70">{description}</p>}
          </div>
          <IconButton label="Fechar" onClick={onClose} icon={<X className="size-5" aria-hidden />} />
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  )
}
