import { useState } from 'react'
import { ExternalLink, Loader2 } from 'lucide-react'
import { erc20Abi, getAddress, isAddress, type Hex } from 'viem'
import { useAccount, usePublicClient, useSwitchChain, useWriteContract } from 'wagmi'
import { toast } from 'sonner'
import { buildTxExplorerUrl } from '@/onchain-facts'
import { Amount, formatUnitsExact, gasTokenDecimalsFor, gasTokenToUsdc, parseUnitsExact } from '@/onchain-money'
import { CHAIN_ID, DISPERSER_ADDRESS, TOKEN_LIST, TOKENS, shortAddress, type TokenSymbol } from '@/lib/salaro'
import { formatToken } from '@/lib/payroll'
import { describeError, isUserRejection } from '@/lib/errors'
import type { TokenData } from '@/hooks/useTokenData'

interface Props {
  data: Record<TokenSymbol, TokenData>
  onSent: () => void
}

type Phase = 'edit' | 'review' | 'sending' | 'confirming' | 'done'

export function SendForm({ data, onSent }: Props) {
  const { address, chainId } = useAccount()
  const publicClient = usePublicClient({ chainId: CHAIN_ID })
  const { writeContractAsync } = useWriteContract()
  const { switchChainAsync } = useSwitchChain()

  const [symbol, setSymbol] = useState<TokenSymbol>('USDC')
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [phase, setPhase] = useState<Phase>('edit')
  const [hash, setHash] = useState<Hex | undefined>()
  const [error, setError] = useState<string | undefined>()
  const [maxBusy, setMaxBusy] = useState(false)

  const token = TOKENS[symbol]
  const balance = data[symbol].balance

  let raw: bigint | null = null
  try {
    raw = amount.trim() ? parseUnitsExact(amount.trim(), token.decimals) : null
  } catch {
    raw = null
  }

  const toTrim = to.trim()
  let toError: string | undefined
  if (toTrim) {
    if (!isAddress(toTrim, { strict: false })) toError = 'Địa chỉ ví không hợp lệ'
    else if (address && toTrim.toLowerCase() === address.toLowerCase()) toError = 'Đây là ví của bạn'
    else if (/^0x0{40}$/i.test(toTrim)) toError = 'Địa chỉ không được là 0x000...'
    else if ([token.address, DISPERSER_ADDRESS].some((a) => a.toLowerCase() === toTrim.toLowerCase()))
      toError = 'Không gửi tới địa chỉ hợp đồng này'
  }
  let amountError: string | undefined
  if (amount.trim() && raw === null) amountError = `Tối đa ${token.decimals} số thập phân`
  else if (raw !== null && raw <= 0n) amountError = 'Số tiền phải lớn hơn 0'
  else if (raw !== null && balance !== undefined && raw > balance) amountError = 'Vượt quá số dư'

  const valid = Boolean(address) && Boolean(toTrim) && !toError && raw !== null && raw > 0n && !amountError && balance !== undefined
  const locked = phase !== 'edit'

  const setMax = async () => {
    if (balance === undefined || !address || !publicClient) return
    setMaxBusy(true)
    try {
      let max = balance
      if (symbol === 'USDC') {
        // On Arc gas is paid in USDC, so keep enough of the same pool to pay for this transfer.
        const target = isAddress(toTrim, { strict: false }) ? getAddress(toTrim) : address
        const [gas, price] = await Promise.all([
          publicClient.estimateContractGas({ account: address, address: token.address, abi: erc20Abi, functionName: 'transfer', args: [target, balance] }),
          publicClient.getGasPrice(),
        ])
        const fee = Amount.fromRaw(gas * price, gasTokenDecimalsFor(CHAIN_ID))
        const reserve = gasTokenToUsdc(CHAIN_ID, fee, 'trunc').raw * 2n + 1n
        max = balance > reserve ? balance - reserve : 0n
      }
      setAmount(formatUnitsExact(max, token.decimals))
    } catch {
      toast.error('Không ước tính được phí gas. Nhập số tiền thủ công.')
    } finally {
      setMaxBusy(false)
    }
  }

  const send = async () => {
    if (!address || !publicClient || raw === null) return
    setError(undefined)
    setPhase('sending')
    try {
      if (chainId !== CHAIN_ID) await switchChainAsync({ chainId: CHAIN_ID })
      const recipient = getAddress(toTrim)
      const { request } = await publicClient.simulateContract({
        account: address,
        address: token.address,
        abi: erc20Abi,
        functionName: 'transfer',
        args: [recipient, raw],
      })
      const txHash = await writeContractAsync({ ...request, chainId: CHAIN_ID })
      setHash(txHash)
      setPhase('confirming')
      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash })
      if (receipt.status !== 'success') throw new Error('Giao dịch bị hoàn tác')
      setPhase('done')
      onSent()
    } catch (e) {
      setError(isUserRejection(e) ? 'Bạn đã hủy giao dịch. Chưa có khoản nào được gửi.' : describeError(e))
      setPhase('review')
    }
  }

  const reset = () => {
    setTo('')
    setAmount('')
    setHash(undefined)
    setError(undefined)
    setPhase('edit')
  }

  return (
    <section className="card rounded-3xl p-5 sm:p-6" aria-label="Gửi tiền">
      <h2 className="display text-xl font-bold">Gửi tiền</h2>
      <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
        Gửi USDC hoặc EURC từ ví của bạn sang ví khác trên Arc Testnet.
      </p>

      <div className="mt-4 flex flex-col gap-3">
        <div>
          <label htmlFor="send-token" className="label-caps">Loại tiền</label>
          <select
            id="send-token"
            className="field mt-1.5"
            value={symbol}
            disabled={locked}
            onChange={(e) => setSymbol(e.target.value as TokenSymbol)}
          >
            {TOKEN_LIST.map((t) => (
              <option key={t.symbol} value={t.symbol}>
                {t.symbol}{data[t.symbol].balance !== undefined ? ` (số dư ${formatToken(t.symbol, data[t.symbol].balance as bigint)})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="send-to" className="label-caps">Địa chỉ nhận</label>
          <input
            id="send-to"
            className="field mono mt-1.5"
            placeholder="0x..."
            value={to}
            aria-invalid={Boolean(toError)}
            disabled={locked}
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => setTo(e.target.value.trim())}
          />
          {toError && <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>{toError}</p>}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="send-amount" className="label-caps">Số tiền</label>
            <button
              className="text-xs font-semibold disabled:opacity-40"
              style={{ color: 'var(--accent-hover)' }}
              disabled={locked || balance === undefined || maxBusy}
              onClick={() => void setMax()}
            >
              {maxBusy ? 'Đang tính...' : 'Tối đa'}
            </button>
          </div>
          <input
            id="send-amount"
            className="field tabular-nums mt-1.5"
            placeholder="0.00"
            inputMode="decimal"
            value={amount}
            aria-invalid={Boolean(amountError)}
            disabled={locked}
            onChange={(e) => {
              const v = e.target.value.replace(/,/g, '.')
              if (v === '' || /^\d*\.?\d*$/.test(v)) setAmount(v)
            }}
          />
          {amountError && <p className="mt-1 text-xs" style={{ color: 'var(--danger)' }}>{amountError}</p>}
          {symbol === 'USDC' && !amountError && (
            <p className="mt-1 text-xs" style={{ color: 'var(--subtle)' }}>Phí gas trên Arc tính bằng USDC. "Tối đa" đã chừa phần phí.</p>
          )}
        </div>
      </div>

      {phase === 'edit' && (
        <button className="btn btn-primary mt-5 w-full" disabled={!valid} onClick={() => setPhase('review')}>
          Xem lại
        </button>
      )}

      {phase !== 'edit' && raw !== null && (
        <div className="mt-5 flex flex-col gap-3" aria-live="polite">
          <div className="inner rounded-2xl p-4">
            <div className="label-caps">Bạn sắp gửi</div>
            <div className="display mt-1 text-2xl font-bold tabular-nums">
              {formatToken(symbol, raw)} <span className="text-sm font-medium" style={{ color: 'var(--subtle)' }}>{symbol}</span>
            </div>
            <div className="mono mt-2 break-all text-xs" style={{ color: 'var(--muted)' }}>{toTrim}</div>
            <p className="mt-2 text-xs" style={{ color: 'var(--subtle)' }}>Giao dịch onchain không thể hoàn tác. Kiểm tra kỹ địa chỉ {shortAddress(toTrim)}.</p>
          </div>

          {phase === 'review' && (
            <div className="flex gap-2">
              <button className="btn btn-primary flex-1" onClick={() => void send()}>Xác nhận gửi</button>
              <button className="btn btn-ghost" onClick={() => { setError(undefined); setPhase('edit') }}>Sửa</button>
            </div>
          )}
          {phase === 'sending' && (
            <div className="inner flex items-center gap-2 rounded-2xl p-4 text-sm"><Loader2 className="size-4 animate-spin" /> Xác nhận trong ví của bạn...</div>
          )}
          {phase === 'confirming' && (
            <div className="inner flex items-center gap-2 rounded-2xl p-4 text-sm"><Loader2 className="size-4 animate-spin" /> Đang chờ mạng xác nhận...</div>
          )}
          {phase === 'done' && (
            <div className="rounded-2xl p-4 text-sm" style={{ background: 'rgba(127,214,155,0.12)', color: 'var(--success)' }}>
              Đã gửi thành công.
            </div>
          )}
          {error && <p className="text-xs" style={{ color: 'var(--danger)' }}>{error}</p>}
          {hash && (
            <a
              href={buildTxExplorerUrl(CHAIN_ID, hash)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold"
              style={{ color: 'var(--accent-hover)' }}
            >
              Xem giao dịch <ExternalLink className="size-3" />
            </a>
          )}
          {phase === 'done' && <button className="btn btn-ghost self-start" onClick={reset}>Gửi khoản khác</button>}
        </div>
      )}
    </section>
  )
}
