import { isAddress, getAddress, type Address, type Hex } from 'viem'
import { parseUnitsExact, formatUnitsExact } from '@/onchain-money'
import { DISPERSER_ADDRESS, MAX_ROWS_PER_TOKEN, TOKENS, TOKEN_LIST, type TokenSymbol } from './salaro'

export interface PayrollRow {
  id: string
  name: string
  address: string
  amount: string
  token: TokenSymbol
}

export interface RowIssue {
  field: 'address' | 'amount' | 'token'
  message: string
  level: 'error' | 'warning'
}

export interface ValidRow {
  row: PayrollRow
  address: Address
  raw: bigint
}

let counter = 0
export const newRowId = () => `r${Date.now().toString(36)}${(counter++).toString(36)}`

export function emptyRow(token: TokenSymbol = 'USDC'): PayrollRow {
  return { id: newRowId(), name: '', address: '', amount: '', token }
}

export function isRowBlank(row: PayrollRow): boolean {
  return !row.name.trim() && !row.address.trim() && !row.amount.trim()
}

export function parseRowAmount(row: PayrollRow): bigint | null {
  const value = row.amount.trim()
  if (!value) return null
  try {
    return parseUnitsExact(value, TOKENS[row.token].decimals)
  } catch {
    return null
  }
}

/** Validate every non-blank row. Duplicate addresses within the same token are warnings, not errors. */
export function validateRows(rows: PayrollRow[]): Map<string, RowIssue[]> {
  const issues = new Map<string, RowIssue[]>()
  const seen = new Map<string, number>()
  const perToken: Record<TokenSymbol, number> = { USDC: 0, EURC: 0 }

  const push = (id: string, issue: RowIssue) => {
    const list = issues.get(id) ?? []
    list.push(issue)
    issues.set(id, list)
  }

  for (const row of rows) {
    if (isRowBlank(row)) continue
    perToken[row.token] += 1

    const addr = row.address.trim()
    if (!addr) push(row.id, { field: 'address', message: 'Thiếu địa chỉ ví', level: 'error' })
    else if (!isAddress(addr, { strict: false })) push(row.id, { field: 'address', message: 'Địa chỉ ví không hợp lệ', level: 'error' })
    else if (addr.toLowerCase() === DISPERSER_ADDRESS.toLowerCase())
      push(row.id, { field: 'address', message: 'Không thể trả cho hợp đồng Salaro', level: 'error' })
    else if (addr.toLowerCase() === '0x0000000000000000000000000000000000000000')
      push(row.id, { field: 'address', message: 'Địa chỉ không được là 0x000...', level: 'error' })
    else {
      const key = `${row.token}:${addr.toLowerCase()}`
      seen.set(key, (seen.get(key) ?? 0) + 1)
    }

    const amount = row.amount.trim()
    if (!amount) push(row.id, { field: 'amount', message: 'Thiếu số tiền', level: 'error' })
    else {
      const raw = parseRowAmount(row)
      if (raw === null) push(row.id, { field: 'amount', message: `Số tiền không hợp lệ (tối đa ${TOKENS[row.token].decimals} số thập phân)`, level: 'error' })
      else if (raw <= 0n) push(row.id, { field: 'amount', message: 'Số tiền phải lớn hơn 0', level: 'error' })
    }
  }

  for (const row of rows) {
    if (isRowBlank(row)) continue
    const addr = row.address.trim()
    if (addr && isAddress(addr, { strict: false })) {
      const key = `${row.token}:${addr.toLowerCase()}`
      if ((seen.get(key) ?? 0) > 1) push(row.id, { field: 'address', message: 'Địa chỉ này xuất hiện nhiều lần', level: 'warning' })
    }
  }

  for (const symbol of Object.keys(perToken) as TokenSymbol[]) {
    if (perToken[symbol] > MAX_ROWS_PER_TOKEN) {
      for (const row of rows) {
        if (row.token === symbol && !isRowBlank(row))
          push(row.id, { field: 'token', message: `Tối đa ${MAX_ROWS_PER_TOKEN} người mỗi loại tiền`, level: 'error' })
      }
    }
  }
  return issues
}

