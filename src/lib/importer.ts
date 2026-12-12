import * as XLSX from 'xlsx'
import { SPECIALTIES } from './specialties'
import { EXPENSE_CATEGORIES } from './finance'
import { digitsOnly } from './db'
import type { Client, DB, Expense, Payment, Service, Weekday } from './types'

// Importação de planilhas (.xlsx, .xls, .csv). Cada linha é validada antes
// de qualquer gravação; o usuário revisa a prévia e confirma.

export type ImportType = 'clientes' | 'servicos' | 'despesas'

export const IMPORT_INFO: Record<ImportType, { label: string; columns: string[]; example: Record<string, string | number> }> = {
  clientes: {
    label: 'Clientes',
    columns: ['nome', 'telefone', 'email', 'nascimento', 'observacoes', 'autoriza_contato'],
    example: { nome: 'Exemplo Cliente', telefone: '11988887777', email: 'exemplo@email.com', nascimento: '15/03/1990', observacoes: '', autoriza_contato: 'sim' },
  },
  servicos: {
    label: 'Serviços',
    columns: ['nome', 'categoria', 'descricao', 'valor', 'duracao_min', 'preparo_min', 'retorno_dias', 'disponibilidade'],
    example: { nome: 'Exemplo de serviço', categoria: 'Manicure', descricao: 'Descrição curta', valor: '80,00', duracao_min: 60, preparo_min: 0, retorno_dias: 21, disponibilidade: 'todos' },
  },
  despesas: {
    label: 'Despesas',
    columns: ['descricao', 'categoria', 'valor', 'data', 'forma_pagamento', 'observacao'],
    example: { descricao: 'Aluguel', categoria: 'Aluguel', valor: '1500,00', data: '05/12/2026', forma_pagamento: 'pix', observacao: '' },
  },
}

export type RowResult<T> = { line: number; ok: true; data: T } | { line: number; ok: false; errors: string[] }

// "Duração (min)" vira "duracao_min"; acentos e pontuação são ignorados
const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')

/** Lê a primeira aba (ou o CSV) e devolve as linhas com cabeçalhos normalizados. */
/** CSV como texto: mantém "1.200,50" intacto. Aceita vírgula ou ponto e vírgula e campos entre aspas. */
function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/)[0] ?? ''
  const sep = first.split(';').length > first.split(',').length ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); cell = ''
      if (row.some((v) => v.trim() !== '')) rows.push(row)
      row = []
    } else cell += c
  }
  row.push(cell)
  if (row.some((v) => v.trim() !== '')) rows.push(row)
  return rows
}

export async function readSheet(file: File): Promise<Record<string, unknown>[]> {
  let matrix: unknown[][]
  if (file.name.toLowerCase().endsWith('.csv')) {
    matrix = parseCsv((await file.text()).replace(/^﻿/, ''))
  } else {
    const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true })
    const first = wb.SheetNames[0]
    if (!first) return []
    // mantém datas como Date e números como número; o resto como texto
    matrix = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[first], { header: 1, defval: '', raw: true })
  }
  if (matrix.length < 2) return []
  const headers = matrix[0].map((h) => norm(String(h ?? '')))
  return matrix.slice(1).map((cells) => Object.fromEntries(headers.map((h, i) => [h, cells[i] ?? ''])))
}

/** Modelo para download, com uma linha de exemplo. */
export function downloadTemplate(type: ImportType) {
  const info = IMPORT_INFO[type]
  const ws = XLSX.utils.json_to_sheet([info.example], { header: info.columns })
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, info.label)
  XLSX.writeFile(wb, `modelo-${type}.xlsx`)
}

const text = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim())

function toNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  const s = text(v).replace(/[R$\s]/g, '')
  if (!s) return null
  // aceita 1.234,56 e 1234.56
  const normalized = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s
  const n = Number(normalized)
  return Number.isFinite(n) ? n : null
}

/** Aceita data do Excel, Date, dd/mm/aaaa ou aaaa-mm-dd. Devolve AAAA-MM-DD. */
function toISODate(v: unknown): string | null {
  if (v instanceof Date && !isNaN(v.getTime())) {
    return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`
  }
  if (typeof v === 'number') {
    const d = XLSX.SSF.parse_date_code(v)
    if (d) return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`
    return null
  }
  const s = text(v)
  const br = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (br) return `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}`
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (iso) return s
  return null
}

const yes = (v: unknown) => ['sim', 's', 'yes', 'true', '1', 'x'].includes(text(v).toLowerCase())

