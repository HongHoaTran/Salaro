import { hexToString, parseEventLogs, type Address, type Hex, type PublicClient } from 'viem'
import { DEPLOY_BLOCK, DISPERSER_ADDRESS, LOG_CHUNK, TOKEN_LIST, disperserAbi, paymentEvent, type TokenSymbol } from './salaro'

export interface ReceivedPayment {
  id: string // txHash:logIndex
  txHash: Hex
  blockNumber: string
  token: TokenSymbol
  payer: Address
  amount: string // raw base units
  timestamp: number // seconds, 0 when unknown
  label: string
}

interface Cache {
  scannedTo: string // last block fully scanned
  items: ReceivedPayment[]
}

const cacheKey = (recipient: string) => `salaro:received:${recipient.toLowerCase()}`

export function loadReceived(recipient: string): Cache {
  try {
    const raw = localStorage.getItem(cacheKey(recipient))
    if (raw) return JSON.parse(raw) as Cache
  } catch {
    /* ignore corrupt cache */
  }
  return { scannedTo: (DEPLOY_BLOCK - 1n).toString(), items: [] }
}

function saveReceived(recipient: string, cache: Cache) {
  localStorage.setItem(cacheKey(recipient), JSON.stringify(cache))
}

export function clearReceived(recipient: string) {
  localStorage.removeItem(cacheKey(recipient))
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function withRetry<T>(fn: () => Promise<T>, attempts = 5): Promise<T> {
  let lastError: unknown
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error
      await sleep(500 * (i + 1) ** 2)
    }
  }
  throw lastError
}

function symbolFor(token: string): TokenSymbol | undefined {
  return TOKEN_LIST.find((t) => t.address.toLowerCase() === token.toLowerCase())?.symbol
}

/** Read the payroll period label from the BatchPaid event of the same transaction. */
async function labelFor(client: PublicClient, txHash: Hex, token: Address, payer: Address): Promise<string> {
  const receipt = await withRetry(() => client.getTransactionReceipt({ hash: txHash }))
  const batches = parseEventLogs({ abi: disperserAbi, eventName: 'BatchPaid', logs: receipt.logs }).filter(
    (l) =>
      l.address.toLowerCase() === DISPERSER_ADDRESS.toLowerCase() &&
      l.args.token.toLowerCase() === token.toLowerCase() &&
      l.args.payer.toLowerCase() === payer.toLowerCase(),
  )
  const ref = batches[0]?.args.referenceId
  if (!ref || /^0x0+$/.test(ref)) return ''
  try {
    return hexToString(ref, { size: 32 }).replace(/\0+$/g, '').trim()
  } catch {
    return ''
  }
}

export interface ScanProgress {
  done: number
  total: number
}

/**
 * Scan Payment events addressed to `recipient`, in block chunks the RPC accepts.
 * Progress is saved after every group of chunks, so a later scan resumes where this one stopped.
 */
export async function scanReceived(
  client: PublicClient,
  recipient: Address,
  onUpdate: (items: ReceivedPayment[], progress: ScanProgress) => void,
  signal?: { cancelled: boolean },
): Promise<ReceivedPayment[]> {
  const cache = loadReceived(recipient)
  const latest = await withRetry(() => client.getBlockNumber())
  let from = BigInt(cache.scannedTo) + 1n
  const items = [...cache.items]

  const chunks: [bigint, bigint][] = []
  for (let start = from; start <= latest; start += LOG_CHUNK) {
    const end = start + LOG_CHUNK - 1n > latest ? latest : start + LOG_CHUNK - 1n
    chunks.push([start, end])
  }

  const CONCURRENCY = 3
  let done = 0
  onUpdate(items, { done, total: chunks.length })

  for (let i = 0; i < chunks.length; i += CONCURRENCY) {
    if (signal?.cancelled) return items
    const group = chunks.slice(i, i + CONCURRENCY)
    const results = await Promise.all(
      group.map(([fromBlock, toBlock]) =>
        withRetry(() =>
          client.getLogs({
            address: DISPERSER_ADDRESS,
            event: paymentEvent,
            args: { recipient },
            fromBlock,
            toBlock,
          }),
        ),
      ),
    )

    const found = results.flat()

    const fresh: ReceivedPayment[] = []
    const blockTimes = new Map<bigint, number>()
    for (const log of found) {
      const symbol = log.args.token ? symbolFor(log.args.token) : undefined
      if (!symbol || !log.args.payer || !log.args.token || log.args.amount === undefined) continue // only USDC and EURC are shown
      let timestamp = blockTimes.get(log.blockNumber)
      if (timestamp === undefined) {
        const block = await withRetry(() => client.getBlock({ blockNumber: log.blockNumber }))
        timestamp = Number(block.timestamp)
        blockTimes.set(log.blockNumber, timestamp)
      }
      const label = await labelFor(client, log.transactionHash, log.args.token, log.args.payer).catch(() => '')
      fresh.push({
        id: `${log.transactionHash}:${log.logIndex}`,
        txHash: log.transactionHash,
        blockNumber: log.blockNumber.toString(),
        token: symbol,
        payer: log.args.payer,
        amount: log.args.amount.toString(),
        timestamp,
        label,
      })
    }

    const known = new Set(items.map((x) => x.id))
    for (const item of fresh) if (!known.has(item.id)) items.push(item)
    items.sort((a, b) => Number(BigInt(b.blockNumber) - BigInt(a.blockNumber)))

    done += group.length
    from = group[group.length - 1][1] + 1n
    saveReceived(recipient, { scannedTo: (from - 1n).toString(), items })
    onUpdate([...items], { done, total: chunks.length })
  }
  return items
}
