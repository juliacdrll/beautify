import { useEffect, useState } from 'react'

const MIN_VISIBLE_MS = 1600 // tempo mínimo para a marca aparecer com calma
const FADE_MS = 500

/**
 * Tela de abertura com a logo oficial. Fica visível enquanto o app confere a sessão
 * e carrega os dados (e por pelo menos MIN_VISIBLE_MS), depois some suavemente.
 */
export function Splash({ ready }: { ready: boolean }) {
  const [minDone, setMinDone] = useState(false)
  const [hidden, setHidden] = useState(false)
  const leaving = ready && minDone

  useEffect(() => {
    const t = setTimeout(() => setMinDone(true), MIN_VISIBLE_MS)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (!leaving) return
    const t = setTimeout(() => setHidden(true), FADE_MS)
    return () => clearTimeout(t)
  }, [leaving])

  if (hidden) return null

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Abrindo o BEAUTIFY"
      className="splash fixed inset-0 z-[100] flex items-center justify-center overflow-hidden"
      data-leaving={leaving || undefined}
      style={{ transitionDuration: `${FADE_MS}ms` }}
    >
      <img
        src="/brand/beautify-logo.webp"
        alt="BEAUTIFY — Beauty • Business • Technology"
        width={1672}
        height={941}
        className="splash-logo w-[min(115vw,920px)] max-w-none select-none"
        draggable={false}
      />
      <div className="splash-bar absolute bottom-[14vh] h-px w-40 overflow-hidden rounded-full bg-blush/15" aria-hidden>
        <span className="block h-full w-1/3 rounded-full bg-gradient-to-r from-transparent via-blush/80 to-transparent" />
      </div>
    </div>
  )
}
