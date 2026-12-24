import { ConnectKitButton } from 'connectkit'
import { AlertTriangle, Check, ExternalLink, Loader2, RotateCcw } from 'lucide-react'
import { useAccount } from 'wagmi'
import { buildTxExplorerUrl } from '@/onchain-facts'
import { CHAIN_ID, TOKEN_LIST, referenceFits, type TokenSymbol } from '@/lib/salaro'
import { formatToken, sumRaw, type ValidRow } from '@/lib/payroll'
import type { TokenData } from '@/hooks/useTokenData'
import type { BatchState } from '@/hooks/usePayrollRun'

interface Props {
  groups: Record<TokenSymbol, ValidRow[]>
  data: Record<TokenSymbol, TokenData>
  label: string
  setLabel: (v: string) => void
  hasErrors: boolean
  blankCount: number
  batches: BatchState[]
  running: boolean
  onPay: () => void
  onRetry: () => void
  onReset: () => void
}

const STATUS_TEXT: Record<BatchState['status'], string> = {
  waiting: 'Đang chờ',
  approving: 'Cấp quyền chi tiêu trong ví...',
  paying: 'Đang trả lương...',
  done: 'Đã trả',
  failed: 'Thất bại',
}

export function PayPanel({ groups, data, label, setLabel, hasErrors, blankCount, batches, running, onPay, onRetry, onReset }: Props) {
  const { isConnected } = useAccount()
  const active = TOKEN_LIST.filter((t) => groups[t.symbol].length > 0)
  const totals = active.map((t) => {
    const total = sumRaw(groups[t.symbol])
    const balance = data[t.symbol].balance
    const allowance = data[t.symbol].allowance
    return {
      token: t,
      count: groups[t.symbol].length,
      total,
      balance,
      short: balance !== undefined && balance < total ? total - balance : 0n,
      needsApprove: allowance !== undefined && allowance < total,
    }
  })

  const anyShort = totals.some((t) => t.short > 0n)
  const balancesUnknown = totals.some((t) => t.balance === undefined)
  const labelOk = referenceFits(label)
  const started = batches.length > 0
  const allDone = started && batches.every((b) => b.status === 'done')
  const anyFailed = batches.some((b) => b.status === 'failed')
  const peopleCount = totals.reduce((n, t) => n + t.count, 0)
  const canPay = isConnected && totals.length > 0 && !hasErrors && !anyShort && !balancesUnknown && labelOk && !running

  return (
    <section className="card rounded-3xl p-5 sm:p-6" aria-label="Xem trước và trả lương">
      <h2 className="display text-xl font-bold">Xem trước</h2>

      {totals.length === 0 ? (
        <p className="mt-3 text-sm" style={{ color: 'var(--muted)' }}>
          Thêm ít nhất một người nhận hợp lệ để xem tổng chi.
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-3">
          {totals.map((t) => (
            <div key={t.token.symbol} className="inner rounded-2xl p-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="label-caps">
                  {t.count} người nhận {t.token.symbol}
                </span>
                <span className="display text-2xl font-bold tabular-nums">
                  {formatToken(t.token.symbol, t.total)} <span className="text-sm font-medium" style={{ color: 'var(--subtle)' }}>{t.token.symbol}</span>
                </span>
              </div>
              {t.short > 0n ? (
                <p className="mt-2 flex items-start gap-1.5 text-xs" style={{ color: 'var(--danger)' }}>
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                  Thiếu {formatToken(t.token.symbol, t.short)} {t.token.symbol}. Nạp thêm {t.token.symbol} vào ví công ty rồi thử lại
                  {t.token.symbol === 'USDC' ? ' (nút "Get test USDC" ở thanh bên của Arc Studio).' : '.'}
                </p>
              ) : (
                <p className="mt-2 text-xs" style={{ color: 'var(--muted)' }}>
                  {t.balance === undefined
                    ? 'Đang đọc số dư...'
                    : `Đủ số dư.${t.needsApprove ? ' Ví sẽ hỏi cấp quyền chi tiêu đúng bằng tổng này trước khi trả.' : ''}`}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-5">
        <label htmlFor="period" className="label-caps">Kỳ lương (không bắt buộc)</label>
        <input
          id="period"
          className="field mt-1.5"
          placeholder="Ví dụ: 2026-12"
          value={label}
          aria-invalid={!labelOk}
          disabled={running || started}
          onChange={(e) => setLabel(e.target.value)}
        />
        <p className="mt-1 text-xs" style={{ color: labelOk ? 'var(--subtle)' : 'var(--danger)' }}>
          {labelOk ? 'Được ghi vào biên lai onchain để đối chiếu sau.' : 'Tối đa 32 ký tự.'}
        </p>
      </div>

      {blankCount > 0 && !started && (
        <p className="mt-3 text-xs" style={{ color: 'var(--subtle)' }}>
          {blankCount} dòng trống sẽ được bỏ qua.
        </p>
      )}

      {!started && (
        <div className="mt-5">
          {isConnected ? (
            <button className="btn btn-primary w-full" disabled={!canPay} onClick={onPay}>
              {peopleCount > 0 ? `Trả lương cho ${peopleCount} người` : 'Trả lương'}
            </button>
          ) : (
            <ConnectKitButton.Custom>
              {({ show }) => (
                <button className="btn btn-primary w-full" onClick={show}>Kết nối ví để trả lương</button>
              )}
            </ConnectKitButton.Custom>
          )}
          {hasErrors && <p className="mt-2 text-center text-xs" style={{ color: 'var(--danger)' }}>Sửa các dòng báo lỗi trước khi trả.</p>}
          <p className="mt-2 text-center text-xs" style={{ color: 'var(--subtle)' }}>
            Mỗi loại tiền là một giao dịch. Nếu một khoản lỗi, cả lô loại tiền đó bị hủy, không ai nhận được tiền.
          </p>
        </div>
      )}

      {started && (
        <div className="mt-5 flex flex-col gap-3" aria-live="polite">
          {batches.map((b) => (
            <div key={b.token} className="inner rounded-2xl p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-semibold">
                  {b.count} người, {formatToken(b.token, b.total)} {b.token}
                </div>
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-semibold"
                  style={{ color: b.status === 'done' ? 'var(--success)' : b.status === 'failed' ? 'var(--danger)' : 'var(--muted)' }}
                >
                  {b.status === 'done' && <Check className="size-3.5" />}
                  {(b.status === 'approving' || b.status === 'paying') && <Loader2 className="size-3.5 animate-spin" />}
                  {b.status === 'failed' && <AlertTriangle className="size-3.5" />}
                  {STATUS_TEXT[b.status]}
                </span>
              </div>
              {b.status === 'approving' && <p className="mt-1.5 text-xs" style={{ color: 'var(--muted)' }}>Xác nhận trong ví của bạn.</p>}
              {b.status === 'paying' && !b.txHash && <p className="mt-1.5 text-xs" style={{ color: 'var(--muted)' }}>Xác nhận giao dịch trả lương trong ví.</p>}
              {b.status === 'paying' && b.txHash && <p className="mt-1.5 text-xs" style={{ color: 'var(--muted)' }}>Đang chờ mạng xác nhận...</p>}
              {b.error && <p className="mt-1.5 text-xs" style={{ color: 'var(--danger)' }}>{b.error}</p>}
              {b.txHash && (
                <a
                  href={buildTxExplorerUrl(CHAIN_ID, b.txHash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold"
                  style={{ color: 'var(--accent-hover)' }}
                >
                  Xem giao dịch <ExternalLink className="size-3" />
                </a>
              )}
            </div>
          ))}

          {allDone && (
            <div className="rounded-2xl p-4 text-sm" style={{ background: 'rgba(127,214,155,0.12)', color: 'var(--success)' }}>
              Đã trả xong kỳ lương. Biên lai được lưu trong tab Lịch sử.
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {anyFailed && !running && (
              <button className="btn btn-primary" onClick={onRetry}>
                <RotateCcw className="size-4" /> Thử lại phần thất bại
              </button>
            )}
            {!running && (
              <button className="btn btn-ghost" onClick={onReset}>
                {allDone ? 'Bắt đầu kỳ mới' : batches.some((b) => b.status === 'done') ? 'Kết thúc (phần đã trả vẫn được lưu)' : 'Quay lại chỉnh sửa'}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
