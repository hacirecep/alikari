export interface FeeChange {
  effectiveMonth: string // YYYY-MM
  amount: number
}

export interface Member {
  id: string
  accountEmail: string
  name: string
  phone: string
  address: string
  monthlyFee: number
  feeHistory?: FeeChange[]
  joinDate: string // YYYY-MM-DD
  active: boolean
}

export interface Payment {
  id: string
  accountEmail: string
  memberId: string
  month: string // YYYY-MM
  amount: number
  date: string // YYYY-MM-DD
  note: string
}

export type Tab = 'dashboard' | 'members' | 'payments' | 'settings'
