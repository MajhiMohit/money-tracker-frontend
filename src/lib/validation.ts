import { z } from 'zod'

export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,100}$/

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().trim().email('Enter a valid email address').max(255),
  password: z
    .string()
    .regex(
      PASSWORD_REGEX,
      'Password must be 8-100 characters with uppercase, lowercase, digit, and special character'
    ),
})

export const accountSchema = z.object({
  type: z.enum(['BANK', 'CASH', 'WALLET']),
  name: z.string().trim().min(1, 'Account name is required').max(100),
  bankName: z.string().trim().max(120).optional().or(z.literal('')),
  openingBalance: z.coerce
    .number({ message: 'Enter a valid opening balance' })
    .refine((n) => Number.isFinite(n), 'Enter a valid amount'),
})

export const transactionSchema = z
  .object({
    type: z.enum([
      'INCOME',
      'EXPENSE',
      'TRANSFER',
      'LEND',
      'BORROW',
      'REPAYMENT_RECEIVED',
      'REPAYMENT_PAID',
    ]),
    amount: z.coerce
      .number({ message: 'Enter a valid amount' })
      .positive('Amount must be greater than 0')
      .refine(
        (n) => Math.abs(Math.round(n * 100) - n * 100) < 1e-6,
        'Amount can have at most 2 decimal places'
      ),
    txnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date'),
    accountId: z.string().min(1, 'Select an account'),
    toAccountId: z.string().optional().or(z.literal('')),
    categoryId: z.string().optional().or(z.literal('')),
    personId: z.string().optional().or(z.literal('')),
    loanId: z.string().optional().or(z.literal('')),
    paymentMethod: z.string().trim().max(40).optional().or(z.literal('')),
    notes: z.string().trim().max(1000).optional().or(z.literal('')),
    dueDate: z.string().optional().or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'INCOME' || data.type === 'EXPENSE') {
      if (!data.categoryId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['categoryId'],
          message: 'Select a category',
        })
      }
    }
    if (data.type === 'TRANSFER') {
      if (!data.toAccountId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['toAccountId'],
          message: 'Select destination account',
        })
      } else if (data.toAccountId === data.accountId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['toAccountId'],
          message: 'Source and destination accounts must differ',
        })
      }
    }
    if (
      data.type === 'LEND' ||
      data.type === 'BORROW' ||
      data.type === 'REPAYMENT_RECEIVED' ||
      data.type === 'REPAYMENT_PAID'
    ) {
      if (!data.personId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['personId'],
          message: 'Select a person',
        })
      }
    }
  })

export type TransactionFormValues = z.infer<typeof transactionSchema>

export const quickExpenseSchema = z.object({
  amount: z.coerce
    .number({ message: 'Enter a valid amount' })
    .positive('Amount must be greater than 0')
    .refine(
      (n) => Math.abs(Math.round(n * 100) - n * 100) < 1e-6,
      'Amount can have at most 2 decimal places'
    ),
  txnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date'),
  accountId: z.string().min(1, 'Select an account'),
  categoryId: z.string().min(1, 'Select a category'),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
})

export type QuickExpenseFormValues = z.infer<typeof quickExpenseSchema>
