import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ChevronDown, ChevronUp, Plus, UserPlus } from 'lucide-react'
import { api } from '../lib/api'
import { formatDateDisplay, formatINR } from '../lib/format'
import type { TransactionType } from '../lib/ledger'
import { TransactionFormModal } from '../components/TransactionFormModal'
import { EmptyState, ErrorState, LoadingState } from '../components/StatusStates'

export function LoansPage() {
  const qc = useQueryClient()
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null)
  const [personModalOpen, setPersonModalOpen] = useState(false)
  const [personName, setPersonName] = useState('')
  const [personPhone, setPersonPhone] = useState('')
  const [personNotes, setPersonNotes] = useState('')

  const [txnModal, setTxnModal] = useState<{
    open: boolean
    type: TransactionType
    personId?: string
    loanId?: string
  }>({ open: false, type: 'LEND' })

  const summaryQuery = useQuery({
    queryKey: ['loans-summary'],
    queryFn: () => api.people.summary(),
  })

  const personLoansQuery = useQuery({
    queryKey: ['person-loans', selectedPersonId],
    queryFn: () => api.people.loans(selectedPersonId!),
    enabled: Boolean(selectedPersonId),
  })

  const handleCreatePerson = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!personName.trim()) return
    await api.people.create({
      name: personName.trim(),
      phone: personPhone.trim() || undefined,
      notes: personNotes.trim() || undefined,
    })
    setPersonName('')
    setPersonPhone('')
    setPersonNotes('')
    setPersonModalOpen(false)
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['loans-summary'] }),
      qc.invalidateQueries({ queryKey: ['people'] }),
    ])
  }

  if (summaryQuery.isLoading) return <LoadingState label="Loading loans & people..." />
  if (summaryQuery.isError) return <ErrorState onRetry={() => summaryQuery.refetch()} />

  const s = summaryQuery.data!
  const owedToMePeople = s.people.filter((p) => p.receivableOutstanding > 0 || p.totalLent > 0)
  const iOwePeople = s.people.filter((p) => p.payableOutstanding > 0 || p.totalBorrowed > 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Loans &amp; People</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track money lent (owed to you) separately from money borrowed (you owe)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPersonModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <UserPlus className="h-4 w-4" />
            Add Person
          </button>
          <button
            type="button"
            onClick={() => setTxnModal({ open: true, type: 'LEND' })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            Lend / Borrow
          </button>
        </div>
      </div>

      {/* Summary Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4">
          <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">Owed to Me (Receivable)</p>
          <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
            {formatINR(s.totalToReceive)}
          </p>
        </div>
        <div className="rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 p-4">
          <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">I Owe (Payable)</p>
          <p className="text-2xl font-bold text-rose-700 dark:text-rose-300 mt-1">
            {formatINR(s.totalIOwe)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 font-medium">Net Position</p>
          <p className="text-2xl font-bold mt-1">{formatINR(s.netPosition)}</p>
          {s.overdueLoansCount > 0 && (
            <p className="text-xs text-rose-600 mt-1 font-medium">
              {s.overdueLoansCount} overdue loan(s)
            </p>
          )}
        </div>
      </div>

      {s.people.length === 0 ? (
        <EmptyState
          title="No people or loans yet"
          description="Add a person or record a Lend/Borrow transaction to track partial repayments and due dates."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Owed to Me */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
              Owed to Me (Receivables)
            </h2>
            {owedToMePeople.length === 0 ? (
              <p className="text-xs text-slate-500">Nobody owes you money right now.</p>
            ) : (
              <div className="space-y-3">
                {owedToMePeople.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{p.name}</span>
                          {p.overdueCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                              <AlertTriangle className="h-3 w-3" /> Overdue
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          Lent {formatINR(p.totalLent)} · Received {formatINR(p.totalRepaidToMe)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {formatINR(p.receivableOutstanding)}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          {p.receivableOutstanding > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setTxnModal({
                                  open: true,
                                  type: 'REPAYMENT_RECEIVED',
                                  personId: p.id,
                                })
                              }
                              className="text-xs font-semibold text-emerald-600 hover:underline"
                            >
                              Record Repayment
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedPersonId(selectedPersonId === p.id ? null : p.id)
                            }
                            className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 inline-flex items-center"
                          >
                            History
                            {selectedPersonId === p.id ? (
                              <ChevronUp className="h-3.5 w-3.5 ml-0.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 ml-0.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* I Owe */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h2 className="text-sm font-bold text-rose-700 dark:text-rose-400">I Owe (Payables)</h2>
            {iOwePeople.length === 0 ? (
              <p className="text-xs text-slate-500">You do not owe anyone right now.</p>
            ) : (
              <div className="space-y-3">
                {iOwePeople.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-sm">{p.name}</span>
                        <p className="text-xs text-slate-500">
                          Borrowed {formatINR(p.totalBorrowed)} · Paid {formatINR(p.totalRepaidByMe)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-rose-600 dark:text-rose-400">
                          {formatINR(p.payableOutstanding)}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          {p.payableOutstanding > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setTxnModal({
                                  open: true,
                                  type: 'REPAYMENT_PAID',
                                  personId: p.id,
                                })
                              }
                              className="text-xs font-semibold text-rose-600 hover:underline"
                            >
                              Repay
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedPersonId(selectedPersonId === p.id ? null : p.id)
                            }
                            className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 inline-flex items-center"
                          >
                            History
                            {selectedPersonId === p.id ? (
                              <ChevronUp className="h-3.5 w-3.5 ml-0.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 ml-0.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Selected Person Timeline */}
      {selectedPersonId && personLoansQuery.data && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">
              History Timeline — {personLoansQuery.data.person.name}
            </h2>
            <button
              type="button"
              onClick={() => setSelectedPersonId(null)}
              className="text-xs text-slate-500 hover:underline"
            >
              Close
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {personLoansQuery.data.timeline.map((t) => (
              <div key={t.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold">{t.type.replace('_', ' ')}</span>
                  <span className="text-slate-500 ml-2">
                    {formatDateDisplay(t.txnDate)} · {t.accountName}
                    {t.dueDate ? ` · Due ${formatDateDisplay(t.dueDate)}` : ''}
                  </span>
                  {t.notes && <p className="text-slate-500 mt-0.5">{t.notes}</p>}
                </div>
                <span className="font-bold">{formatINR(t.amount)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {personModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleCreatePerson}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <h2 className="text-base font-semibold">Add Person</h2>
            <div>
              <label htmlFor="p-name" className="block text-xs font-medium mb-1">
                Name
              </label>
              <input
                id="p-name"
                required
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="p-phone" className="block text-xs font-medium mb-1">
                Phone (optional)
              </label>
              <input
                id="p-phone"
                value={personPhone}
                onChange={(e) => setPersonPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="p-notes" className="block text-xs font-medium mb-1">
                Notes (optional)
              </label>
              <input
                id="p-notes"
                value={personNotes}
                onChange={(e) => setPersonNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPersonModalOpen(false)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold"
              >
                Save Person
              </button>
            </div>
          </form>
        </div>
      )}

      <TransactionFormModal
        open={txnModal.open}
        onClose={() => setTxnModal((m) => ({ ...m, open: false }))}
        defaultType={txnModal.type}
        defaultPersonId={txnModal.personId}
        defaultLoanId={txnModal.loanId}
      />
    </div>
  )
}
