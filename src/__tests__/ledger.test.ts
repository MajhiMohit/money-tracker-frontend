import { describe, expect, it } from 'vitest'
import { groupTransactionsByDate, type LedgerTransaction } from '../lib/ledger'

describe('ledger grouping', () => {
  it('groups transactions by date descending and excludes transfers/loans from income/expense subtotals', () => {
    const items: LedgerTransaction[] = [
      {
        id: '1',
        type: 'INCOME',
        amount: 50000,
        txnDate: '2026-12-01',
        accountId: 'a1',
        accountName: 'HDFC',
      },
      {
        id: '2',
        type: 'TRANSFER',
        amount: 10000,
        txnDate: '2026-12-01',
        accountId: 'a1',
        accountName: 'HDFC',
        toAccountId: 'a2',
        toAccountName: 'Cash',
      },
      {
        id: '3',
        type: 'EXPENSE',
        amount: 1200.5,
        txnDate: '2026-12-02',
        accountId: 'a2',
        accountName: 'Cash',
      },
      {
        id: '4',
        type: 'LEND',
        amount: 5000,
        txnDate: '2026-12-02',
        accountId: 'a1',
        accountName: 'HDFC',
        personId: 'p1',
        personName: 'Rahul',
      },
    ]

    const groups = groupTransactionsByDate(items)
    expect(groups).toHaveLength(2)

    expect(groups[0].date).toBe('2026-12-02')
    expect(groups[0].incomeTotal).toBe(0)
    expect(groups[0].expenseTotal).toBe(1200.5)
    expect(groups[0].netCashFlow).toBe(-1200.5)
    expect(groups[0].runningTotalSpent).toBe(1200.5)

    expect(groups[1].date).toBe('2026-12-01')
    expect(groups[1].incomeTotal).toBe(50000)
    expect(groups[1].expenseTotal).toBe(0)
    expect(groups[1].netCashFlow).toBe(50000)
    expect(groups[1].runningTotalSpent).toBe(0)
  })

  it('accumulates running total spent across 3 expense days chronologically', () => {
    const items: LedgerTransaction[] = [
      { id: '1', type: 'EXPENSE', amount: 100, txnDate: '2026-12-01', accountId: 'a1', accountName: 'HDFC' },
      { id: '2', type: 'EXPENSE', amount: 250, txnDate: '2026-12-02', accountId: 'a1', accountName: 'HDFC' },
      { id: '3', type: 'EXPENSE', amount: 350, txnDate: '2026-12-03', accountId: 'a1', accountName: 'HDFC' },
    ]
    const groups = groupTransactionsByDate(items)
    expect(groups.map((g) => g.date)).toEqual(['2026-12-03', '2026-12-02', '2026-12-01'])
    expect(groups.map((g) => g.expenseTotal)).toEqual([350, 250, 100])
    expect(groups.map((g) => g.runningTotalSpent)).toEqual([700, 350, 100])
  })
})
