import { useAccount } from 'wagmi'
import { TOKEN_LIST } from '@/lib/salaro'
import { formatToken } from '@/lib/payroll'
import type { TokenData } from '@/hooks/useTokenData'
import type { TokenSymbol } from '@/lib/salaro'

function TokenBadge({ symbol }: { symbol: TokenSymbol }) {
  const isUsdc = symbol === 'USDC'
  return (
    <span
      aria-hidden
      className="flex size-6 items-center justify-center rounded-full text-[13px] font-bold text-white"
      style={{ background: isUsdc ? '#2775ca' : '#3a6bc4' }}
    >
      {isUsdc ? '$' : '\u20ac'}
    </span>
  )
}

interface Props {
  data: Record<TokenSymbol, TokenData>
  loading: boolean
}

export function BalanceCards({ data, loading }: Props) {
  const { isConnected } = useAccount()

  return (
    <section className="grid gap-3 sm:grid-cols-2" aria-label="Số dư công ty">
      {TOKEN_LIST.map((token) => {
        const balance = data[token.symbol].balance
                return (
          <div key={token.symbol} className="card rounded-3xl p-5">
            <div className="mb-3 flex items-center gap-2">
              <TokenBadge symbol={token.symbol} />
              <span className="label-caps">Số dư {token.symbol}</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="display text-4xl font-bold tabular-nums">
                {!isConnected ? '--' : loading || balance === undefined ? '...' : formatToken(token.symbol, balance)}
              </span>
              <span className="text-base font-medium" style={{ color: 'var(--subtle)' }}>
                {token.symbol}
              </span>
            </div>
            <p className="mt-1.5 text-xs" style={{ color: 'var(--muted)' }}>
              {isConnected ? token.name : 'Kết nối ví công ty để xem số dư'}
            </p>
          </div>
        )
      })}
    </section>
  )
}
