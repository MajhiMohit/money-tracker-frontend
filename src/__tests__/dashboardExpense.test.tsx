import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../context/AuthContext'
import { DashboardPage } from '../pages/DashboardPage'
import { api } from '../lib/api'

vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>()
  return {
    ...actual,
    api: {
      ...actual.api,
      settings: {
        get: vi.fn(),
        update: vi.fn(),
      },
      dashboard: {
        get: vi.fn(),
      },
      categories: {
        list: vi.fn(),
        create: vi.fn(),
      },
      transactions: {
        ...actual.api.transactions,
        create: vi.fn(),
      },
    },
  }
})

describe('Dashboard Add Expense flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('submits an expense and immediately updates the dashboard total balance and month expenses', async () => {
    let currentBalance = 10000
    let monthExpense = 0

    vi.mocked(api.settings.get).mockResolvedValue({
      id: 'u1',
      email: 'mohittmajhii@gmail.com',
      fullName: 'Mohit',
      blockNegativeBalance: false,
      demoModeEnabled: false,
    })

    vi.mocked(api.categories.list).mockResolvedValue([
      { id: 'cat-food', name: 'Food & Dining', kind: 'EXPENSE', isDefault: true, isDemo: false },
    ])

    vi.mocked(api.dashboard.get).mockImplementation(async () => ({
      totalBalance: currentBalance,
      year: 2026,
      month: 12,
      monthIncome: 0,
      monthExpense,
      monthSavings: -monthExpense,
      totalToReceive: 0,
      totalIOwe: 0,
      accounts: [
        {
          id: 'acc-1',
          type: 'BANK',
          name: 'HDFC',
          openingBalance: 10000,
          currentBalance,
          archived: false,
          isDemo: false,
        },
      ],
      recentTransactions: [],
      overduePayments: [],
      upcomingPayments: [],
    }))

    vi.mocked(api.transactions.create).mockImplementation(async (body) => {
      currentBalance -= body.amount
      monthExpense += body.amount
      return {
        id: 'txn-1',
        type: 'EXPENSE',
        amount: body.amount,
        txnDate: body.txnDate,
        accountId: body.accountId,
        accountName: 'HDFC',
        categoryId: body.categoryId,
        categoryName: 'Food & Dining',
        notes: body.notes,
      }
    })

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter>
            <DashboardPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    )

    // Initial balance is ₹10,000.00
    expect(await screen.findByText('₹10,000.00')).toBeTruthy()

    const amountInput = screen.getByLabelText('Amount (₹)')
    fireEvent.change(amountInput, { target: { value: '500' } })
    fireEvent.click(screen.getByRole('button', { name: /Add Expense/i }))

    await waitFor(() => {
      expect(api.transactions.create).toHaveBeenCalledTimes(1)
    })

    // Dashboard immediately updates to ₹9,500.00 total balance and ₹500.00 month expenses
    expect(await screen.findByText('₹9,500.00')).toBeTruthy()
    expect(screen.getByText('₹500.00')).toBeTruthy()
  })
})
