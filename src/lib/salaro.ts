import { parseAbi, parseAbiItem, stringToHex, type Address, type Hex } from 'viem'
import { arcTestnet } from 'viem/chains'
import { getUsdc, requireChain } from '@/onchain-facts'

export const CHAIN_ID = arcTestnet.id
export const CHAIN = requireChain(CHAIN_ID)

/** PayrollDisperser deployed on Arc Testnet (see AGENTS.md). */
export const DISPERSER_ADDRESS: Address = '0x10769423c4f3596c0361408a8dedbe4534201481'

/** Block of the PayrollDisperser deployment transaction. No Salaro event exists before it. */
export const DEPLOY_BLOCK = 78_986_426n

/** The Arc RPC rejects getLogs ranges of 10,000 blocks or more. */
export const LOG_CHUNK = 9_000n

/** Rows per token per payroll run. The contract allows 200; gas for large batches is not measured yet. */
export const MAX_ROWS_PER_TOKEN = 100

export type TokenSymbol = 'USDC' | 'EURC'

export interface PayrollToken {
  symbol: TokenSymbol
  name: string
  address: Address
  decimals: number
}

const usdcFact = getUsdc(CHAIN_ID)
if (!usdcFact) throw new Error('USDC is not registered for Arc Testnet')

export const TOKENS: Record<TokenSymbol, PayrollToken> = {
  USDC: { symbol: 'USDC', name: 'USD Coin', address: usdcFact.address as Address, decimals: usdcFact.decimals },
  // EURC on Arc Testnet (symbol and 6 decimals confirmed onchain).
  EURC: { symbol: 'EURC', name: 'Euro Coin', address: '0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a', decimals: 6 },
}
export const TOKEN_LIST: PayrollToken[] = [TOKENS.USDC, TOKENS.EURC]

export const disperserAbi = parseAbi([
  'function disperse(address token, address[] recipients, uint256[] amounts, bytes32 referenceId)',
  'event Payment(address indexed payer, address indexed token, address indexed recipient, uint256 amount)',
  'event BatchPaid(address indexed payer, address indexed token, uint256 count, uint256 total, bytes32 referenceId)',
  'error ZeroToken()',
  'error LengthMismatch(uint256 recipientsLength, uint256 amountsLength)',
  'error EmptyBatch()',
  'error BatchTooLarge(uint256 count, uint256 maximum)',
  'error InvalidRecipient(uint256 index, address recipient)',
  'error ZeroAmount(uint256 index)',
])

export const paymentEvent = parseAbiItem(
  'event Payment(address indexed payer, address indexed token, address indexed recipient, uint256 amount)',
)

/** Short label (max 31 bytes) stored onchain as bytes32 so a payroll period can be matched later. */
export function referenceToBytes32(label: string): Hex {
  const trimmed = label.trim()
  if (!trimmed) return stringToHex('', { size: 32 })
  return stringToHex(trimmed, { size: 32 })
}

export function referenceFits(label: string): boolean {
  return new TextEncoder().encode(label.trim()).length <= 32
}

export function shortAddress(addr: string): string {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`
}
