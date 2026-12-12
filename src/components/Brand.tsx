import type { CSSProperties } from 'react'

// Arquivo oficial da logo (sem redesenho). Dimensões de referência da arte original.
const SRC = '/brand/beautify-logo.webp'
const ART_W = 1672
const ART_H = 941
// Área do símbolo "B" dentro da arte original (pixels de referência)
const SYM = { x: 270, y: 265, w: 285, h: 325 }

/**
 * Símbolo isolado, recortado diretamente do arquivo oficial via CSS
 * (sem reconstruir o ícone). `height` define a altura em px.
 */
export function LogoMark({ height = 40, className = '' }: { height?: number; className?: string }) {
  const s = height / SYM.h
  const style: CSSProperties = {
    width: SYM.w * s,
    height,
    backgroundImage: `url(${SRC})`,
    backgroundRepeat: 'no-repeat',
    backgroundSize: `${ART_W * s}px ${ART_H * s}px`,
    backgroundPosition: `${-SYM.x * s}px ${-SYM.y * s}px`,
  }
  return <div role="img" aria-label="Símbolo BEAUTIFY" style={style} className={`shrink-0 ${className}`} />
}

/** Logo completa oficial (símbolo + nome + assinatura). */
export function BrandLockup({ className = '' }: { className?: string }) {
  return (
    <img
      src={SRC}
      alt="BEAUTIFY — Beauty • Business • Technology"
      width={ART_W}
      height={ART_H}
      className={`h-auto w-full ${className}`}
      decoding="async"
    />
  )
}
