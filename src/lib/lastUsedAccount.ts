const LAST_ACCOUNT_KEY = 'mmt_last_account_id'

export function getLastUsedAccountId(): string {
  try {
    return localStorage.getItem(LAST_ACCOUNT_KEY) || ''
  } catch {
    return ''
  }
}

export function setLastUsedAccountId(accountId: string): void {
  try {
    if (accountId) {
      localStorage.setItem(LAST_ACCOUNT_KEY, accountId)
    }
  } catch {
    // ignore storage errors in restricted environments
  }
}

export function todayIST(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
}
