import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Calendar as CalendarIcon, CheckCircle2, Play, Plus, Repeat, Trash2 } from 'lucide-react'
import { api } from '../lib/api'
import { formatDateDisplay, formatINR } from '../lib/format'
import { ErrorState, LoadingState } from '../components/StatusStates'

export function RemindersPage() {
  const qc = useQueryClient()
  const now = new Date()
  const [calYear, setCalYear] = useState(now.getFullYear())
  const [calMonth, setCalMonth] = useState(now.getMonth() + 1)

  const [remTitle, setRemTitle] = useState('')
  const [remKind, setRemKind] = useState<'BILL' | 'REPAYMENT' | 'OTHER'>('BILL')
  const [remAmount, setRemAmount] = useState('')
  const [remDueDate, setRemDueDate] = useState(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now)
  )

  const [recTitle, setRecTitle] = useState('')
  const [recType, setRecType] = useState<'EXPENSE' | 'INCOME'>('EXPENSE')
  const [recAmount, setRecAmount] = useState('')
  const [recDay, setRecDay] = useState(1)
  const [recAccountId, setRecAccountId] = useState('')
  const [recCategoryId, setRecCategoryId] = useState('')
  const [runMsg, setRunMsg] = useState<string | null>(null)

  const remindersQuery = useQuery({
    queryKey: ['reminders'],
    queryFn: () => api.reminders.list('all'),
  })
  const recurringQuery = useQuery({
    queryKey: ['recurring-rules'],
    queryFn: () => api.recurring.list(),
  })
  const accountsQuery = useQuery({
    queryKey: ['accounts', 'active'],
    queryFn: () => api.accounts.list(false),
  })
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.categories.list(),
  })
  const calendarQuery = useQuery({
    queryKey: ['calendar', calYear, calMonth],
    queryFn: () => api.calendar.get(calYear, calMonth),
  })

  const createReminder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!remTitle.trim()) return
    await api.reminders.create({
      title: remTitle.trim(),
      kind: remKind,
      amount: remAmount ? Number(remAmount) : null,
      dueDate: remDueDate,
    })
    setRemTitle('')
    setRemAmount('')
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['reminders'] }),
      qc.invalidateQueries({ queryKey: ['dashboard'] }),
      qc.invalidateQueries({ queryKey: ['calendar'] }),
    ])
  }

  const createRecurring = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!recTitle.trim() || !recAmount || !recAccountId || !recCategoryId) return
    await api.recurring.create({
      title: recTitle.trim(),
      type: recType,
      amount: Number(recAmount),
      dayOfMonth: Number(recDay),
      startDate: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now),
      accountId: recAccountId,
      categoryId: recCategoryId,
    })
    setRecTitle('')
    setRecAmount('')
    await qc.invalidateQueries({ queryKey: ['recurring-rules'] })
  }

  const handleRunRecurring = async () => {
    const res = await api.recurring.runNow()
    setRunMsg(`Generated ${res.generatedCount} due recurring transaction(s).`)
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['transactions'] }),
      qc.invalidateQueries({ queryKey: ['accounts'] }),
      qc.invalidateQueries({ queryKey: ['dashboard'] }),
      qc.invalidateQueries({ queryKey: ['calendar'] }),
    ])
  }

  if (remindersQuery.isLoading || recurringQuery.isLoading) {
    return <LoadingState label="Loading reminders & calendar..." />
  }
  if (remindersQuery.isError || recurringQuery.isError) {
    return <ErrorState onRetry={() => remindersQuery.refetch()} />
  }

  const filteredCats = (categoriesQuery.data || []).filter((c) => c.kind === recType)
  const daysInMonth = new Date(calYear, calMonth, 0).getDate()
  const firstDayOffset = new Date(calYear, calMonth - 1, 1).getDay()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Reminders, Recurring &amp; Calendar</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track upcoming bills, monthly rules (days 29–31 clamp to month-end), and calendar dates
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunRecurring}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-semibold"
        >
          <Play className="h-3.5 w-3.5" />
          Run Due Recurring Rules
        </button>
      </div>

      {runMsg && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
          {runMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Reminders */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h2 className="text-sm font-semibold">Bill &amp; Repayment Reminders</h2>
          <form onSubmit={createReminder} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              required
              placeholder="Reminder title..."
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            />
            <select
              value={remKind}
              onChange={(e) => setRemKind(e.target.value as 'BILL' | 'REPAYMENT' | 'OTHER')}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            >
              <option value="BILL">Bill</option>
              <option value="REPAYMENT">Repayment</option>
              <option value="OTHER">Other</option>
            </select>
            <input
              type="number"
              step="0.01"
              min="0.01"
              placeholder="Amount (optional ₹)"
              value={remAmount}
              onChange={(e) => setRemAmount(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            />
            <div className="flex gap-2">
              <input
                type="date"
                required
                value={remDueDate}
                onChange={(e) => setRemDueDate(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(remindersQuery.data || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No reminders yet.</p>
            ) : (
              (remindersQuery.data || []).map((r) => (
                <div key={r.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`font-semibold ${r.completed ? 'line-through text-slate-400' : ''}`}>
                        {r.title}
                      </span>
                      {r.overdue && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                          OVERDUE
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {r.kind} · Due {formatDateDisplay(r.dueDate)}
                      {r.amount != null ? ` · ${formatINR(r.amount)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Toggle completed"
                      onClick={async () => {
                        await api.reminders.complete(r.id, !r.completed)
                        await Promise.all([
                          qc.invalidateQueries({ queryKey: ['reminders'] }),
                          qc.invalidateQueries({ queryKey: ['dashboard'] }),
                        ])
                      }}
                      className={`p-1.5 rounded-lg ${
                        r.completed ? 'text-emerald-600' : 'text-slate-400 hover:text-emerald-600'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete reminder"
                      onClick={async () => {
                        await api.reminders.delete(r.id)
                        await qc.invalidateQueries({ queryKey: ['reminders'] })
                      }}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Recurring Monthly Rules */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Repeat className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold">Recurring Monthly Rules</h2>
          </div>

          <form onSubmit={createRecurring} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              required
              placeholder="Rule title (e.g. House Rent)"
              value={recTitle}
              onChange={(e) => setRecTitle(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            />
            <select
              value={recType}
              onChange={(e) => {
                setRecType(e.target.value as 'EXPENSE' | 'INCOME')
                setRecCategoryId('')
              }}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            >
              <option value="EXPENSE">Monthly Expense</option>
              <option value="INCOME">Monthly Income</option>
            </select>
            <input
              required
              type="number"
              step="0.01"
              min="0.01"
              placeholder="Amount (₹)"
              value={recAmount}
              onChange={(e) => setRecAmount(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            />
            <input
              required
              type="number"
              min={1}
              max={31}
              value={recDay}
              onChange={(e) => setRecDay(Number(e.target.value))}
              title="Day of month (1-31)"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            />
            <select
              required
              value={recAccountId}
              onChange={(e) => setRecAccountId(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            >
              <option value="">Select account...</option>
              {(accountsQuery.data?.accounts || []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <select
                required
                value={recCategoryId}
                onChange={(e) => setRecCategoryId(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
              >
                <option value="">Select category...</option>
                {filteredCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold"
              >
                Add
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(recurringQuery.data || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No recurring rules configured.</p>
            ) : (
              (recurringQuery.data || []).map((rule) => (
                <div key={rule.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold">{rule.title}</span>
                    <p className="text-[11px] text-slate-500">
                      Day {rule.dayOfMonth} · {rule.type} · {formatINR(rule.amount)} · {rule.accountName}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await api.recurring.toggle(rule.id, !rule.active)
                        await qc.invalidateQueries({ queryKey: ['recurring-rules'] })
                      }}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                        rule.active
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                      }`}
                    >
                      {rule.active ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      aria-label="Delete recurring rule"
                      onClick={async () => {
                        await api.recurring.delete(rule.id)
                        await qc.invalidateQueries({ queryKey: ['recurring-rules'] })
                      }}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Calendar View */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold">
              Monthly Calendar —{' '}
              {new Date(calYear, calMonth - 1).toLocaleString('en-IN', {
                month: 'long',
                year: 'numeric',
              })}
            </h2>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                const d = new Date(calYear, calMonth - 2, 1)
                setCalYear(d.getFullYear())
                setCalMonth(d.getMonth() + 1)
              }}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-xs"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => {
                const d = new Date(calYear, calMonth, 1)
                setCalYear(d.getFullYear())
                setCalMonth(d.getMonth() + 1)
              }}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-xs"
            >
              Next
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-[11px]">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="text-center font-semibold text-slate-500 py-1">
              {d}
            </div>
          ))}
          {Array.from({ length: firstDayOffset }).map((_, i) => (
            <div key={`empty-${i}`} className="min-h-[68px] rounded-lg bg-slate-50/50 dark:bg-slate-950/30" />
          ))}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const day = idx + 1
            const iso = `${calYear}-${String(calMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`
            const dayTxns = (calendarQuery.data?.transactions || []).filter((t) => t.txnDate === iso)
            const dayRems = (calendarQuery.data?.reminders || []).filter((r) => r.dueDate === iso)
            const dayLoans = (calendarQuery.data?.dueLoans || []).filter((l) => l.dueDate === iso)
            return (
              <div
                key={iso}
                className="min-h-[68px] rounded-lg border border-slate-200 dark:border-slate-800 p-1.5 space-y-1 overflow-hidden"
              >
                <div className="font-semibold text-slate-600 dark:text-slate-300">{day}</div>
                {dayTxns.length > 0 && (
                  <div className="rounded px-1 py-0.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 truncate">
                    {dayTxns.length} txn(s)
                  </div>
                )}
                {dayRems.map((r) => (
                  <div
                    key={r.id}
                    className="rounded px-1 py-0.5 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 truncate"
                  >
                    {r.title}
                  </div>
                ))}
                {dayLoans.map((l) => (
                  <div
                    key={l.id}
                    className="rounded px-1 py-0.5 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 truncate"
                  >
                    Due: {l.personName}
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
