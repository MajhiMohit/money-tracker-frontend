import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Moon, ShieldCheck, Sparkles, Sun, Trash2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { api } from '../lib/api'

export function SettingsPage() {
  const { user, refreshUser } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const qc = useQueryClient()

  const [fullName, setFullName] = useState(user?.fullName || 'Owner')
  const [blockNegative, setBlockNegative] = useState(user?.blockNegativeBalance || false)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)

  useEffect(() => {
    if (user) {
      setFullName(user.fullName)
      setBlockNegative(user.blockNegativeBalance)
    }
  }, [user])

  const [catName, setCatName] = useState('')
  const [catKind, setCatKind] = useState<'EXPENSE' | 'INCOME'>('EXPENSE')
  const [catColor, setCatColor] = useState('#10b981')

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.categories.list(),
  })

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavedMsg(null)
    await api.settings.update({
      fullName: fullName.trim() || user?.fullName || 'Owner',
      blockNegativeBalance: blockNegative,
    })
    await refreshUser()
    setSavedMsg('Settings saved.')
  }

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!catName.trim()) return
    await api.categories.create({ name: catName.trim(), kind: catKind, color: catColor })
    setCatName('')
    await qc.invalidateQueries({ queryKey: ['categories'] })
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Settings</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Workspace preferences, negative-balance guard, categories, and demo data
        </p>
      </div>

      {/* Profile & Guard Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold">Profile &amp; Accounting Guard</h2>
        {savedMsg && (
          <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            {savedMsg}
          </div>
        )}
        <div>
          <label htmlFor="set-name" className="block text-xs font-medium mb-1">
            Full Name
          </label>
          <input
            id="set-name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
        </div>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={blockNegative}
            onChange={(e) => setBlockNegative(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600"
          />
          <div>
            <span className="text-sm font-medium">Block negative bank/cash balance on expenses</span>
            <p className="text-xs text-slate-500">
              When enabled, recording an expense that would push a bank or cash account below ₹0.00 is rejected.
            </p>
          </div>
        </label>

        <button
          type="submit"
          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold"
        >
          Save Preferences
        </button>
      </form>

      {/* Appearance & Demo Data */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h2 className="text-sm font-semibold">Appearance</h2>
          <p className="text-xs text-slate-500">Theme preference is persisted locally in your browser.</p>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
          </button>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h2 className="text-sm font-semibold">Demo Mode</h2>
          <p className="text-xs text-slate-500">
            Load tagged sample records or remove all demo data in one click without touching real data.
          </p>
          {user?.demoModeEnabled ? (
            <button
              type="button"
              onClick={async () => {
                await api.demo.remove()
                await refreshUser()
                await qc.invalidateQueries()
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 text-xs font-semibold"
            >
              <Trash2 className="h-4 w-4" />
              Remove Demo Data
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                await api.demo.load()
                await refreshUser()
                await qc.invalidateQueries()
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white px-3.5 py-2 text-xs font-semibold"
            >
              <Sparkles className="h-4 w-4" />
              Load Demo Data
            </button>
          )}
        </div>
      </div>

      {/* Custom Categories */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <h2 className="text-sm font-semibold">Categories</h2>
        <form onSubmit={handleCreateCategory} className="flex flex-wrap gap-2">
          <input
            required
            placeholder="New category name..."
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            className="flex-1 min-w-[160px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
          />
          <select
            value={catKind}
            onChange={(e) => setCatKind(e.target.value as 'EXPENSE' | 'INCOME')}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
          >
            <option value="EXPENSE">Expense</option>
            <option value="INCOME">Income</option>
          </select>
          <input
            type="color"
            value={catColor}
            onChange={(e) => setCatColor(e.target.value)}
            aria-label="Category color"
            className="h-8 w-10 rounded border border-slate-300 dark:border-slate-700"
          />
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 text-xs font-semibold"
          >
            Add Category
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {(categoriesQuery.data || []).map((c) => (
            <span
              key={c.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 px-3 py-1 text-xs"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: c.color || '#64748b' }}
              />
              {c.name}
              <span className="text-[10px] text-slate-400">({c.kind})</span>
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-slate-100 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 flex items-start gap-3 text-xs text-slate-600 dark:text-slate-400">
        <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
        <p>
          <strong>Manual Entry Security Notice:</strong> Accounts are manually managed by you. My Money Tracker does not provide live bank integration and never requests or stores bank passwords, UPI PINs, OTPs, or card numbers.
        </p>
      </div>
    </div>
  )
}
