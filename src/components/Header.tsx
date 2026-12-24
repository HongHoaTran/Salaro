import { ConnectKitButton } from 'connectkit'
import { useAccount, useSwitchChain } from 'wagmi'
import { LogoMark } from './Logo'
import { shortAddress, CHAIN, CHAIN_ID } from '@/lib/salaro'

export function Header() {
  const { chainId, isConnected } = useAccount()
  const { switchChain, isPending } = useSwitchChain()
  const wrongChain = isConnected && chainId !== CHAIN_ID

  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <LogoMark size={44} />
        <div>
          <div className="display text-xl font-bold leading-none">Salaro</div>
          <div className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
            Trả lương USDC và EURC hàng loạt
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {wrongChain ? (
          <button className="btn btn-ghost" disabled={isPending} onClick={() => switchChain({ chainId: CHAIN_ID })}>
            Chuyển sang {CHAIN.name}
          </button>
        ) : (
          <span
            className="hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold sm:inline-flex"
            style={{ background: 'rgba(127,214,155,0.12)', color: 'var(--success)' }}
          >
            <span className="size-1.5 rounded-full" style={{ background: 'var(--success)' }} />
            {CHAIN.name}
          </span>
        )}
        <ConnectKitButton.Custom>
          {({ isConnected: connected, show, address }) => (
            <button className="btn btn-primary" onClick={show}>
              {connected && address ? shortAddress(address) : 'Kết nối ví'}
            </button>
          )}
        </ConnectKitButton.Custom>
      </div>
    </header>
  )
}
