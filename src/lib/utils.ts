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
