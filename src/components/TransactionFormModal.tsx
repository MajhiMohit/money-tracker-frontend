import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { api, ApiClientError } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { formatINR } from '../lib/format'
import { getLastUsedAccountId, setLastUsedAccountId, todayIST } from '../lib/lastUsedAccount'
import type { LedgerTransaction, TransactionType } from '../lib/ledger'
import { transactionSchema, type TransactionFormValues } from '../lib/validation'

const TXN_TYPE_OPTIONS: { value: TransactionType; label: string }[] = [
  { value: 'EXPENSE', label: 'Expense' },
  { value: 'INCOME', label: 'Income' },
  { value: 'TRANSFER', label: 'Transfer' },
  { value: 'LEND', label: 'Lend (Owed to me)' },
  { value: 'BORROW', label: 'Borrow (I owe)' },
  { value: 'REPAYMENT_RECEIVED', label: 'Repayment Received' },
  { value: 'REPAYMENT_PAID', label: 'Repayment Paid' },
]

interface TransactionFormModalProps {
  open: boolean
  onClose: () => void
  initialTransaction?: LedgerTransaction | null
  defaultType?: TransactionType
  defaultPersonId?: string
  defaultLoanId?: string
}

export function TransactionFormModal({
  open,
  onClose,
  initialTransaction,
  defaultType = 'EXPENSE',
  defaultPersonId,
  defaultLoanId,
}: TransactionFormModalProps) {
  const qc = useQueryClient()
  const { user } = useAuth()
  const [serverError, setServerError] = useState<string | null>(null)
  const [newPersonName, setNewPersonName] = useState('')
  const [addingPerson, setAddingPerson] = useState(false)

  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: () => api.accounts.list(false),
    enabled: open,
  })
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.categories.list(),
    enabled: open,
  })
  const peopleQuery = useQuery({
    queryKey: ['people'],
    queryFn: () => api.people.list(),
    enabled: open,
  })

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: defaultType,
      amount: undefined as unknown as number,
      txnDate: todayIST(),
      accountId: '',
      toAccountId: '',
      categoryId: '',
      personId: defaultPersonId || '',
      loanId: defaultLoanId || '',
      paymentMethod: '',
      notes: '',
      dueDate: '',
    },
  })

  const selectedType = watch('type')
  const selectedPersonId = watch('personId')
  const selectedAccountId = watch('accountId')
  const enteredAmount = watch('amount')

  const personLoansQuery = useQuery({
    queryKey: ['person-loans', selectedPersonId],
    queryFn: () => api.people.loans(selectedPersonId!),
    enabled:
      open &&
      Boolean(selectedPersonId) &&
      (selectedType === 'REPAYMENT_RECEIVED' || selectedType === 'REPAYMENT_PAID'),
  })

  useEffect(() => {
    if (!open) return
    setServerError(null)
    if (initialTransaction) {
      reset({
        type: initialTransaction.type,
        amount: initialTransaction.amount,
        txnDate: initialTransaction.txnDate,
        accountId: initialTransaction.accountId,
        toAccountId: initialTransaction.toAccountId || '',
        categoryId: initialTransaction.categoryId || '',
        personId: initialTransaction.personId || '',
        loanId: initialTransaction.loanId || '',
        paymentMethod: initialTransaction.paymentMethod || '',
        notes: initialTransaction.notes || '',
        dueDate: initialTransaction.dueDate || '',
      })
    } else {
      const activeAccounts = accountsQuery.data?.accounts || []
      const lastUsedId = getLastUsedAccountId()
      const defaultAccId = activeAccounts.some((a) => a.id === lastUsedId)
        ? lastUsedId
        : activeAccounts[0]?.id || ''
      const defaultCatId =
        defaultType === 'EXPENSE' || defaultType === 'INCOME'
          ? (categoriesQuery.data || []).find((c) => c.kind === defaultType)?.id || ''
          : ''
      reset({
        type: defaultType,
        amount: undefined as unknown as number,
        txnDate: todayIST(),
        accountId: defaultAccId,
        toAccountId: '',
        categoryId: defaultCatId,
        personId: defaultPersonId || '',
        loanId: defaultLoanId || '',
        paymentMethod: '',
        notes: '',
        dueDate: '',
      })
    }
  }, [
    open,
    initialTransaction,
    defaultType,
    defaultPersonId,
    defaultLoanId,
    reset,
    accountsQuery.data,
    categoriesQuery.data,
  ])

  if (!open) return null

  const accounts = accountsQuery.data?.accounts || []
  const filteredCategories = (categoriesQuery.data || []).filter((c) =>
    selectedType === 'INCOME' ? c.kind === 'INCOME' : c.kind === 'EXPENSE'
  )
  const people = peopleQuery.data || []

  const openLoansForRepayment =
    selectedType === 'REPAYMENT_RECEIVED'
      ? (personLoansQuery.data?.lentLoans || []).filter((l) => l.outstandingAmount > 0)
      : selectedType === 'REPAYMENT_PAID'
        ? (personLoansQuery.data?.borrowedLoans || []).filter((l) => l.outstandingAmount > 0)
        : []

  const handleQuickAddPerson = async () => {
    if (!newPersonName.trim()) return
    setAddingPerson(true)
    try {
      const created = await api.people.create({ name: newPersonName.trim() })
      await qc.invalidateQueries({ queryKey: ['people'] })
      setValue('personId', created.id)
      setNewPersonName('')
    } catch (e) {
      setServerError(e instanceof Error ? e.message : 'Could not create person')
    } finally {
      setAddingPerson(false)
    }
  }

  const onSubmit = async (values: TransactionFormValues) => {
    setServerError(null)
    const payload = {
      type: values.type,
      amount: Number(values.amount),
      txnDate: values.txnDate,
      accountId: values.accountId,
      toAccountId: values.type === 'TRANSFER' ? values.toAccountId || null : null,
      categoryId:
        values.type === 'INCOME' || values.type === 'EXPENSE' ? values.categoryId || null : null,
      personId:
        values.type === 'LEND' ||
        values.type === 'BORROW' ||
        values.type === 'REPAYMENT_RECEIVED' ||
        values.type === 'REPAYMENT_PAID'
          ? values.personId || null
          : null,
      loanId:
        values.type === 'REPAYMENT_RECEIVED' || values.type === 'REPAYMENT_PAID'
          ? values.loanId || null
          : null,
      paymentMethod: values.paymentMethod?.trim() || null,
      notes: values.notes?.trim() || null,
      dueDate:
        values.type === 'LEND' || values.type === 'BORROW' ? values.dueDate || null : null,
    }

    try {
      if (initialTransaction) {
        await api.transactions.update(initialTransaction.id, payload)
      } else {
        await api.transactions.create(payload)
      }
      setLastUsedAccountId(values.accountId)
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['transactions'] }),
        qc.invalidateQueries({ queryKey: ['accounts'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
        qc.invalidateQueries({ queryKey: ['people'] }),
        qc.invalidateQueries({ queryKey: ['loans-summary'] }),
        qc.invalidateQueries({ queryKey: ['person-loans'] }),
        qc.invalidateQueries({ queryKey: ['reports'] }),
        qc.invalidateQueries({ queryKey: ['calendar'] }),
      ])
      onClose()
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message)
      } else {
        setServerError('Failed to save transaction')
      }
    }
  }

  const isCategoryType = selectedType === 'INCOME' || selectedType === 'EXPENSE'
  const isTransfer = selectedType === 'TRANSFER'
  const isLoanOrRepayment =
    selectedType === 'LEND' ||
    selectedType === 'BORROW' ||
    selectedType === 'REPAYMENT_RECEIVED' ||
    selectedType === 'REPAYMENT_PAID'

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId)
  const numericAmount = Number(enteredAmount) || 0
  const oldAmountOnSameAccount =
    initialTransaction &&
    initialTransaction.type === 'EXPENSE' &&
    initialTransaction.accountId === selectedAccountId
      ? initialTransaction.amount
      : 0
  const projectedBalance = selectedAccount
    ? selectedAccount.currentBalance + oldAmountOnSameAccount - numericAmount
    : 0
  const willGoNegative =
    selectedType === 'EXPENSE' && selectedAccount && numericAmount > 0 && projectedBalance < 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="txn-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 id="txn-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {initialTransaction ? 'Edit Transaction' : 'Add Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-5 space-y-4">
          {serverError && (
            <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {serverError}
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
                : `Warning: ${selectedAccount?.name} balance will be below zero (${formatINR(projectedBalance)}).`}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="txn-type" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Type
              </label>
              <select
                id="txn-type"
                {...register('type')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                {TXN_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="txn-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date
              </label>
              <input
                id="txn-date"
                type="date"
                {...register('txnDate')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              {errors.txnDate && (
                <p className="mt-1 text-xs text-rose-600">{errors.txnDate.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="txn-amount" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Amount (₹)
              </label>
              <input
                id="txn-amount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                {...register('amount')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-medium"
              />
              {errors.amount && (
                <p className="mt-1 text-xs text-rose-600">{errors.amount.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="txn-account" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {isTransfer ? 'From Account' : 'Account'}
              </label>
              <select
                id="txn-account"
                {...register('accountId')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="">Select account...</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatINR(a.currentBalance)})
                  </option>
                ))}
              </select>
              {errors.accountId && (
                <p className="mt-1 text-xs text-rose-600">{errors.accountId.message}</p>
              )}
            </div>
          </div>

          {isTransfer && (
            <div>
              <label htmlFor="txn-to-account" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                To Account
              </label>
              <select
                id="txn-to-account"
                {...register('toAccountId')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="">Select destination account...</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatINR(a.currentBalance)})
                  </option>
                ))}
              </select>
              {errors.toAccountId && (
                <p className="mt-1 text-xs text-rose-600">{errors.toAccountId.message}</p>
              )}
            </div>
          )}

          {isCategoryType && (
            <div>
              <label htmlFor="txn-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                id="txn-category"
                {...register('categoryId')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="">Select category...</option>
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.categoryId && (
                <p className="mt-1 text-xs text-rose-600">{errors.categoryId.message}</p>
              )}
            </div>
          )}

          {isLoanOrRepayment && (
            <div className="space-y-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 border border-slate-200 dark:border-slate-700">
              <div>
                <label htmlFor="txn-person" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Person
                </label>
                <select
                  id="txn-person"
                  {...register('personId')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="">Select person...</option>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                {errors.personId && (
                  <p className="mt-1 text-xs text-rose-600">{errors.personId.message}</p>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPersonName}
                  onChange={(e) => setNewPersonName(e.target.value)}
                  placeholder="Or add new person..."
                  aria-label="New person name"
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={addingPerson || !newPersonName.trim()}
                  onClick={handleQuickAddPerson}
                  className="rounded-lg bg-slate-800 dark:bg-slate-700 text-white px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                >
                  Add
                </button>
              </div>

              {(selectedType === 'LEND' || selectedType === 'BORROW') && (
                <div>
                  <label htmlFor="txn-due-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Repayment Due Date (optional)
                  </label>
                  <input
                    id="txn-due-date"
                    type="date"
                    {...register('dueDate')}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
              )}

              {(selectedType === 'REPAYMENT_RECEIVED' || selectedType === 'REPAYMENT_PAID') &&
                openLoansForRepayment.length > 0 && (
                  <div>
                    <label htmlFor="txn-loan" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Link to Original Loan (optional)
                    </label>
                    <select
                      id="txn-loan"
                      {...register('loanId')}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                    >
                      <option value="">Auto-link if single open loan</option>
                      {openLoansForRepayment.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.txnDate} — Outstanding {formatINR(l.outstandingAmount)} of {formatINR(l.principalAmount)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="txn-method" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Payment Method (optional)
              </label>
              <input
                id="txn-method"
                type="text"
                placeholder="UPI, Cash, IMPS, NEFT..."
                {...register('paymentMethod')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="txn-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Notes (optional)
              </label>
              <input
                id="txn-notes"
                type="text"
                placeholder="Description..."
                {...register('notes')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : initialTransaction ? 'Update' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
