// Preparação de imagens no navegador antes de salvar.
// A foto do celular pode ter vários MB: aqui ela é aberta, reduzida e comprimida
// até caber no limite, sem a profissional precisar editar nada antes.

/** Maior arquivo aceito na escolha (antes da compressão). */
export const MAX_INPUT_BYTES = 25 * 1024 * 1024

type Options = {
  maxSide: number // maior lado final, em pixels
  maxChars: number // tamanho máximo do data URL gerado
  keepTransparency?: boolean // logos em PNG mantêm o fundo transparente
}

export const PHOTO_OPTIONS: Options = { maxSide: 1600, maxChars: 900_000 }
export const LOGO_OPTIONS: Options = { maxSide: 800, maxChars: 500_000, keepTransparency: true }

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('load'))
    }
    img.src = url
  })
}

function draw(img: HTMLImageElement, side: number, opaque: boolean) {
  const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  if (opaque) {
    // JPEG não tem transparência: fundo branco em vez de preto
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** Reduz e comprime a imagem até caber em `maxChars`. Devolve um data URL ou um erro em português. */
export async function prepareImage(file: File, opts: Options): Promise<{ ok: true; data: string } | { ok: false; error: string }> {
  if (!file.type.startsWith('image/')) return { ok: false, error: 'Escolha um arquivo de imagem (JPG, PNG ou WebP).' }
  if (file.size > MAX_INPUT_BYTES) return { ok: false, error: 'A imagem passa de 25 MB. Escolha outra foto.' }

  let img: HTMLImageElement
  try {
    img = await loadImage(file)
  } catch {
    return { ok: false, error: 'Não foi possível abrir essa imagem. Tente JPG ou PNG.' }
  }

  const transparent = opts.keepTransparency && /png|webp|gif|svg/.test(file.type)
  let side = opts.maxSide
  // Tenta lados cada vez menores; em cada um, qualidade decrescente
  for (let round = 0; round < 5; round++) {
    if (transparent) {
      const canvas = draw(img, side, false)
      const webp = canvas.toDataURL('image/webp', 0.9)
      const data = webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png')
      if (data.length <= opts.maxChars) return { ok: true, data }
    } else {
      const canvas = draw(img, side, true)
      for (const q of [0.86, 0.78, 0.7, 0.6]) {
        const data = canvas.toDataURL('image/jpeg', q)
        if (data.length <= opts.maxChars) return { ok: true, data }
      }
    }
    side = Math.round(side * 0.75)
  }
  return { ok: false, error: 'Não consegui reduzir essa imagem. Tente outra foto.' }
}
