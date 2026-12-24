import { useCallback, useEffect, useState } from 'react'
import { usePublicClient } from 'wagmi'
import type { Address } from 'viem'
import { CHAIN_ID } from '@/lib/salaro'
import { clearReceived, loadReceived, scanReceived, type ReceivedPayment, type ScanProgress } from '@/lib/received'
import { describeError } from '@/lib/errors'

type Status = 'scanning' | 'done' | 'error'

interface ScanState {
  address: string
  items: ReceivedPayment[]
  progress: ScanProgress
  status: Status
  error?: string
}

/** Payments received by `address` through Salaro, read from the contract's Payment events. */
export function useReceived(address: Address | undefined) {
  const publicClient = usePublicClient({ chainId: CHAIN_ID })
  const [scan, setScan] = useState<ScanState | null>(null)
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    if (!address || !publicClient) return
    const signal = { cancelled: false }

    const run = async () => {
      const cached = loadReceived(address).items
      setScan({ address, items: cached, progress: { done: 0, total: 0 }, status: 'scanning' })
      try {
        await scanReceived(
          publicClient,
          address,
          (items, progress) => {
            if (!signal.cancelled) setScan({ address, items, progress, status: 'scanning' })
          },
          signal,
        )
        if (!signal.cancelled) setScan((prev) => (prev && prev.address === address ? { ...prev, status: 'done' } : prev))
      } catch (error) {
        if (!signal.cancelled)
          setScan((prev) => ({
            address,
            items: prev?.address === address ? prev.items : loadReceived(address).items,
            progress: prev?.progress ?? { done: 0, total: 0 },
            status: 'error',
            error: describeError(error),
          }))
      }
    }
    void run()
    return () => {
      signal.cancelled = true
    }
  }, [address, publicClient, nonce])

  const rescan = useCallback(() => setNonce((n) => n + 1), [])
  const rescanAll = useCallback(() => {
    if (address) clearReceived(address)
    setNonce((n) => n + 1)
  }, [address])

  const view = scan && scan.address === address ? scan : null
  return {
    items: view?.items ?? [],
    progress: view?.progress ?? { done: 0, total: 0 },
    status: (view?.status ?? 'scanning'),
    error: view?.error,
    rescan,
    rescanAll,
  }
}
