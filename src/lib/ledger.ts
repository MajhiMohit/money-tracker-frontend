export type TransactionType =
  | 'INCOME'
  | 'EXPENSE'
  | 'TRANSFER'
  | 'LEND'
  | 'BORROW'
  | 'REPAYMENT_RECEIVED'
  | 'REPAYMENT_PAID'

export interface LedgerTransaction {
  id: string
  type: TransactionType
  amount: number
  txnDate: string
  accountId: string
  accountName: string
  toAccountId?: string | null
  toAccountName?: string | null
  categoryId?: string | null
  categoryName?: string | null
  personId?: string | null
  personName?: string | null
  loanId?: string | null
  paymentMethod?: string | null
  notes?: string | null
  dueDate?: string | null
  isDemo?: boolean
}

export interface DayLedgerGroup {
  date: string
  transactions: LedgerTransaction[]
  incomeTotal: number
  expenseTotal: number
  netCashFlow: number
  runningTotalSpent: number
}

export function groupTransactionsByDate(transactions: LedgerTransaction[]): DayLedgerGroup[] {
  const map = new Map<string, LedgerTransaction[]>()

  for (const txn of transactions) {
    const existing = map.get(txn.txnDate)
    if (existing) {
      existing.push(txn)
    } else {
      map.set(txn.txnDate, [txn])
    }
  }

  // Compute running total spent chronologically (oldest date -> newest date)
  const chronological = Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => {
      let incomeTotal = 0
      let expenseTotal = 0
      for (const item of items) {
        if (item.type === 'INCOME') {
          incomeTotal += Number(item.amount)
        } else if (item.type === 'EXPENSE') {
          expenseTotal += Number(item.amount)
        }
      }
      incomeTotal = Math.round(incomeTotal * 100) / 100
      expenseTotal = Math.round(expenseTotal * 100) / 100
      const netCashFlow = Math.round((incomeTotal - expenseTotal) * 100) / 100
      return { date, items, incomeTotal, expenseTotal, netCashFlow }
    })

  let cumulativeSpent = 0
  const withRunning = chronological.map((day) => {
    cumulativeSpent = Math.round((cumulativeSpent + day.expenseTotal) * 100) / 100
    return {
      date: day.date,
      transactions: day.items,
      incomeTotal: day.incomeTotal,
      expenseTotal: day.expenseTotal,
      netCashFlow: day.netCashFlow,
      runningTotalSpent: cumulativeSpent,
    }
  })

  // Return newest date first for the ledger view
  return withRunning.reverse()
}
