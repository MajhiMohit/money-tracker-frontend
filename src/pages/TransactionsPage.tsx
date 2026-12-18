import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { Edit3, Plus, Trash2 } from 'lucide-react'
import { api } from '../lib/api'
import { formatDateDisplay, formatINR } from '../lib/format'
import { groupTransactionsByDate, type LedgerTransaction } from '../lib/ledger'
import { TransactionFormModal } from '../components/TransactionFormModal'
import { EmptyState, ErrorState, LoadingState } from '../components/StatusStates'

export function TransactionsPage() {
  const qc = useQueryClient()
  const [searchParams] = useSearchParams()
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [accountId, setAccountId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [type, setType] = useState('')
  const [q, setQ] = useState(searchParams.get('q') || '')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingTxn, setEditingTxn] = useState<LedgerTransaction | null>(null)

  const accountsQuery = useQuery({
    queryKey: ['accounts', 'all'],
    queryFn: () => api.accounts.list(true),
  })
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.categories.list(),
  })

  const txnsQuery = useQuery({
    queryKey: ['transactions', { fromDate, toDate, accountId, categoryId, type, q }],
    queryFn: () =>
      api.transactions.list({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        accountId: accountId || undefined,
        categoryId: categoryId || undefined,
        type: type || undefined,
        q: q || undefined,
        size: 200,
      }),
  })

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this transaction? Balances and reports will update automatically.')) {
      return
    }
    await api.transactions.delete(id)
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['transactions'] }),
      qc.invalidateQueries({ queryKey: ['accounts'] }),
      qc.invalidateQueries({ queryKey: ['dashboard'] }),
      qc.invalidateQueries({ queryKey: ['people'] }),
      qc.invalidateQueries({ queryKey: ['loans-summary'] }),
      qc.invalidateQueries({ queryKey: ['reports'] }),
    ])
  }

  const groups = groupTransactionsByDate(txnsQuery.data?.content || [])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Transactions &amp; Daily Ledger</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Grouped by date with daily income, expense, and net cash flow subtotals
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingTxn(null)
            setModalOpen(true)
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          Add Transaction
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">From</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">To</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Account</label>
          <select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
          >
            <option value="">All accounts</option>
            {(accountsQuery.data?.accounts || []).map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Category</label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
          >
            <option value="">All categories</option>
            {(categoriesQuery.data || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.kind})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Type</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
          >
            <option value="">All types</option>
            <option value="INCOME">Income</option>
            <option value="EXPENSE">Expense</option>
            <option value="TRANSFER">Transfer</option>
            <option value="LEND">Lend</option>
            <option value="BORROW">Borrow</option>
            <option value="REPAYMENT_RECEIVED">Repayment Received</option>
            <option value="REPAYMENT_PAID">Repayment Paid</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Search</label>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Notes, person, UPI..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
          />
        </div>
      </div>

      {txnsQuery.isLoading ? (
        <LoadingState label="Loading ledger..." />
      ) : txnsQuery.isError ? (
        <ErrorState onRetry={() => txnsQuery.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState
          title="No matching transactions"
          description="Try clearing filters or add a new transaction to see your daily ledger."
        />
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <div
              key={group.date}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden"
            >
              <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold">{formatDateDisplay(group.date)}</span>
                <div className="flex flex-wrap items-center gap-4">
                  <span className="text-emerald-600 dark:text-emerald-400">
                    In: {formatINR(group.incomeTotal)}
                  </span>
                  <span className="text-rose-600 dark:text-rose-400">
                    Out: {formatINR(group.expenseTotal)}
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Net: {formatINR(group.netCashFlow)}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Running spent: {formatINR(group.runningTotalSpent)}
                  </span>
                </div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {group.transactions.map((t) => {
                  const isIn =
                    t.type === 'INCOME' || t.type === 'BORROW' || t.type === 'REPAYMENT_RECEIVED'
                  const isOut =
                    t.type === 'EXPENSE' || t.type === 'LEND' || t.type === 'REPAYMENT_PAID'
                  return (
                    <div
                      key={t.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {t.type.replace('_', ' ')}
                          </span>
                          <span className="text-sm font-semibold truncate">
                            {t.notes || t.categoryName || t.personName || t.type}
                          </span>
                          {t.isDemo && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                              DEMO
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {t.accountName}
                          {t.toAccountName ? ` → ${t.toAccountName}` : ''}
                          {t.categoryName ? ` · ${t.categoryName}` : ''}
                          {t.personName ? ` · ${t.personName}` : ''}
                          {t.paymentMethod ? ` · ${t.paymentMethod}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`text-sm font-bold ${
                            isIn
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : isOut
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {isIn ? '+' : isOut ? '-' : ''}
                          {formatINR(t.amount)}
                        </span>
                        <button
                          type="button"
                          aria-label="Edit transaction"
                          onClick={() => {
                            setEditingTxn(t)
                            setModalOpen(true)
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete transaction"
                          onClick={() => handleDelete(t.id)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <TransactionFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initialTransaction={editingTxn}
      />
    </div>
  )
}
