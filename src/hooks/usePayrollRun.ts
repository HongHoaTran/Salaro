import { useCallback, useRef, useState } from 'react'
import { useAccount, usePublicClient, useSwitchChain, useWriteContract } from 'wagmi'
import { erc20Abi, type Hex } from 'viem'
import { CHAIN_ID, DISPERSER_ADDRESS, TOKENS, disperserAbi, referenceToBytes32, type TokenSymbol } from '@/lib/salaro'
import { newRowId, sumRaw, type HistoryBatch, type ValidRow } from '@/lib/payroll'
import { describeError, isUserRejection } from '@/lib/errors'

export type BatchStatus = 'waiting' | 'approving' | 'paying' | 'done' | 'failed'

export interface BatchState {
  token: TokenSymbol
  status: BatchStatus
  count: number
  total: bigint
  approveHash?: Hex
  txHash?: Hex
  gasUsed?: bigint
  error?: string
}

type Groups = Record<TokenSymbol, ValidRow[]>

interface Options {
  onBatchPaid: (runId: string, label: string, batch: HistoryBatch) => void
  onSettled: () => void
}

/**
 * Runs one payroll: for each token, approve the exact batch total if needed, then call disperse.
 * Each token is its own all-or-nothing transaction. A failed token can be retried without repeating a paid one.
 */
export function usePayrollRun({ onBatchPaid, onSettled }: Options) {
  const { address, chainId } = useAccount()
  const publicClient = usePublicClient({ chainId: CHAIN_ID })
  const { writeContractAsync } = useWriteContract()
  const { switchChainAsync } = useSwitchChain()

  const [batches, setBatches] = useState<BatchState[]>([])
  const [running, setRunning] = useState(false)
  const snapshot = useRef<{ runId: string; label: string; groups: Groups } | null>(null)

  const patch = useCallback((token: TokenSymbol, change: Partial<BatchState>) => {
    setBatches((prev) => prev.map((b) => (b.token === token ? { ...b, ...change } : b)))
  }, [])

  const runBatch = useCallback(
    async (token: TokenSymbol) => {
      const snap = snapshot.current
      if (!snap || !publicClient || !address) return
      const items = snap.groups[token]
      const total = sumRaw(items)
      const meta = TOKENS[token]

      try {
        patch(token, { status: 'approving', error: undefined })

        const allowance = await publicClient.readContract({
          address: meta.address,
          abi: erc20Abi,
          functionName: 'allowance',
          args: [address, DISPERSER_ADDRESS],
        })

        if (allowance < total) {
          const approveHash = await writeContractAsync({
            address: meta.address,
            abi: erc20Abi,
            functionName: 'approve',
            args: [DISPERSER_ADDRESS, total],
            chainId: CHAIN_ID,
          })
          patch(token, { approveHash })
          const approveReceipt = await publicClient.waitForTransactionReceipt({ hash: approveHash })
          if (approveReceipt.status !== 'success') throw new Error('Approve thất bại')
        }

        patch(token, { status: 'paying' })

        const { request } = await publicClient.simulateContract({
          account: address,
          address: DISPERSER_ADDRESS,
          abi: disperserAbi,
          functionName: 'disperse',
          args: [meta.address, items.map((i) => i.address), items.map((i) => i.raw), referenceToBytes32(snap.label)],
        })

        const txHash = await writeContractAsync({ ...request, chainId: CHAIN_ID })
        patch(token, { txHash })
        const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash })
        if (receipt.status !== 'success')
          throw new Error('Giao dịch bị hoàn tác. Không có khoản nào của loại tiền này được trả.')

        patch(token, { status: 'done', gasUsed: receipt.gasUsed })
        onBatchPaid(snap.runId, snap.label, {
          token,
          txHash,
          count: items.length,
          total: total.toString(),
          gasUsed: receipt.gasUsed.toString(),
          recipients: items.map((i) => ({ name: i.row.name.trim(), address: i.address, amount: i.raw.toString() })),
        })
      } catch (error) {
        patch(token, {
          status: 'failed',
          error: isUserRejection(error) ? 'Bạn đã hủy giao dịch. Chưa có khoản nào được trả.' : describeError(error),
        })
      }
    },
    [address, onBatchPaid, patch, publicClient, writeContractAsync],
  )

  const runTokens = useCallback(
    async (tokens: TokenSymbol[]) => {
      setRunning(true)
      try {
        if (chainId !== CHAIN_ID) await switchChainAsync({ chainId: CHAIN_ID })
        for (const token of tokens) {
          await runBatch(token)
        }
      } catch (error) {
        tokens.forEach((t) => patch(t, { status: 'failed', error: describeError(error) }))
      } finally {
        setRunning(false)
        onSettled()
      }
    },
    [chainId, onSettled, patch, runBatch, switchChainAsync],
  )

  const start = useCallback(
    async (groups: Groups, label: string) => {
      const tokens = (Object.keys(groups) as TokenSymbol[]).filter((t) => groups[t].length > 0)
      if (tokens.length === 0) return
      snapshot.current = { runId: newRowId(), label, groups }
      setBatches(tokens.map((t) => ({ token: t, status: 'waiting', count: groups[t].length, total: sumRaw(groups[t]) })))
      await runTokens(tokens)
    },
    [runTokens],
  )

  const retryFailed = useCallback(async () => {
    const failed = batches.filter((b) => b.status === 'failed').map((b) => b.token)
    if (failed.length === 0) return
    await runTokens(failed)
  }, [batches, runTokens])

  const reset = useCallback(() => {
    snapshot.current = null
    setBatches([])
  }, [])

  return { batches, running, start, retryFailed, reset }
}
