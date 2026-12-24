import { ConnectKitButton } from 'connectkit'
import { AlertTriangle, ExternalLink, Loader2, RefreshCw } from 'lucide-react'
import { useAccount } from 'wagmi'
import { buildTxExplorerUrl } from '@/onchain-facts'
import { CHAIN_ID, DEPLOY_BLOCK, TOKEN_LIST, shortAddress, type TokenSymbol } from '@/lib/salaro'
import { formatToken } from '@/lib/payroll'
import { useReceived } from '@/hooks/useReceived'
import type { TokenData } from '@/hooks/useTokenData'
import { SendForm } from './SendForm'

interface Props {
  data: Record<TokenSymbol, TokenData>
  refetchBalances: () => void
}

function formatDate(seconds: number): string {
  return seconds > 0 ? new Date(seconds * 1000).toLocaleString('vi-VN') : 'Không rõ thời gian'
}

export function EmployeePage({ data, refetchBalances }: Props) {
  const { address, isConnected } = useAccount()
  const { items, progress, status, error, rescan, rescanAll } = useReceived(address)

  if (!isConnected) {
    return (
      <section className="card rounded-3xl p-6">
        <h2 className="display text-xl font-bold">Dành cho nhân viên</h2>
        <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>
          Kết nối ví nhận lương để xem các kỳ lương đã nhận qua Salaro và gửi tiền sang ví khác.
        </p>
        <ConnectKitButton.Custom>
          {({ show }) => (
            <button className="btn btn-primary mt-4" onClick={show}>Kết nối ví</button>
          )}
        </ConnectKitButton.Custom>
      </section>
    )
  }

  const totals = TOKEN_LIST.map((t) => ({
    token: t.symbol,
    total: items.filter((i) => i.token === t.symbol).reduce((sum, i) => sum + BigInt(i.amount), 0n),
  })).filter((t) => t.total > 0n)

  const scanning = status === 'scanning'

  return (
    <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr] lg:items-start">
      <section className="card rounded-3xl p-5 sm:p-6" aria-label="Lương đã nhận">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="display text-xl font-bold">Lương đã nhận</h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
              Đọc trực tiếp từ hợp đồng Salaro cho ví {address ? shortAddress(address) : ''}, bắt đầu từ block {DEPLOY_BLOCK.toString()}.
            </p>
          </div>
          <button className="btn btn-ghost" disabled={scanning} onClick={rescan}>
            <RefreshCw className={`size-4 ${scanning ? 'animate-spin' : ''}`} /> Làm mới
          </button>
        </div>

        {totals.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {totals.map((t) => (
              <div key={t.token} className="inner rounded-2xl p-4">
                <div className="label-caps">Tổng đã nhận {t.token}</div>
                <div className="display mt-1 text-2xl font-bold tabular-nums">
                  {formatToken(t.token, t.total)} <span className="text-sm font-medium" style={{ color: 'var(--subtle)' }}>{t.token}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {scanning && (
          <p className="mt-4 flex items-center gap-2 text-xs" style={{ color: 'var(--muted)' }} aria-live="polite">
            <Loader2 className="size-3.5 animate-spin" />
            {progress.total > 1 ? `Đang quét chain: ${progress.done}/${progress.total} đoạn...` : 'Đang đọc các khoản đã nhận...'}
          </p>
        )}

        {status === 'error' && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl p-4 text-sm" style={{ background: 'rgba(255,138,154,0.1)', color: 'var(--danger)' }}>
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div>
              <div>Không đọc được toàn bộ lịch sử. {error}</div>
              <button className="mt-1 text-xs font-semibold underline" onClick={rescan}>Thử lại (tiếp tục từ chỗ đã quét)</button>
            </div>
          </div>
        )}

        {items.length === 0 && !scanning && status !== 'error' && (
          <p className="mt-4 text-sm" style={{ color: 'var(--muted)' }}>
            Chưa có khoản lương nào gửi tới ví này qua Salaro. Chỉ hiển thị khoản USDC và EURC.
          </p>
        )}

        {items.length > 0 && (
          <ul className="mt-4 divide-y" style={{ borderColor: 'var(--border)' }}>
            {items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{item.label || 'Kỳ lương không đặt tên'}</div>
                  <div className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                    {formatDate(item.timestamp)} · từ <span className="mono">{shortAddress(item.payer)}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="display text-lg font-bold tabular-nums">
                    +{formatToken(item.token, BigInt(item.amount))}{' '}
                    <span className="text-xs font-medium" style={{ color: 'var(--subtle)' }}>{item.token}</span>
                  </div>
                  <a
                    href={buildTxExplorerUrl(CHAIN_ID, item.txHash)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold"
                    style={{ color: 'var(--accent-hover)' }}
                  >
                    Biên lai <ExternalLink className="size-3" />
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}

        <button className="mt-4 text-xs underline" style={{ color: 'var(--subtle)' }} disabled={scanning} onClick={rescanAll}>
          Quét lại từ đầu
        </button>
      </section>

      <div className="lg:sticky lg:top-6">
        <SendForm data={data} onSent={refetchBalances} />
      </div>
    </div>
  )
}
