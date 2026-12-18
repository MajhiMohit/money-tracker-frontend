import { describe, expect, it } from 'vitest'
import { transactionSchema } from '../lib/validation'

describe('quick-add transaction validation', () => {
  it('rejects zero or negative amounts', () => {
    const res = transactionSchema.safeParse({
      type: 'EXPENSE',
      amount: 0,
      txnDate: '2026-12-18',
      accountId: 'acc-1',
      categoryId: 'cat-1',
    })
    expect(res.success).toBe(false)
  })

  it('requires category for income and expense', () => {
    const res = transactionSchema.safeParse({
      type: 'INCOME',
      amount: 1000,
      txnDate: '2026-12-18',
      accountId: 'acc-1',
      categoryId: '',
    })
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error.issues.some((i) => i.path.includes('categoryId'))).toBe(true)
    }
  })

  it('requires different source and destination accounts for transfer', () => {
    const res = transactionSchema.safeParse({
      type: 'TRANSFER',
      amount: 2500,
      txnDate: '2026-12-18',
      accountId: 'acc-1',
      toAccountId: 'acc-1',
    })
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error.issues.some((i) => i.path.includes('toAccountId'))).toBe(true)
    }
  })

  it('requires person for LEND, BORROW, and repayments', () => {
    for (const type of ['LEND', 'BORROW', 'REPAYMENT_RECEIVED', 'REPAYMENT_PAID'] as const) {
      const res = transactionSchema.safeParse({
        type,
        amount: 500,
        txnDate: '2026-12-18',
        accountId: 'acc-1',
        personId: '',
      })
      expect(res.success).toBe(false)
    }
  })

  it('rejects more than 2 decimal places', () => {
    const res = transactionSchema.safeParse({
      type: 'EXPENSE',
      amount: 10.123,
      txnDate: '2026-12-18',
      accountId: 'acc-1',
      categoryId: 'cat-1',
    })
    expect(res.success).toBe(false)
  })

  it('accepts valid transfer without category or person', () => {
    const res = transactionSchema.safeParse({
      type: 'TRANSFER',
      amount: 5000,
      txnDate: '2026-12-18',
      accountId: 'acc-1',
      toAccountId: 'acc-2',
    })
    expect(res.success).toBe(true)
  })
})
