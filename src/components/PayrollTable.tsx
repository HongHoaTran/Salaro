import { useRef, useState } from 'react'
import { Download, Plus, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { CSV_TEMPLATE, emptyRow, isRowBlank, parseCsv, type PayrollRow, type RowIssue } from '@/lib/payroll'
import { TOKEN_LIST, MAX_ROWS_PER_TOKEN, type TokenSymbol } from '@/lib/salaro'

interface Props {
  rows: PayrollRow[]
  setRows: (rows: PayrollRow[]) => void
  issues: Map<string, RowIssue[]>
  disabled: boolean
}

export function PayrollTable({ rows, setRows, issues, disabled }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const update = (id: string, change: Partial<PayrollRow>) => setRows(rows.map((r) => (r.id === id ? { ...r, ...change } : r)))
  const remove = (id: string) => {
    const next = rows.filter((r) => r.id !== id)
    setRows(next.length ? next : [emptyRow()])
  }
  const add = () => setRows([...rows, emptyRow(rows[rows.length - 1]?.token ?? 'USDC')])

  const importText = (text: string) => {
    const { rows: parsed, skipped } = parseCsv(text)
    if (parsed.length === 0) {
      toast.error('Không đọc được dòng nào. Cần các cột: name, address, amount, token.')
      return
    }
    const kept = rows.filter((r) => !isRowBlank(r))
    setRows([...kept, ...parsed])
    toast.success(`Đã nhập ${parsed.length} dòng${skipped ? `, bỏ qua ${skipped} dòng thiếu cột` : ''}.`)
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    if (file.size > 1_000_000) {
      toast.error('File quá lớn (tối đa 1 MB).')
      return
    }
    importText(await file.text())
  }

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'salaro-mau.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="card rounded-3xl p-5 sm:p-6" aria-label="Bảng lương">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="display text-xl font-bold">Bảng lương</h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
            Tối đa {MAX_ROWS_PER_TOKEN} người mỗi loại tiền trong một kỳ.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-ghost" onClick={downloadTemplate} disabled={disabled}>
            <Download className="size-4" /> File mẫu
          </button>
          <button className="btn btn-ghost" onClick={() => fileRef.current?.click()} disabled={disabled}>
            <Upload className="size-4" /> Nhập CSV
          </button>
          <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />
        </div>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); if (!disabled) void onFile(e.dataTransfer.files[0]) }}
        className="rounded-2xl p-2 transition-colors"
        style={{ background: dragging ? 'rgba(133,177,237,0.18)' : 'transparent', outline: dragging ? '2px dashed var(--focus)' : 'none' }}
      >
        <div className="hidden grid-cols-[1fr_1.6fr_130px_110px_44px] gap-2 px-1 pb-2 sm:grid">
          <span className="label-caps">Tên</span>
          <span className="label-caps">Địa chỉ ví</span>
          <span className="label-caps">Số tiền</span>
          <span className="label-caps">Loại tiền</span>
          <span />
        </div>

        <ul className="flex flex-col gap-3 sm:gap-2">
          {rows.map((row, index) => {
            const rowIssues = issues.get(row.id) ?? []
            const hasIssue = (f: RowIssue['field']) => rowIssues.some((i) => i.field === f && i.level === 'error')
            return (
              <li key={row.id}>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1.6fr_130px_110px_44px]">
                  <input
                    className="field"
                    placeholder="Tên nhân viên"
                    aria-label={`Tên, dòng ${index + 1}`}
                    value={row.name}
                    disabled={disabled}
                    maxLength={60}
                    onChange={(e) => update(row.id, { name: e.target.value })}
                  />
                  <input
                    className="field mono col-span-2 sm:col-span-1"
                    placeholder="0x..."
                    aria-label={`Địa chỉ ví, dòng ${index + 1}`}
                    aria-invalid={hasIssue('address')}
                    value={row.address}
                    disabled={disabled}
                    spellCheck={false}
                    autoComplete="off"
                    onChange={(e) => update(row.id, { address: e.target.value.trim() })}
                  />
                  <input
                    className="field tabular-nums"
                    placeholder="0.00"
                    inputMode="decimal"
                    aria-label={`Số tiền, dòng ${index + 1}`}
                    aria-invalid={hasIssue('amount')}
                    value={row.amount}
                    disabled={disabled}
                    onChange={(e) => {
                      const v = e.target.value.replace(/,/g, '.')
                      if (v === '' || /^\d*\.?\d*$/.test(v)) update(row.id, { amount: v })
                    }}
                  />
                  <select
                    className="field"
                    aria-label={`Loại tiền, dòng ${index + 1}`}
                    value={row.token}
                    disabled={disabled}
                    onChange={(e) => update(row.id, { token: e.target.value as TokenSymbol })}
                  >
                    {TOKEN_LIST.map((t) => (
                      <option key={t.symbol} value={t.symbol}>{t.symbol}</option>
                    ))}
                  </select>
                  <button
                    className="btn btn-ghost col-span-2 !px-0 sm:col-span-1"
                    aria-label={`Xóa dòng ${index + 1}`}
                    disabled={disabled}
                    onClick={() => remove(row.id)}
                  >
                    <Trash2 className="size-4" />
                    <span className="sm:hidden">Xóa dòng</span>
                  </button>
                </div>
                {rowIssues.length > 0 && (
                  <ul className="mt-1 px-1">
                    {rowIssues.map((i, k) => (
                      <li key={k} className="text-xs" style={{ color: i.level === 'error' ? 'var(--danger)' : 'var(--warning)' }}>
                        {i.message}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </div>

      <button className="btn btn-ghost mt-4" onClick={add} disabled={disabled}>
        <Plus className="size-4" /> Thêm người nhận
      </button>
    </section>
  )
}
