import type { CSSProperties } from 'react'
import type { CatalogTheme } from './types'

// Aparência padrão do catálogo (paleta oficial BEAUTIFY) e as opções que a profissional pode escolher.
export const DEFAULT_CATALOG_THEME: CatalogTheme = {
  primary: '#D63384',
  background: '#FAF7F8',
  surface: '#FFFFFF',
  text: '#351321',
  radius: 'suave',
  font: 'Inter',
  cardStyle: 'contorno',
  imageRatio: '4:3',
  columns: 3,
  showDescription: true,
  showReviews: true,
  showCategoryTitles: true,
}

export const RADIUS_PX: Record<CatalogTheme['radius'], number> = { reto: 0, suave: 12, arredondado: 24 }

export const RATIO_CSS: Record<CatalogTheme['imageRatio'], string> = { '4:3': '4 / 3', '1:1': '1 / 1', '16:9': '16 / 9' }

export const FONT_CSS: Record<CatalogTheme['font'], string> = {
  Montserrat: 'Montserrat, ui-sans-serif, system-ui, sans-serif',
  Inter: 'Inter, ui-sans-serif, system-ui, sans-serif',
  Georgia: 'Georgia, "Times New Roman", serif',
}

export const CARD_LABEL: Record<CatalogTheme['cardStyle'], string> = { contorno: 'Com contorno', sombra: 'Com sombra', plano: 'Plano (sem borda)' }

/** Mescla a aparência salva com os padrões, para negócios anteriores à personalização. */
export const themeOf = (t?: Partial<CatalogTheme>): CatalogTheme => ({ ...DEFAULT_CATALOG_THEME, ...(t ?? {}) })

/** Cor em hexadecimal válida (#RRGGBB). */
export const isHex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v)

/** Estilo de um card conforme a escolha. */
export function cardStyle(t: CatalogTheme): CSSProperties {
  return {
    background: t.surface,
    borderRadius: RADIUS_PX[t.radius],
    border: t.cardStyle === 'contorno' ? `1px solid ${t.primary}33` : '1px solid transparent',
    boxShadow: t.cardStyle === 'sombra' ? '0 8px 24px rgba(0,0,0,0.08)' : 'none',
  }
}

/** Variáveis de página (fundo, texto e fonte). */
export function pageStyle(t: CatalogTheme): CSSProperties {
  return { background: t.background, color: t.text, fontFamily: FONT_CSS[t.font] }
}
