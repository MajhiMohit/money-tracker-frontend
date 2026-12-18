const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatINR(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return inrFormatter.format(0)
  }
  const num = typeof value === 'string' ? Number(value) : value
  if (!Number.isFinite(num)) {
    return inrFormatter.format(0)
  }
  return inrFormatter.format(num)
}

export function formatSignedINR(
  value: number | string,
  direction: 'in' | 'out' | 'neutral'
): string {
  const formatted = formatINR(Math.abs(Number(value) || 0))
  if (direction === 'in') return `+${formatted}`
  if (direction === 'out') return `-${formatted}`
  return formatted
}

export function formatDateDisplay(isoDate: string): string {
  if (!isoDate) return ''
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  const dt = new Date(Date.UTC(y, m - 1, d))
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt)
}