function specialtyFromText(v: string): string | null {
  const n = norm(v)
  const hit = SPECIALTIES.find((s) => norm(s.label) === n || s.id === n)
  return hit?.id ?? null
}

export function validateClients(rows: Record<string, unknown>[], db: DB, businessId: string): RowResult<Omit<Client, 'id' | 'businessId' | 'createdAt'>>[] {
  const seen = new Set(db.clients.filter((c) => c.businessId === businessId).map((c) => digitsOnly(c.phone)))
  return rows.map((r, i) => {
    const errors: string[] = []
    const name = text(r.nome)
    const phone = digitsOnly(text(r.telefone))
    if (!name) errors.push('nome é obrigatório')
    if (phone.length < 10) errors.push('telefone inválido (informe DDD)')
    else if (seen.has(phone)) errors.push('telefone já cadastrado')
    let birthDate: string | undefined
    if (r.nascimento !== '' && r.nascimento !== undefined) {
      const iso = toISODate(r.nascimento)
      if (!iso) errors.push('nascimento em formato inválido (use dd/mm/aaaa)')
      else birthDate = iso
    }
    if (errors.length) return { line: i + 2, ok: false, errors }
    seen.add(phone)
    return {
      line: i + 2,
      ok: true,
      data: {
        name,
        phone,
        email: text(r.email) || undefined,
        birthDate,
        notes: text(r.observacoes),
        preferredDays: [] as Weekday[],
        preferredPeriod: '',
        contactConsent: yes(r.autoriza_contato),
      },
    }
  })
}

export function validateServices(rows: Record<string, unknown>[], db: DB, businessId: string): RowResult<Omit<Service, 'id'>>[] {
  const existing = new Set((db.businesses.find((b) => b.id === businessId)?.services ?? []).map((s) => norm(s.name)))
  const availability: Record<string, Service['availability']> = { todos: 'todos', 'dias_uteis': 'dias-uteis', 'fins_de_semana': 'fins-de-semana' }
  return rows.map((r, i) => {
    const errors: string[] = []
    const name = text(r.nome)
    const category = specialtyFromText(text(r.categoria))
    const price = toNumber(r.valor)
    const duration = toNumber(r.duracao_min)
    if (!name) errors.push('nome é obrigatório')
    else if (existing.has(norm(name))) errors.push('serviço com este nome já existe')
    if (!category) errors.push('categoria desconhecida (use uma especialidade, ex.: Manicure)')
    if (price === null || price < 0) errors.push('valor inválido')
    if (duration === null || duration <= 0) errors.push('duracao_min deve ser maior que zero')
    const av = availability[norm(text(r.disponibilidade) || 'todos')] ?? 'todos'
    if (errors.length) return { line: i + 2, ok: false, errors }
    existing.add(norm(name))
    return {
      line: i + 2,
      ok: true,
      data: {
        name,
        category: category!,
        description: text(r.descricao),
        price: price!,
        duration: duration!,
        prepTime: toNumber(r.preparo_min) ?? 0,
        interval: toNumber(r.retorno_dias) ?? 0,
        availability: av,
        requiresDeposit: false,
      },
    }
  })
}

export function validateExpenses(rows: Record<string, unknown>[]): RowResult<Omit<Expense, 'id' | 'businessId' | 'createdAt'>>[] {
  const methods: Record<string, Payment['method']> = { pix: 'pix', cartao: 'cartao', 'cartão': 'cartao', dinheiro: 'dinheiro', transferencia: 'transferencia', 'transferência': 'transferencia' }
  return rows.map((r, i) => {
    const errors: string[] = []
    const description = text(r.descricao)
    const category = EXPENSE_CATEGORIES.find((c) => norm(c) === norm(text(r.categoria))) ?? null
    const amount = toNumber(r.valor)
    const date = toISODate(r.data)
    if (!description) errors.push('descricao é obrigatória')
    if (!category) errors.push('categoria desconhecida (ex.: Aluguel, Produtos, Marketing)')
    if (amount === null || amount <= 0) errors.push('valor deve ser maior que zero')
    if (!date) errors.push('data inválida (use dd/mm/aaaa)')
    if (errors.length) return { line: i + 2, ok: false, errors }
    return {
      line: i + 2,
      ok: true,
      data: {
        description,
        category: category!,
        amount: amount!,
        date: date!,
        method: methods[norm(text(r.forma_pagamento) || 'pix')] ?? 'pix',
        note: text(r.observacao),
      },
    }
  })
}
