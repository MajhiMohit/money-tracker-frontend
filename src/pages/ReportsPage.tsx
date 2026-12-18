import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Download } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../lib/api'
import { formatINR } from '../lib/format'
import { ErrorState, LoadingState } from '../components/StatusStates'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export function ReportsPage() {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)

  const query = useQuery({
    queryKey: ['reports', year, month],
    queryFn: () => api.reports.monthly(year, month),
  })

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1)
    setYear(d.getFullYear())
    setMonth(d.getMonth() + 1)
  }

  if (query.isLoading) return <LoadingState label="Generating monthly report..." />
  if (query.isError) return <ErrorState onRetry={() => query.refetch()} />

  const r = query.data!

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Monthly Reports</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Calendar month {r.fromDate} to {r.toDate} · Transfers &amp; loans excluded from income/expense
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <select
            aria-label="Select month"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold"
          >
            {MONTHS.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>
          <input
            aria-label="Select year"
            type="number"
            value={year}
            min={2000}
            max={2100}
            onChange={(e) => setYear(Number(e.target.value) || now.getFullYear())}
            className="w-20 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold"
          />
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => api.export.xlsx(r.fromDate, r.toDate)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" />
            Export Month XLSX
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <SummaryCard
          label="Income"
          value={formatINR(r.totalIncome)}
          delta={r.comparison.incomeDelta}
          deltaLabel="vs prev month"
        />
        <SummaryCard
          label="Expenses"
          value={formatINR(r.totalExpense)}
          delta={r.comparison.expenseDelta}
          deltaLabel="vs prev month"
        />
        <SummaryCard
          label="Savings"
          value={formatINR(r.savings)}
          delta={r.comparison.savingsDelta}
          deltaLabel="vs prev month"
        />
        <SummaryCard label="Opening Balance" value={formatINR(r.totalOpeningBalance)} />
        <SummaryCard label="Closing Balance" value={formatINR(r.totalClosingBalance)} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold mb-4">6-Month Income vs Expense Trend</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={r.trend}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: number) => formatINR(val)} />
                <Legend />
                <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Expense" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold mb-4">Expense Breakdown by Category</h2>
          {r.expenseBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500 py-12 text-center">No expenses recorded in this month.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={r.expenseBreakdown}
                      dataKey="amount"
                      nameKey="categoryName"
                      innerRadius={45}
                      outerRadius={80}
                    >
                      {r.expenseBreakdown.map((item) => (
                        <Cell key={item.categoryId} fill={item.color || '#64748b'} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: number) => formatINR(val)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {r.expenseBreakdown.map((item) => (
                  <div key={item.categoryId} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color || '#64748b' }}
                      />
                      <span className="truncate">{item.categoryName}</span>
                    </div>
                    <span className="font-semibold ml-2">
                      {formatINR(item.amount)} ({item.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Per-Account Opening & Closing Balances */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 overflow-x-auto">
        <h2 className="text-sm font-semibold mb-3">Per-Account Opening &amp; Closing Balances</h2>
        <table className="w-full text-xs text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="py-2 pr-4">Account</th>
              <th className="py-2 pr-4">Type</th>
              <th className="py-2 pr-4 text-right">Opening Balance</th>
              <th className="py-2 pr-4 text-right">Month Net Change</th>
              <th className="py-2 text-right">Closing Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {r.accountBalances.map((acc) => (
              <tr key={acc.accountId}>
                <td className="py-2.5 pr-4 font-medium">{acc.accountName}</td>
                <td className="py-2.5 pr-4 text-slate-500">{acc.type}</td>
                <td className="py-2.5 pr-4 text-right">{formatINR(acc.openingBalance)}</td>
                <td className="py-2.5 pr-4 text-right">{formatINR(acc.monthNetChange)}</td>
                <td className="py-2.5 text-right font-bold">{formatINR(acc.closingBalance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}

function SummaryCard({
  label,
  value,
  delta,
  deltaLabel,
}: {
  label: string
  value: string
  delta?: number
  deltaLabel?: string
}) {
  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
      <p className="text-xs text-slate-500 font-medium">{label}</p>
      <p className="text-lg font-bold">{value}</p>
      {delta !== undefined && (
        <p className="text-[11px] text-slate-400">
          {delta >= 0 ? '+' : ''}
          {formatINR(delta)} {deltaLabel}
        </p>
      )}
    </div>
  )
}
