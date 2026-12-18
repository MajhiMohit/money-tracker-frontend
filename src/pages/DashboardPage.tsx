import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Plus,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { api, ApiClientError } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { formatDateDisplay, formatINR } from '../lib/format'
import { getLastUsedAccountId, setLastUsedAccountId, todayIST } from '../lib/lastUsedAccount'
import { quickExpenseSchema, type QuickExpenseFormValues } from '../lib/validation'
import { EmptyState, ErrorState, LoadingState } from '../components/StatusStates'

export function DashboardPage() {
  const { user, refreshUser } = useAuth()
  const qc = useQueryClient()
  const [expenseError, setExpenseError] = useState<string | null>(null)
  const [expenseSuccess, setExpenseSuccess] = useState<string | null>(null)

  const query = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.dashboard.get(),
  })

  const categoriesQuery = useQuery({
    queryKey: ['categories', 'EXPENSE'],
    queryFn: () => api.categories.list('EXPENSE'),
  })

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<QuickExpenseFormValues>({
    resolver: zodResolver(quickExpenseSchema),
    defaultValues: {
      amount: undefined as unknown as number,
      txnDate: todayIST(),
      accountId: '',
      categoryId: '',
      notes: '',
    },
  })

  const activeAccounts = query.data?.accounts || []
  const expenseCategories = categoriesQuery.data || []

  useEffect(() => {
    if (activeAccounts.length === 0) return
    const lastId = getLastUsedAccountId()
    const defaultAccountId = activeAccounts.some((a) => a.id === lastId)
      ? lastId
      : activeAccounts[0].id
    const defaultCategoryId = expenseCategories[0]?.id || ''
    reset((prev) => ({
      amount: prev.amount,
      txnDate: prev.txnDate || todayIST(),
      accountId:
        prev.accountId && activeAccounts.some((a) => a.id === prev.accountId)
          ? prev.accountId
          : defaultAccountId,
      categoryId: prev.categoryId || defaultCategoryId,
      notes: prev.notes || '',
    }))
  }, [activeAccounts, expenseCategories, reset])

  const selectedAccountId = watch('accountId')
  const enteredAmount = watch('amount')
  const selectedAccount = activeAccounts.find((a) => a.id === selectedAccountId)
  const numericAmount = Number(enteredAmount) || 0
  const projectedBalance = selectedAccount ? selectedAccount.currentBalance - numericAmount : 0
  const willGoNegative = Boolean(selectedAccount && numericAmount > 0 && projectedBalance < 0)

  const onQuickExpenseSubmit = async (values: QuickExpenseFormValues) => {
    setExpenseError(null)
    setExpenseSuccess(null)
    try {
      await api.transactions.create({
        type: 'EXPENSE',
        amount: Number(values.amount),
        txnDate: values.txnDate,
        accountId: values.accountId,
        categoryId: values.categoryId,
        notes: values.notes?.trim() || null,
      })
      setLastUsedAccountId(values.accountId)
      reset({
        amount: undefined as unknown as number,
        txnDate: values.txnDate,
        accountId: values.accountId,
        categoryId: values.categoryId,
        notes: '',
      })
      setExpenseSuccess(`Saved expense of ${formatINR(values.amount)}.`)
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
        qc.invalidateQueries({ queryKey: ['accounts'] }),
        qc.invalidateQueries({ queryKey: ['transactions'] }),
        qc.invalidateQueries({ queryKey: ['reports'] }),
        qc.invalidateQueries({ queryKey: ['calendar'] }),
      ])
    } catch (err) {
      setExpenseError(err instanceof ApiClientError ? err.message : 'Failed to save expense')
    }
  }

  const handleLoadDemo = async () => {
    await api.demo.load()
    await refreshUser()
    await qc.invalidateQueries()
  }

  if (query.isLoading) return <LoadingState label="Loading dashboard..." />
  if (query.isError) return <ErrorState message="Failed to load dashboard." onRetry={() => query.refetch()} />

  const d = query.data!
  const isEmptyWorkspace = d.accounts.length === 0 && d.recentTransactions.length === 0
  const negativeAccounts = d.accounts.filter((a) => a.currentBalance < 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Overview for {new Date(d.year, d.month - 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' })}
          </p>
        </div>
        {isEmptyWorkspace && (
          <button
            type="button"
            onClick={handleLoadDemo}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white px-3.5 py-2 text-xs font-semibold shadow-sm"
          >
            <Sparkles className="h-4 w-4" />
            Load Demo Data
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <KpiCard
          title="Total Balance"
          value={formatINR(d.totalBalance)}
          subtitle="Active banks, cash & wallets"
          icon={<Wallet className="h-4 w-4 text-emerald-600" />}
          accent="emerald"
        />
        <KpiCard
          title="Month Income"
          value={formatINR(d.monthIncome)}
          subtitle="Earned this month"
          icon={<ArrowDownLeft className="h-4 w-4 text-emerald-600" />}
        />
        <KpiCard
          title="Month Expenses"
          value={formatINR(d.monthExpense)}
          subtitle="Spent this month"
          icon={<ArrowUpRight className="h-4 w-4 text-rose-600" />}
        />
        <KpiCard
          title="Month Savings"
          value={formatINR(d.monthSavings)}
          subtitle="Income minus expenses"
          icon={<TrendingUp className="h-4 w-4 text-indigo-600" />}
        />
        <KpiCard
          title="Total to Receive"
          value={formatINR(d.totalToReceive)}
          subtitle="Owed to you"
          icon={<ArrowDownLeft className="h-4 w-4 text-sky-600" />}
        />
        <KpiCard
          title="Total I Owe"
          value={formatINR(d.totalIOwe)}
          subtitle="Payable loans"
          icon={<ArrowUpRight className="h-4 w-4 text-amber-600" />}
        />
      </div>

      {negativeAccounts.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            Balance is below zero in:{' '}
            {negativeAccounts.map((a) => `${a.name} (${formatINR(a.currentBalance)})`).join(', ')}
          </span>
        </div>
      )}

      {/* Quick Daily Add Expense Form */}
      {d.accounts.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Add Expense</h2>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Subtracts directly from the selected account balance
            </span>
          </div>

          {expenseError && (
            <div
              role="alert"
              className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              {expenseError}
            </div>
          )}

          {expenseSuccess && (
            <div
              role="status"
              className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
            >
              {expenseSuccess}
            </div>
          )}

          {willGoNegative && (
            <div
              role="status"
              className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
            >
              {user?.blockNegativeBalance &&
              (selectedAccount?.type === 'BANK' || selectedAccount?.type === 'CASH')
                ? `Blocked: balance cannot go below zero in ${selectedAccount.name} (projected: ${formatINR(projectedBalance)}).`
                : `Warning: balance is below zero after this expense (${formatINR(projectedBalance)}).`}
            </div>
          )}

          <form
            onSubmit={handleSubmit(onQuickExpenseSubmit)}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-start"
          >
            <div>
              <label htmlFor="dash-exp-amount" className="block text-[11px] font-medium text-slate-500 mb-1">
                Amount (₹)
              </label>
              <input
                id="dash-exp-amount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                {...register('amount')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-medium"
              />
              {errors.amount && <p className="mt-1 text-[11px] text-rose-600">{errors.amount.message}</p>}
            </div>

            <div>
              <label htmlFor="dash-exp-date" className="block text-[11px] font-medium text-slate-500 mb-1">
                Date
              </label>
              <input
                id="dash-exp-date"
                type="date"
                {...register('txnDate')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              {errors.txnDate && <p className="mt-1 text-[11px] text-rose-600">{errors.txnDate.message}</p>}
            </div>

            <div>
              <label htmlFor="dash-exp-account" className="block text-[11px] font-medium text-slate-500 mb-1">
                Account
              </label>
              <select
                id="dash-exp-account"
                {...register('accountId')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="">Select account...</option>
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatINR(a.currentBalance)})
                  </option>
                ))}
              </select>
              {errors.accountId && <p className="mt-1 text-[11px] text-rose-600">{errors.accountId.message}</p>}
            </div>

            <div>
              <label htmlFor="dash-exp-category" className="block text-[11px] font-medium text-slate-500 mb-1">
                Category
              </label>
              <select
                id="dash-exp-category"
                {...register('categoryId')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="">Select category...</option>
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.categoryId && <p className="mt-1 text-[11px] text-rose-600">{errors.categoryId.message}</p>}
            </div>

            <div>
              <label htmlFor="dash-exp-notes" className="block text-[11px] font-medium text-slate-500 mb-1">
                Note (optional)
              </label>
              <input
                id="dash-exp-notes"
                type="text"
                placeholder="Coffee, groceries..."
                {...register('notes')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:pt-5">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {isSubmitting ? 'Saving...' : 'Add Expense'}
              </button>
            </div>
          </form>
        </section>
      )}

      {isEmptyWorkspace ? (
        <EmptyState
          title="Your workspace is ready"
          description="Add your first bank, cash, or wallet account manually—or load sample demo data to explore all features."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                to="/accounts"
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold"
              >
                Add Account
              </Link>
              <button
                type="button"
                onClick={handleLoadDemo}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
              >
                Load Demo Data
              </button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Transactions */}
          <section className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recent Transactions</h2>
              <Link to="/transactions" className="text-xs font-medium text-emerald-600 hover:underline">
                View all
              </Link>
            </div>
            {d.recentTransactions.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No transactions recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {d.recentTransactions.map((t) => {
                  const isIn = t.type === 'INCOME' || t.type === 'BORROW' || t.type === 'REPAYMENT_RECEIVED'
                  const isOut = t.type === 'EXPENSE' || t.type === 'LEND' || t.type === 'REPAYMENT_PAID'
                  return (
                    <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold truncate">
                            {t.notes || t.categoryName || t.personName || t.type}
                          </span>
                          {t.isDemo && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                              DEMO
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatDateDisplay(t.txnDate)} · {t.accountName}
                          {t.toAccountName ? ` → ${t.toAccountName}` : ''} · {t.type.replace('_', ' ')}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-semibold whitespace-nowrap ${
                          isIn
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : isOut
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {isIn ? '+' : isOut ? '-' : ''}
                        {formatINR(t.amount)}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* Overdue & Upcoming Payments */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Overdue &amp; Upcoming</h2>
              <Link to="/reminders" className="text-xs font-medium text-emerald-600 hover:underline">
                Manage
              </Link>
            </div>

            {d.overduePayments.length === 0 && d.upcomingPayments.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No overdue or upcoming bills/repayments.</p>
            ) : (
              <div className="space-y-3">
                {d.overduePayments.map((item) => (
                  <div
                    key={`${item.sourceType}-${item.id}`}
                    className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-3 flex items-start justify-between gap-2"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-rose-900 dark:text-rose-200 truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-rose-700 dark:text-rose-300">
                          Overdue · Due {formatDateDisplay(item.dueDate)}
                        </p>
                      </div>
                    </div>
                    {item.amount != null && (
                      <span className="text-xs font-bold text-rose-700 dark:text-rose-300 whitespace-nowrap">
                        {formatINR(item.amount)}
                      </span>
                    )}
                  </div>
                ))}

                {d.upcomingPayments.map((item) => (
                  <div
                    key={`${item.sourceType}-${item.id}`}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-start justify-between gap-2"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <Clock className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{item.title}</p>
                        <p className="text-[11px] text-slate-500">Due {formatDateDisplay(item.dueDate)}</p>
                      </div>
                    </div>
                    {item.amount != null && (
                      <span className="text-xs font-semibold whitespace-nowrap">
                        {formatINR(item.amount)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

function KpiCard({
  title,
  value,
  subtitle,
  icon,
  accent,
}: {
  title: string
  value: string
  subtitle: string
  icon: React.ReactNode
  accent?: 'emerald'
}) {
  return (
    <div
      className={`rounded-2xl border p-4 space-y-2 ${
        accent === 'emerald'
          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="font-medium">{title}</span>
        {icon}
      </div>
      <div className="text-lg font-bold tracking-tight">{value}</div>
      <div className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</div>
    </div>
  )
}
