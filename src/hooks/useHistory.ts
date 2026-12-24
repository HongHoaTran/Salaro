import { useCallback, useMemo, useState } from 'react'
import { loadHistory, saveHistory, type HistoryBatch, type HistoryRecord } from '@/lib/payroll'

/** Payroll history is stored in this browser only, per connected wallet. */
export function useHistory(payer: string | undefined) {
  const [updated, setUpdated] = useState<{ payer: string; records: HistoryRecord[] } | null>(null)

  const stored = useMemo<HistoryRecord[]>(() => (payer ? loadHistory(payer) : []), [payer])
  const records = payer && updated?.payer === payer ? updated.records : stored

  const addBatch = useCallback(
    (runId: string, label: string, batch: HistoryBatch) => {
      if (!payer) return
      const current = loadHistory(payer)
      const existing = current.find((r) => r.id === runId)
      const next: HistoryRecord[] = existing
        ? current.map((r) => (r.id === runId ? { ...r, batches: [...r.batches.filter((b) => b.token !== batch.token), batch] } : r))
        : [{ id: runId, payer, createdAt: Date.now(), label, batches: [batch] }, ...current]
      saveHistory(payer, next)
      setUpdated({ payer, records: next })
    },
    [payer],
  )

  return { records, addBatch }
}
