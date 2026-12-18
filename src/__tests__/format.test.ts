import { describe, expect, it } from 'vitest'
import { formatINR, formatSignedINR, formatDateDisplay } from '../lib/format'

describe('INR currency formatting', () => {
  it('formats amounts with en-IN digit grouping and rupee symbol', () => {
    expect(formatINR(125000.5)).toBe('₹1,25,000.50')
    expect(formatINR(5000)).toBe('₹5,000.00')
    expect(formatINR(0)).toBe('₹0.00')
    expect(formatINR('1234567.89')).toBe('₹12,34,567.89')
  })

  it('formats signed amounts', () => {
    expect(formatSignedINR(2500, 'in')).toBe('+₹2,500.00')
    expect(formatSignedINR(750.25, 'out')).toBe('-₹750.25')
    expect(formatSignedINR(1000, 'neutral')).toBe('₹1,000.00')
  })

  it('formats ISO dates cleanly without timezone shift', () => {
    expect(formatDateDisplay('2026-01-31')).toBe('31 Jan 2026')
    expect(formatDateDisplay('2024-02-29')).toBe('29 Feb 2024')
  })
})