export function hasErrors(issues: Map<string, RowIssue[]>): boolean {
  for (const list of issues.values()) if (list.some((i) => i.level === 'error')) return true
  return false
}

/** Rows that are fully valid, grouped by token, in original order. */
export function groupByToken(rows: PayrollRow[]): Record<TokenSymbol, ValidRow[]> {
  const out: Record<TokenSymbol, ValidRow[]> = { USDC: [], EURC: [] }
  for (const row of rows) {
    if (isRowBlank(row)) continue
    const raw = parseRowAmount(row)
    if (raw === null || raw <= 0n || !isAddress(row.address.trim(), { strict: false })) continue
    out[row.token].push({ row, address: getAddress(row.address.trim()), raw })
  }
  return out
}

export function sumRaw(list: ValidRow[]): bigint {
  return list.reduce((acc, v) => acc + v.raw, 0n)
}

export function formatToken(symbol: TokenSymbol, raw: bigint, fractionDigits = 2): string {
  const exact = formatUnitsExact(raw, TOKENS[symbol].decimals)
  const [whole, frac = ''] = exact.split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const trimmed = frac.replace(/0+$/, '')
  const shown = trimmed.length >= fractionDigits ? trimmed : trimmed.padEnd(fractionDigits, '0')
  return `${grouped}.${shown}`
}

/* ---------- CSV ---------- */

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = []
  let current = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"'
        i++
      } else quoted = !quoted
    } else if (ch === delimiter && !quoted) {
      cells.push(current.trim())
      current = ''
    } else current += ch
  }
  cells.push(current.trim())
  return cells
}

/** Columns: name, address, amount, token (USDC or EURC). A header row is detected and skipped. */
export function parseCsv(text: string): { rows: PayrollRow[]; skipped: number } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim())
  if (lines.length === 0) return { rows: [], skipped: 0 }
  const delimiter = lines[0].includes('\t') ? '\t' : lines[0].includes(';') && !lines[0].includes(',') ? ';' : ','
  const rows: PayrollRow[] = []
  let skipped = 0
  lines.forEach((line, index) => {
    const cells = splitCsvLine(line, delimiter)
    if (index === 0 && cells.some((c) => /^(name|tên|address|ví|wallet|amount|số tiền)$/i.test(c))) return
    if (cells.length < 3) {
      skipped++
      return
    }
    const [name, address, amount, tokenRaw = 'USDC'] = cells
    const upper = tokenRaw.toUpperCase()
    const token: TokenSymbol = TOKEN_LIST.some((t) => t.symbol === upper) ? (upper as TokenSymbol) : 'USDC'
    rows.push({ id: newRowId(), name, address, amount: amount.replace(/,/g, ''), token })
  })
  return { rows, skipped }
}

export const CSV_TEMPLATE = 'name,address,amount,token\nNguyen Van A,0x0000000000000000000000000000000000000000,1000.00,USDC\n'

/* ---------- History (stored in this browser only) ---------- */

export interface HistoryBatch {
  token: TokenSymbol
  txHash: Hex
  count: number
  total: string // raw base units, as decimal string
  gasUsed?: string
  recipients: { name: string; address: string; amount: string }[]
}

export interface HistoryRecord {
  id: string
  payer: string
  createdAt: number
  label: string
  batches: HistoryBatch[]
}

const historyKey = (payer: string) => `salaro:history:${payer.toLowerCase()}`

export function loadHistory(payer: string): HistoryRecord[] {
  try {
    const raw = localStorage.getItem(historyKey(payer))
    return raw ? (JSON.parse(raw) as HistoryRecord[]) : []
  } catch {
    return []
  }
}

export function saveHistory(payer: string, records: HistoryRecord[]) {
  localStorage.setItem(historyKey(payer), JSON.stringify(records))
}

export function historyToCsv(record: HistoryRecord): string {
  const lines = ['period,token,name,address,amount,txHash']
  for (const b of record.batches) {
    for (const r of b.recipients) {
      const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
      lines.push([esc(record.label), b.token, esc(r.name), r.address, formatToken(b.token, BigInt(r.amount), 2), b.txHash].join(','))
    }
  }
  return lines.join('\n')
}
