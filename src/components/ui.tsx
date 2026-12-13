import { CheckCircle2, Loader2, AlertCircle, Plus } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

// ---------- Botões ----------
type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
type Size = 'sm' | 'md' | 'lg'

const base =
  'inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap select-none ' +
  'transition-colors duration-200 active:scale-[0.98] transition-transform ' +
  'disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose'

const variants: Record<Variant, string> = {
  primary: 'bg-rose text-white hover:bg-[#bd2a74] active:bg-[#a52366]',
  secondary: 'bg-white text-wine border border-blush hover:bg-blush-light hover:border-rose/40 active:bg-blush',
  danger: 'bg-[#a3123a] text-white hover:bg-[#8c0f31] active:bg-[#760c29]',
  ghost: 'bg-transparent text-wine hover:bg-blush-light active:bg-blush',
}

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
}

export function Button({ variant = 'primary', size = 'md', loading = false, icon, children, className = '', disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
}

export const PrimaryButton = (p: ButtonProps) => <Button {...p} variant="primary" />
export const SecondaryButton = (p: ButtonProps) => <Button {...p} variant="secondary" />
export const DangerButton = (p: ButtonProps) => <Button {...p} variant="danger" />
export const GhostButton = (p: ButtonProps) => <Button {...p} variant="ghost" />
export const LoadingButton = Button

// Botão só com ícone — exige rótulo acessível
export function IconButton({
  label,
  icon,
  variant = 'ghost',
  className = '',
  ...rest
}: Omit<ButtonProps, 'children'> & { label: string; icon: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={`${base} ${variants[variant]} size-10 rounded-lg p-0 ${className}`}
    >
      {icon}
    </button>
  )
}

export function ButtonGroup({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div role="group" className={`inline-flex flex-wrap items-center gap-2 ${className}`}>
      {children}
    </div>
  )
}

// Ação flutuante — usada em telas mobile para criar itens
export function FloatingActionButton({ label, onClick, className = '' }: { label: string; onClick?: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`fixed bottom-6 right-6 z-30 grid size-14 place-items-center rounded-full bg-rose text-white shadow-lg transition-colors hover:bg-[#bd2a74] active:scale-95 ${className}`}
    >
      <Plus className="size-6" aria-hidden />
    </button>
  )
}

// ---------- Superfícies e formulários ----------
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  // Se a tela pedir outro espaçamento interno (p-0, p-3...), ele substitui o padrão em vez de competir com ele
  const customPadding = /(^|\s)p-\S+/.test(className)
  return <section className={`rounded-xl border border-blush bg-white shadow-sm ${customPadding ? '' : 'p-5'} ${className}`}>{children}</section>
}

export const inputClass =
  'w-full rounded-lg border border-blush bg-white px-3 py-2.5 text-sm text-ink placeholder:text-ink/40 ' +
  'transition-colors focus:border-rose focus:outline-none focus:ring-2 focus:ring-rose/20 disabled:bg-offwhite'

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-ink/60">{hint}</p>}
      {error && <p role="alert" className="text-xs text-[#a3123a]">{error}</p>}
    </div>
  )
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'rose' | 'wine' | 'success' }) {
  const tones = {
    neutral: 'bg-offwhite text-ink border-blush',
    rose: 'bg-blush-light text-wine border-blush',
    wine: 'bg-wine text-blush-light border-wine',
    success: 'bg-[#e9f6ee] text-[#1d6b3a] border-[#bfe3cc]',
  }
  return (
    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  )
}

export function Feedback({ tone, children }: { tone: 'success' | 'error'; children: ReactNode }) {
  const isOk = tone === 'success'
  return (
    <div
      role={isOk ? 'status' : 'alert'}
      className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${
        isOk ? 'border-[#bfe3cc] bg-[#e9f6ee] text-[#1d6b3a]' : 'border-[#f0b4c8] bg-blush-light text-[#a3123a]'
      }`}
    >
      {isOk ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> : <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />}
      <span>{children}</span>
    </div>
  )
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-blush bg-offwhite px-6 py-8 text-center">
      <p className="font-display text-sm font-semibold text-wine">{title}</p>
      <p className="max-w-sm text-sm text-ink/70">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
