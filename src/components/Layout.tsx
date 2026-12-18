import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeftRight,
  BarChart3,
  BellRing,
  ChevronLeft,
  ChevronRight,
  Download,
  Handshake,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  Wallet,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { api } from '../lib/api'
import { formatINR } from '../lib/format'
import { TransactionFormModal } from './TransactionFormModal'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/accounts', label: 'Accounts', icon: Wallet },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/loans', label: 'Loans & People', icon: Handshake },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/reminders', label: 'Reminders & Calendar', icon: BellRing },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function Layout() {
  const { user, refreshUser } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const qc = useQueryClient()
  const navigate = useNavigate()

  const [collapsed, setCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [exporting, setExporting] = useState(false)

  const searchQuery = useQuery({
    queryKey: ['global-search', searchTerm],
    queryFn: () => api.search(searchTerm),
    enabled: searchTerm.trim().length >= 2,
  })

  const handleRemoveDemo = async () => {
    await api.demo.remove()
    await refreshUser()
    await qc.invalidateQueries()
  }

  const handleExport = async (kind: 'csv' | 'xlsx') => {
    setExporting(true)
    try {
      if (kind === 'csv') await api.export.csv()
      else await api.export.xlsx()
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-all duration-200 ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200 dark:border-slate-800">
          {!collapsed && (
            <div className="flex items-center gap-2 font-bold text-emerald-600 dark:text-emerald-400">
              <span className="h-8 w-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-sm font-bold">
                ₹
              </span>
              <span className="truncate text-slate-900 dark:text-slate-100">My Money</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 p-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`
                }
                title={collapsed ? item.label : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            )
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800">
          {!collapsed && (
            <p className="text-[11px] text-slate-400 dark:text-slate-500 px-1">
              Personal workspace · INR (₹)
            </p>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-bold text-sm">My Money Tracker</span>
          </div>

          {/* Global Search */}
          <div className="relative flex-1 max-w-md hidden sm:block">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchTerm}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search transactions, people, accounts..."
              aria-label="Global search"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-1.5 text-sm"
            />
            {searchFocused && searchTerm.trim().length >= 2 && searchQuery.data && (
              <div className="absolute left-0 right-0 mt-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-3 max-h-80 overflow-y-auto z-50 space-y-3">
                {searchQuery.data.transactions.length === 0 &&
                searchQuery.data.accounts.length === 0 &&
                searchQuery.data.people.length === 0 &&
                searchQuery.data.reminders.length === 0 ? (
                  <p className="text-xs text-slate-500">No matches found for &ldquo;{searchTerm}&rdquo;</p>
                ) : (
                  <>
                    {searchQuery.data.transactions.length > 0 && (
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-slate-400 mb-1">Transactions</p>
                        {searchQuery.data.transactions.slice(0, 5).map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onMouseDown={() => navigate(`/transactions?q=${encodeURIComponent(searchTerm)}`)}
                            className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between text-xs"
                          >
                            <span className="truncate">
                              {t.txnDate} · {t.notes || t.categoryName || t.personName || t.type}
                            </span>
                            <span className="font-semibold ml-2">{formatINR(t.amount)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {searchQuery.data.people.length > 0 && (
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-slate-400 mb-1">People</p>
                        {searchQuery.data.people.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onMouseDown={() => navigate('/loans')}
                            className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between text-xs"
                          >
                            <span>{p.name}</span>
                            <span className="text-slate-500">
                              Rec {formatINR(p.receivableOutstanding)} · Pay {formatINR(p.payableOutstanding)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExport('csv')}
              title="Export CSV"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExport('xlsx')}
              title="Export Excel (XLSX)"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              XLSX
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="hidden md:inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-semibold shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Add Transaction
            </button>

            <div className="hidden lg:flex items-center pl-2 border-l border-slate-200 dark:border-slate-800">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate max-w-[140px]">
                {user?.fullName}
              </span>
            </div>
          </div>
        </header>

        {/* Demo Mode Banner */}
        {user?.demoModeEnabled && (
          <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/70 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-amber-900 dark:text-amber-200">
              Demo Mode Active — Sample records tagged with &ldquo;DEMO&rdquo; are loaded in your workspace.
            </span>
            <button
              type="button"
              onClick={handleRemoveDemo}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 font-semibold"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove Demo Data
            </button>
          </div>
        )}

        <main className="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Floating Quick Add Button */}
      <button
        type="button"
        onClick={() => setQuickAddOpen(true)}
        aria-label="Quick add transaction"
        className="md:hidden fixed right-4 bottom-20 z-40 h-14 w-14 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg flex items-center justify-center"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5"
      >
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  isActive
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-[64px]">{item.label.split(' ')[0]}</span>
            </NavLink>
          )
        })}
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[80vw] bg-white dark:bg-slate-900 h-full p-4 flex flex-col z-10">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <span className="font-bold">My Money Tracker</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                        isActive
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'text-slate-600 dark:text-slate-400'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                )
              })}
            </div>
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleExport('csv')}
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 py-2 text-xs font-medium"
                >
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('xlsx')}
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 py-2 text-xs font-medium"
                >
                  Export XLSX
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <TransactionFormModal open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
    </div>
  )
}
