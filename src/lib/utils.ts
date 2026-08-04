import type { FeeChange, Member, Payment } from './types'

const MONTH_NAMES = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
]

export function currencyFormat(n: number): string {
  return n.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 })
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

export function currentMonthKey(): string {
  return todayISO().slice(0, 7)
}

export function monthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number)
  return `${MONTH_NAMES[m - 1]} ${y}`
}

export function monthKeyFromDate(date: string): string {
  return date.slice(0, 7)
}

export function nextMonthKey(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-')
  const year = Number(yearStr)
  const month = Number(monthStr)
  const date = new Date(Date.UTC(year, month - 1, 1))
  date.setUTCMonth(date.getUTCMonth() + 1)
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

// Inclusive list of "YYYY-MM" month keys from startMonth up to endMonth.
export function monthsInRange(startMonth: string, endMonth: string): string[] {
  const months: string[] = []
  let [y, m] = startMonth.split('-').map(Number)
  const [endY, endM] = endMonth.split('-').map(Number)
  while (y < endY || (y === endY && m <= endM)) {
    months.push(`${y}-${String(m).padStart(2, '0')}`)
    m += 1
    if (m > 12) {
      m = 1
      y += 1
    }
  }
  return months
}

export function uid(): string {
  return crypto.randomUUID()
}

export interface MonthDue {
  month: string // YYYY-MM
  fee: number
  paid: number
  remaining: number
}

function monthlyFeeForMonth(member: Member, month: string): number {
  if (!member.feeHistory || member.feeHistory.length === 0) return member.monthlyFee

  const sorted = [...member.feeHistory].sort((a, b) => a.effectiveMonth.localeCompare(b.effectiveMonth))
  let fee = sorted[0]?.amount ?? member.monthlyFee
  for (const change of sorted) {
    if (change.effectiveMonth <= month) {
      fee = change.amount
    } else {
      break
    }
  }
  return fee
}

export function buildFeeHistory(member: Member, nextFee: number, effectiveMonth: string): FeeChange[] {
  const history = [...(member.feeHistory ?? [])]
  if (history.length === 0) {
    history.push({ effectiveMonth: monthKeyFromDate(member.joinDate), amount: member.monthlyFee })
  }

  const idx = history.findIndex((h) => h.effectiveMonth === effectiveMonth)
  if (idx >= 0) {
    history[idx] = { effectiveMonth, amount: nextFee }
  } else {
    history.push({ effectiveMonth, amount: nextFee })
  }

  history.sort((a, b) => a.effectiveMonth.localeCompare(b.effectiveMonth))
  return history
}

// Unpaid/partially-paid months for a member, from their join month up to (and including) asOfMonth.
export function computeMemberDue(member: Member, payments: Payment[], asOfMonth: string): MonthDue[] {
  const joinMonth = monthKeyFromDate(member.joinDate)
  if (joinMonth > asOfMonth) return []

  const paidByMonth = new Map<string, number>()
  for (const p of payments) {
    if (p.memberId !== member.id) continue
    paidByMonth.set(p.month, (paidByMonth.get(p.month) ?? 0) + p.amount)
  }

  return monthsInRange(joinMonth, asOfMonth)
    .map((month) => {
      const fee = monthlyFeeForMonth(member, month)
      const paid = paidByMonth.get(month) ?? 0
      return { month, fee, paid, remaining: Math.max(0, fee - paid) }
    })
    .filter((d) => d.remaining > 0)
}
