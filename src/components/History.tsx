import { useState } from 'react'
import { ChevronDown, Download, ExternalLink } from 'lucide-react'
import { useAccount } from 'wagmi'
import { buildAddressExplorerUrl, buildTxExplorerUrl } from '@/onchain-facts'
import { CHAIN_ID, shortAddress } from '@/lib/salaro'
import { formatToken, historyToCsv, type HistoryRecord } from '@/lib/payroll'

function downloadCsv(record: HistoryRecord) {
  const url = URL.createObjectURL(new Blob([historyToCsv(record)], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `salaro-${record.label || record.id}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function History({ records }: { records: HistoryRecord[] }) {
  const { isConnected } = useAccount()
  const [open, setOpen] = useState<string | null>(null)

  if (!isConnected) {
    return (
      <section className="card rounded-3xl p-6 text-sm" style={{ color: 'var(--muted)' }}>
        Kết nối ví công ty để xem lịch sử các kỳ lương.
      </section>
    )
  }
  if (records.length === 0) {
    return (
      <section className="card rounded-3xl p-6">
        <h2 className="display text-xl font-bold">Chưa có kỳ lương nào</h2>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Các kỳ lương đã trả sẽ hiện ở đây, kèm biên lai onchain. Lịch sử lưu trong trình duyệt này, theo từng ví.
        </p>
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-3" aria-label="Lịch sử kỳ lương">
      {records.map((record) => {
        const isOpen = open === record.id
        const people = record.batches.reduce((n, b) => n + b.count, 0)
        return (
          <div key={record.id} className="card rounded-3xl p-5">
            <button
              className="flex w-full items-center justify-between gap-3 text-left"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : record.id)}
            >
              <div>
                <div className="text-sm font-semibold">{record.label || 'Kỳ lương không đặt tên'}</div>
                <div className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                  {new Date(record.createdAt).toLocaleString('vi-VN')} · {people} người
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  {record.batches.map((b) => (
                    <div key={b.token} className="display text-base font-bold tabular-nums">
                      {formatToken(b.token, BigInt(b.total))} <span className="text-xs font-medium" style={{ color: 'var(--subtle)' }}>{b.token}</span>
                    </div>
                  ))}
                </div>
                <ChevronDown className={`size-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </div>
            </button>

            {isOpen && (
              <div className="mt-4 flex flex-col gap-4">
                {record.batches.map((b) => (
                  <div key={b.token} className="inner rounded-2xl p-4">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="label-caps">{b.token} · {b.count} người</span>
                      <a
                        href={buildTxExplorerUrl(CHAIN_ID, b.txHash)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold"
                        style={{ color: 'var(--accent-hover)' }}
                      >
                        Biên lai <ExternalLink className="size-3" />
                      </a>
                    </div>
                    <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
                      {b.recipients.map((r, i) => (
                        <li key={i} className="flex items-center justify-between gap-3 py-2 text-sm">
                          <span className="min-w-0">
                            <span className="block truncate">{r.name || 'Không tên'}</span>
                            <a
                              href={buildAddressExplorerUrl(CHAIN_ID, r.address)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mono text-xs"
                              style={{ color: 'var(--muted)' }}
                            >
                              {shortAddress(r.address)}
                            </a>
                          </span>
                          <span className="tabular-nums font-medium">{formatToken(b.token, BigInt(r.amount))}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                <button className="btn btn-ghost self-start" onClick={() => downloadCsv(record)}>
                  <Download className="size-4" /> Xuất CSV
                </button>
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}
