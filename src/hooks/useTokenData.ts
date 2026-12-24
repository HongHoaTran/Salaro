import { useAccount, useReadContracts } from 'wagmi'
import { erc20Abi } from 'viem'
import { CHAIN_ID, DISPERSER_ADDRESS, TOKEN_LIST, type TokenSymbol } from '@/lib/salaro'

export interface TokenData {
  balance: bigint | undefined
  allowance: bigint | undefined
}

/** ERC-20 balance and Salaro allowance for each payroll token. On Arc these are the only USDC views we show. */
export function useTokenData() {
  const { address } = useAccount()

  const contracts = address
    ? TOKEN_LIST.flatMap((token) => [
        { address: token.address, abi: erc20Abi, functionName: 'balanceOf', args: [address], chainId: CHAIN_ID } as const,
        { address: token.address, abi: erc20Abi, functionName: 'allowance', args: [address, DISPERSER_ADDRESS], chainId: CHAIN_ID } as const,
      ])
    : []

  const query = useReadContracts({
    contracts,
    query: { enabled: Boolean(address), refetchInterval: 12_000 },
  })

  const data: Record<TokenSymbol, TokenData> = {
    USDC: { balance: undefined, allowance: undefined },
    EURC: { balance: undefined, allowance: undefined },
  }
  TOKEN_LIST.forEach((token, i) => {
    const bal = query.data?.[i * 2]
    const alw = query.data?.[i * 2 + 1]
    data[token.symbol] = {
      balance: bal?.status === 'success' ? (bal.result) : undefined,
      allowance: alw?.status === 'success' ? (alw.result) : undefined,
    }
  })

  return { data, isLoading: query.isLoading && Boolean(address), isError: query.isError, refetch: query.refetch }
}
