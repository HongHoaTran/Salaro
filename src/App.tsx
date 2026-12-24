import { useCallback, useMemo, useState } from 'react'
import { useAccount } from 'wagmi'
import { Header } from '@/components/Header'
import { BalanceCards } from '@/components/BalanceCards'
import { PayrollTable } from '@/components/PayrollTable'
import { PayPanel } from '@/components/PayPanel'
import { History } from '@/components/History'
import { EmployeePage } from '@/components/EmployeePage'
import { useTokenData } from '@/hooks/useTokenData'
import { useHistory } from '@/hooks/useHistory'
import { usePayrollRun } from '@/hooks/usePayrollRun'
import { emptyRow, groupByToken, hasErrors, isRowBlank, validateRows, type PayrollRow } from '@/lib/payroll'

type Tab = 'pay' | 'history' | 'employee'

export default function App() {
  const { address } = useAccount()
  const [tab, setTab] = useState<Tab>('pay')
  const [rows, setRows] = useState<PayrollRow[]>(() => [emptyRow(), emptyRow()])
  const [label, setLabel] = useState('')

  const { data, isLoading, refetch } = useTokenData()
  const { records, addBatch } = useHistory(address)
  const onSettled = useCallback(() => void refetch(), [refetch])
  const run = usePayrollRun({ onBatchPaid: addBatch, onSettled })

  const issues = useMemo(() => validateRows(rows), [rows])
  const groups = useMemo(() => groupByToken(rows), [rows])
  const locked = run.running || run.batches.length > 0
  const blankCount = rows.filter(isRowBlank).length

  const handleReset = () => {
    if (run.batches.some((b) => b.status === 'done')) {
      setRows([emptyRow(), emptyRow()])
      setLabel('')
    }
    run.reset()
  }

  return (
    <div className="mx-auto min-h-dvh max-w-4xl px-4 pb-24 pt-6 sm:px-6 sm:pt-8">
      <Header />
      <div className="gold-rule mt-5" aria-hidden />

      <main className="mt-6 flex flex-col gap-4">
        <BalanceCards data={data} loading={isLoading} />

        <div role="tablist" aria-label="Điều hướng" className="inline-flex self-start rounded-2xl p-1 card">
          {([['pay', 'Trả lương'], ['history', 'Lịch sử'], ['employee', 'Nhân viên']] as const).map(([id, text]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className="min-h-11 rounded-xl px-5 text-sm font-semibold transition-colors"
              style={{ background: tab === id ? 'var(--accent)' : 'transparent', color: tab === id ? 'var(--on-accent)' : 'var(--ink-2)' }}
            >
              {text}
            </button>
          ))}
        </div>

        {tab === 'pay' ? (
          <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr] lg:items-start">
            <PayrollTable rows={rows} setRows={setRows} issues={issues} disabled={locked} />
            <div className="lg:sticky lg:top-6">
              <PayPanel
                groups={groups}
                data={data}
                label={label}
                setLabel={setLabel}
                hasErrors={hasErrors(issues)}
                blankCount={blankCount}
                batches={run.batches}
                running={run.running}
                onPay={() => void run.start(groups, label.trim())}
                onRetry={() => void run.retryFailed()}
                onReset={handleReset}
              />
            </div>
          </div>
        ) : tab === 'history' ? (
          <History records={records} />
        ) : (
          <EmployeePage data={data} refetchBalances={onSettled} />
        )}
      </main>
    </div>
  )
}
