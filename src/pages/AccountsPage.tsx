import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, ArrowLeftRight, Building2, Edit3, Plus, Trash2, Wallet, Banknote } from 'lucide-react'
import { api, ApiClientError, type AccountItem } from '../lib/api'
import { formatINR } from '../lib/format'
import { accountSchema } from '../lib/validation'
import { TransactionFormModal } from '../components/TransactionFormModal'
import { EmptyState, ErrorState, LoadingState } from '../components/StatusStates'
import { z } from 'zod'

type AccountFormValues = z.infer<typeof accountSchema>

export function AccountsPage() {
  const qc = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AccountItem | null>(null)
  const [transferOpen, setTransferOpen] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const query = useQuery({
    queryKey: ['accounts', 'all'],
    queryFn: () => api.accounts.list(true),
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AccountFormValues>({ resolver: zodResolver(accountSchema) })

  const openCreate = () => {
    setEditing(null)
    setServerError(null)
    reset({ type: 'BANK', name: '', bankName: '', openingBalance: 0 })
    setModalOpen(true)
  }

  const openEdit = (acc: AccountItem) => {
    setEditing(acc)
    setServerError(null)
    reset({
      type: acc.type,
      name: acc.name,
      bankName: acc.bankName || '',
      openingBalance: acc.openingBalance,
    })
    setModalOpen(true)
  }

  const onSubmit = async (values: AccountFormValues) => {
    setServerError(null)
    try {
      const payload = {
        type: values.type,
        name: values.name,
        bankName: values.bankName || undefined,
        openingBalance: Number(values.openingBalance),
      }
      if (editing) await api.accounts.update(editing.id, payload)
      else await api.accounts.create(payload)
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['accounts'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
        qc.invalidateQueries({ queryKey: ['reports'] }),
      ])
      setModalOpen(false)
    } catch (err) {
      setServerError(err instanceof ApiClientError ? err.message : 'Failed to save account')
    }
  }

  const toggleArchive = async (acc: AccountItem) => {
    setActionError(null)
    await api.accounts.archive(acc.id, !acc.archived)
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['accounts'] }),
      qc.invalidateQueries({ queryKey: ['dashboard'] }),
    ])
  }

  const handleDelete = async (acc: AccountItem) => {
    setActionError(null)
    if (!window.confirm(`Delete account "${acc.name}"? This cannot be undone.`)) {
      return
    }
    try {
      await api.accounts.delete(acc.id)
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['accounts'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
        qc.invalidateQueries({ queryKey: ['reports'] }),
        qc.invalidateQueries({ queryKey: ['transactions'] }),
        qc.invalidateQueries({ queryKey: ['calendar'] }),
      ])
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : 'Failed to delete account'
      )
    }
  }

  if (query.isLoading) return <LoadingState label="Loading accounts..." />
  if (query.isError) return <ErrorState onRetry={() => query.refetch()} />

  const accounts = query.data!.accounts
  const totalActive = query.data!.totalActiveBalance

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Accounts</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Combined active balance:{' '}
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              {formatINR(totalActive)}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          {accounts.filter((a) => !a.archived).length >= 2 && (
            <button
              type="button"
              onClick={() => setTransferOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ArrowLeftRight className="h-4 w-4" />
              Transfer
            </button>
          )}
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            Add Account
          </button>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/30 px-4 py-3 text-xs text-rose-700 dark:text-rose-300"
        >
          {actionError}
        </div>
      )}

      {accounts.length === 0 ? (
        <EmptyState
          title="No accounts yet"
          description="Create your Bank, Cash, or Wallet accounts to start tracking your INR balances."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold"
            >
              Create First Account
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {accounts.map((acc) => {
            const Icon = acc.type === 'BANK' ? Building2 : acc.type === 'CASH' ? Banknote : Wallet
            return (
              <div
                key={acc.id}
                className={`rounded-2xl border p-5 space-y-4 bg-white dark:bg-slate-900 ${
                  acc.archived
                    ? 'border-slate-200/70 dark:border-slate-800/70 opacity-65'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-semibold truncate">{acc.name}</h3>
                        {acc.isDemo && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                            DEMO
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {acc.type}
                        {acc.bankName ? ` · ${acc.bankName}` : ''}
                        {acc.archived ? ' · Archived' : ''}
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <p className="text-[11px] text-slate-500">Derived Current Balance</p>
                  <p
                    className={`text-xl font-bold tracking-tight ${
                      acc.currentBalance < 0 ? 'text-rose-600 dark:text-rose-400' : ''
                    }`}
                  >
                    {formatINR(acc.currentBalance)}
                  </p>
                  {acc.currentBalance < 0 && (
                    <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400 mt-0.5">
                      Balance is below zero
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Opening balance: {formatINR(acc.openingBalance)}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => openEdit(acc)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleArchive(acc)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    {acc.archived ? 'Unarchive' : 'Archive'}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${acc.name}`}
                    onClick={() => handleDelete(acc)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900/60 px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h2 className="text-base font-semibold">{editing ? 'Edit Account' : 'New Account'}</h2>
            {serverError && (
              <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {serverError}
              </div>
            )}
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
              <div>
                <label htmlFor="acc-type" className="block text-xs font-medium mb-1">
                  Account Type
                </label>
                <select
                  id="acc-type"
                  {...register('type')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="BANK">Bank Account</option>
                  <option value="CASH">Cash</option>
                  <option value="WALLET">Digital Wallet</option>
                </select>
              </div>
              <div>
                <label htmlFor="acc-name" className="block text-xs font-medium mb-1">
                  Account Name
                </label>
                <input
                  id="acc-name"
                  type="text"
                  placeholder="e.g. HDFC Savings"
                  {...register('name')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
                {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
              </div>
              <div>
                <label htmlFor="acc-bank" className="block text-xs font-medium mb-1">
                  Bank / Provider Name (optional label)
                </label>
                <input
                  id="acc-bank"
                  type="text"
                  placeholder="e.g. HDFC Bank"
                  {...register('bankName')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="acc-opening" className="block text-xs font-medium mb-1">
                  Opening Balance (₹)
                </label>
                <input
                  id="acc-opening"
                  type="number"
                  step="0.01"
                  {...register('openingBalance')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
                {errors.openingBalance && (
                  <p className="mt-1 text-xs text-rose-600">{errors.openingBalance.message}</p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold"
                >
                  {isSubmitting ? 'Saving...' : 'Save Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <TransactionFormModal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        defaultType="TRANSFER"
      />
    </div>
  )
}
