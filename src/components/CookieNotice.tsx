import { useState } from 'react'
import { Link } from 'react-router-dom'
import { COOKIE_NOTICE_KEY, LEGAL } from '../lib/legal'

function alreadySeen() {
  try {
    return localStorage.getItem(COOKIE_NOTICE_KEY) === LEGAL.cookiesVersion
  } catch {
    return false
  }
}

/**
 * Aviso de cookies. O BEAUTIFY usa só itens essenciais, que não dependem de consentimento
 * (Guia de Cookies da ANPD), então o aviso informa e oferece a política completa.
 */
export function CookieNotice() {
  const [visible, setVisible] = useState(() => !alreadySeen())
  if (!visible) return null

  const close = () => {
    try {
      localStorage.setItem(COOKIE_NOTICE_KEY, LEGAL.cookiesVersion)
    } catch {
      /* sem armazenamento: o aviso só some nesta visita */
    }
    setVisible(false)
  }

  return (
    <div
      role="region"
      aria-label="Aviso de cookies"
      className="fixed inset-x-3 bottom-3 z-[90] rounded-2xl border border-blush bg-white p-4 shadow-xl sm:inset-x-auto sm:bottom-5 sm:left-5 sm:w-[22rem]"
    >
      <p className="text-sm leading-relaxed text-ink/80">
        Usamos apenas o armazenamento essencial para manter você conectada e lembrar este aviso. Nada de publicidade ou rastreamento.{' '}
        <Link to="/cookies" className="font-medium text-rose underline">
          Saiba mais
        </Link>
      </p>
      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={close}
          className="rounded-lg bg-rose px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rose/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/40"
        >
          Entendi
        </button>
      </div>
    </div>
  )
}
