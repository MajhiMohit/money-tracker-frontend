import type { LedgerTransaction, TransactionType } from './ledger'

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1'

export interface ApiErrorShape {
  timestamp?: string
  status: number
  error?: string
  code: string
  message: string
  path?: string
  fieldErrors?: Record<string, string>
}

export class ApiClientError extends Error {
  status: number
  code: string
  fieldErrors?: Record<string, string>

  constructor(err: ApiErrorShape) {
    super(err.message || 'Request failed')
    this.status = err.status
    this.code = err.code || 'ERROR'
    this.fieldErrors = err.fieldErrors
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers })

  if (res.status === 204) {
    return undefined as T
  }

  const text = await res.text()
  const json = text ? JSON.parse(text) : null
  if (!res.ok) {
    throw new ApiClientError(
      json || { status: res.status, code: 'HTTP_ERROR', message: res.statusText }
    )
  }
  return json as T
}

async function downloadFile(path: string, filename: string) {
  const res = await fetch(`${API_BASE}${path}`)
  if (!res.ok) {
    throw new Error('Failed to export file')
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export interface UserProfile {
  id: string
  email: string
  fullName: string
  blockNegativeBalance: boolean
  demoModeEnabled: boolean
}

export interface AccountItem {
  id: string
  type: 'BANK' | 'CASH' | 'WALLET'
  name: string
  bankName?: string | null
  openingBalance: number
  currentBalance: number
  archived: boolean
  isDemo: boolean
}

export interface AccountsSummary {
  accounts: AccountItem[]
  totalActiveBalance: number
}

export interface CategoryItem {
  id: string
  name: string
  kind: 'INCOME' | 'EXPENSE'
  color?: string
  icon?: string
  isDefault: boolean
  isDemo: boolean
}

export interface PersonSummary {
  id: string
  name: string
  phone?: string | null
  notes?: string | null
  totalLent: number
  totalRepaidToMe: number
  receivableOutstanding: number
  totalBorrowed: number
  totalRepaidByMe: number
  payableOutstanding: number
  overdueCount: number
  isDemo: boolean
}

export interface LoanItem {
  id: string
  personId: string
  personName: string
  type: 'LEND' | 'BORROW'
  principalAmount: number
  repaidAmount: number
  outstandingAmount: number
  txnDate: string
  dueDate?: string | null
  overdue: boolean
  accountId: string
  accountName: string
  notes?: string | null
  linkedRepayments: LedgerTransaction[]
}

export interface PersonLoansResponse {
  person: PersonSummary
  lentLoans: LoanItem[]
  borrowedLoans: LoanItem[]
  timeline: LedgerTransaction[]
}

export interface LoansSummaryResponse {
  totalToReceive: number
  totalIOwe: number
  netPosition: number
  overdueLoansCount: number
  overdueLoans: LoanItem[]
  people: PersonSummary[]
}

export interface DueItem {
  id: string
  sourceType: 'REMINDER' | 'LOAN'
  title: string
  kind: string
  amount?: number | null
  dueDate: string
  overdue: boolean
  personId?: string | null
  personName?: string | null
}

export interface DashboardResponse {
  totalBalance: number
  year: number
  month: number
  monthIncome: number
  monthExpense: number
  monthSavings: number
  totalToReceive: number
  totalIOwe: number
  accounts: AccountItem[]
  recentTransactions: LedgerTransaction[]
  overduePayments: DueItem[]
  upcomingPayments: DueItem[]
}

export interface MonthlyReportResponse {
  year: number
  month: number
  fromDate: string
  toDate: string
  totalIncome: number
  totalExpense: number
  savings: number
  totalOpeningBalance: number
  totalClosingBalance: number
  netCashFlow: number
  expenseBreakdown: {
    categoryId: string
    categoryName: string
    color: string
    amount: number
    percentage: number
  }[]
  incomeBreakdown: {
    categoryId: string
    categoryName: string
    color: string
    amount: number
    percentage: number
  }[]
  accountBalances: {
    accountId: string
    accountName: string
    type: 'BANK' | 'CASH' | 'WALLET'
    archived: boolean
    openingBalance: number
    monthNetChange: number
    closingBalance: number
  }[]
  comparison: {
    previousYear: number
    previousMonth: number
    previousIncome: number
    previousExpense: number
    previousSavings: number
    incomeDelta: number
    expenseDelta: number
    savingsDelta: number
  }
  trend: {
    year: number
    month: number
    label: string
    income: number
    expense: number
    savings: number
  }[]
}

export interface ReminderItem {
  id: string
  title: string
  kind: 'BILL' | 'REPAYMENT' | 'OTHER'
  amount?: number | null
  dueDate: string
  overdue: boolean
  accountId?: string | null
  accountName?: string | null
  personId?: string | null
  personName?: string | null
  completed: boolean
  notes?: string | null
  isDemo: boolean
}

export interface RecurringRuleItem {
  id: string
  title: string
  type: 'INCOME' | 'EXPENSE'
  amount: number
  dayOfMonth: number
  startDate: string
  endDate?: string | null
  accountId: string
  accountName: string
  categoryId: string
  categoryName: string
  paymentMethod?: string | null
  notes?: string | null
  active: boolean
  isDemo: boolean
}

export const api = {
  settings: {
    get: () => request<UserProfile>('/settings'),
    update: (body: { fullName: string; blockNegativeBalance: boolean }) =>
      request<UserProfile>('/settings', { method: 'PATCH', body: JSON.stringify(body) }),
  },
  accounts: {
    list: (includeArchived = true) =>
      request<AccountsSummary>(`/accounts?includeArchived=${includeArchived}`),
    create: (body: { type: string; name: string; bankName?: string; openingBalance: number }) =>
      request<AccountItem>('/accounts', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: { type: string; name: string; bankName?: string; openingBalance: number }) =>
      request<AccountItem>(`/accounts/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    archive: (id: string, archived: boolean) =>
      request<AccountItem>(`/accounts/${id}/archive`, {
        method: 'POST',
        body: JSON.stringify({ archived }),
      }),
    delete: (id: string) => request<void>(`/accounts/${id}`, { method: 'DELETE' }),
  },
  categories: {
    list: (kind?: 'INCOME' | 'EXPENSE') =>
      request<CategoryItem[]>(kind ? `/categories?kind=${kind}` : '/categories'),
    create: (body: { name: string; kind: 'INCOME' | 'EXPENSE'; color?: string }) =>
      request<CategoryItem>('/categories', { method: 'POST', body: JSON.stringify(body) }),
  },
  transactions: {
    list: (params: Record<string, string | number | undefined>) => {
      const qs = new URLSearchParams()
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== '') qs.set(k, String(v))
      })
      return request<{
        content: LedgerTransaction[]
        page: number
        size: number
        totalElements: number
        totalPages: number
      }>(`/transactions?${qs.toString()}`)
    },
    create: (body: {
      type: TransactionType
      amount: number
      txnDate: string
      accountId: string
      toAccountId?: string | null
      categoryId?: string | null
      personId?: string | null
      loanId?: string | null
      paymentMethod?: string | null
      notes?: string | null
      dueDate?: string | null
    }) => request<LedgerTransaction>('/transactions', { method: 'POST', body: JSON.stringify(body) }),
    update: (
      id: string,
      body: {
        type: TransactionType
        amount: number
        txnDate: string
        accountId: string
        toAccountId?: string | null
        categoryId?: string | null
        personId?: string | null
        loanId?: string | null
        paymentMethod?: string | null
        notes?: string | null
        dueDate?: string | null
      }
    ) => request<LedgerTransaction>(`/transactions/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    delete: (id: string) => request<void>(`/transactions/${id}`, { method: 'DELETE' }),
  },
  people: {
    list: () => request<PersonSummary[]>('/people'),
    create: (body: { name: string; phone?: string; notes?: string }) =>
      request<PersonSummary>('/people', { method: 'POST', body: JSON.stringify(body) }),
    loans: (id: string) => request<PersonLoansResponse>(`/people/${id}/loans`),
    summary: () => request<LoansSummaryResponse>('/loans/summary'),
  },
  dashboard: {
    get: () => request<DashboardResponse>('/dashboard'),
  },
  reports: {
    monthly: (year: number, month: number) =>
      request<MonthlyReportResponse>(`/reports/monthly?year=${year}&month=${month}`),
  },
  reminders: {
    list: (status = 'all') => request<ReminderItem[]>(`/reminders?status=${status}`),
    create: (body: {
      title: string
      kind: 'BILL' | 'REPAYMENT' | 'OTHER'
      amount?: number | null
      dueDate: string
      accountId?: string | null
      personId?: string | null
      notes?: string | null
    }) => request<ReminderItem>('/reminders', { method: 'POST', body: JSON.stringify(body) }),
    complete: (id: string, completed: boolean) =>
      request<ReminderItem>(`/reminders/${id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ completed }),
      }),
    delete: (id: string) => request<void>(`/reminders/${id}`, { method: 'DELETE' }),
  },
  recurring: {
    list: () => request<RecurringRuleItem[]>('/recurring-rules'),
    create: (body: {
      title: string
      type: 'INCOME' | 'EXPENSE'
      amount: number
      dayOfMonth: number
      startDate: string
      endDate?: string | null
      accountId: string
      categoryId: string
      paymentMethod?: string | null
      notes?: string | null
    }) => request<RecurringRuleItem>('/recurring-rules', { method: 'POST', body: JSON.stringify(body) }),
    toggle: (id: string, active: boolean) =>
      request<RecurringRuleItem>(`/recurring-rules/${id}/toggle`, {
        method: 'POST',
        body: JSON.stringify({ active }),
      }),
    runNow: () => request<{ generatedCount: number }>('/recurring-rules/run', { method: 'POST' }),
    delete: (id: string) => request<void>(`/recurring-rules/${id}`, { method: 'DELETE' }),
  },
  calendar: {
    get: (year: number, month: number) =>
      request<{
        year: number
        month: number
        fromDate: string
        toDate: string
        transactions: LedgerTransaction[]
        reminders: ReminderItem[]
        dueLoans: LoanItem[]
      }>(`/calendar?year=${year}&month=${month}`),
  },
  search: (q: string) =>
    request<{
      query: string
      transactions: LedgerTransaction[]
      accounts: AccountItem[]
      people: PersonSummary[]
      reminders: ReminderItem[]
    }>(`/search?q=${encodeURIComponent(q)}`),
  export: {
    csv: (fromDate?: string, toDate?: string) => {
      const qs = new URLSearchParams()
      if (fromDate) qs.set('fromDate', fromDate)
      if (toDate) qs.set('toDate', toDate)
      const q = qs.toString()
      return downloadFile(`/export/csv${q ? `?${q}` : ''}`, 'my-money-tracker.csv')
    },
    xlsx: (fromDate?: string, toDate?: string) => {
      const qs = new URLSearchParams()
      if (fromDate) qs.set('fromDate', fromDate)
      if (toDate) qs.set('toDate', toDate)
      const q = qs.toString()
      return downloadFile(`/export/xlsx${q ? `?${q}` : ''}`, 'my-money-tracker.xlsx')
    },
  },
  demo: {
    load: () => request<{ demoModeEnabled: boolean }>('/demo/load', { method: 'POST' }),
    remove: () => request<{ demoModeEnabled: boolean }>('/demo', { method: 'DELETE' }),
  },
}
