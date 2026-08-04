import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { User } from 'firebase/auth'
import type { Member, Payment, Tab } from './lib/types'
import { subscribeToMembers, subscribeToPayments } from './lib/firestore'
import { subscribeToAuth } from './lib/auth'
import AuthScreen from './components/AuthScreen'
import Dashboard from './components/Dashboard'
import Members from './components/Members'
import Payments from './components/Payments'
import Settings from './components/Settings'
import './App.css'

function HomeIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 11.5 12 4l9 7.5" />
      <path d="M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9" />
    </svg>
  )
}

function MembersIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
      <path d="M16 8.2a3 3 0 1 1 3.2 3" />
      <path d="M15.5 14.3c2.6.3 4.7 1.8 5 5.7" />
    </svg>
  )
}

function PaymentsIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M3 10h18" />
      <path d="M7 15h4" />
    </svg>
  )
}

function SettingsIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 13.5c.1-.5.1-1 0-1.5l1.9-1.4-1.6-2.7-2.2.8a6.7 6.7 0 0 0-1.3-.8l-.3-2.3H10.1l-.3 2.3c-.5.2-.9.5-1.3.8l-2.2-.8-1.6 2.7 1.9 1.4c-.1.5-.1 1 0 1.5l-1.9 1.4 1.6 2.7 2.2-.8c.4.3.8.6 1.3.8l.3 2.3h3.8l.3-2.3c.5-.2.9-.5 1.3-.8l2.2.8 1.6-2.7z" />
    </svg>
  )
}

const TABS: { key: Tab; label: string }[] = [
  { key: 'dashboard', label: 'Genel Durum' },
  { key: 'members', label: 'Üyeler' },
  { key: 'payments', label: 'Ödemeler' },
  { key: 'settings', label: 'Ayarlar' },
]

const BOTTOM_TABS: { key: Tab; label: string; icon: ReactNode }[] = [
  { key: 'dashboard', label: 'Anasayfa', icon: <HomeIcon /> },
  { key: 'members', label: 'Üyeler', icon: <MembersIcon /> },
  { key: 'payments', label: 'Ödemeler', icon: <PaymentsIcon /> },
  { key: 'settings', label: 'Ayarlar', icon: <SettingsIcon /> },
]

const TAB_KEY = 'dernek.activeTab'

function isTab(value: string | null): value is Tab {
  return value === 'dashboard' || value === 'members' || value === 'payments' || value === 'settings'
}

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [tab, setTab] = useState<Tab>(() => {
    const saved = localStorage.getItem(TAB_KEY)
    return isTab(saved) ? saved : 'dashboard'
  })
  const [members, setMembers] = useState<Member[]>([])
  const [payments, setPayments] = useState<Payment[]>([])

  useEffect(() => {
    localStorage.setItem(TAB_KEY, tab)
  }, [tab])

  useEffect(() => {
    const unsubscribe = subscribeToAuth((current) => {
      setUser(current)
      setAuthLoading(false)
    })
    return unsubscribe
  }, [])

  useEffect(() => {
    if (!user) return
    const unsubscribeMembers = subscribeToMembers(user.email ?? '', setMembers)
    const unsubscribePayments = subscribeToPayments(user.email ?? '', setPayments)
    return () => {
      unsubscribeMembers()
      unsubscribePayments()
    }
  }, [user])

  if (authLoading) {
    return <div className="auth-page" />
  }

  if (!user) {
    return <AuthScreen />
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">Dernek Yönetimi</span>
          <nav className="tabs">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`tab ${tab === t.key ? 'active' : ''}`}
                onClick={() => setTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="content">
        {tab === 'dashboard' && <Dashboard members={members} payments={payments} />}
        {tab === 'members' && <Members members={members} payments={payments} user={user} />}
        {tab === 'payments' && <Payments members={members} payments={payments} user={user} />}
        {tab === 'settings' && <Settings user={user} members={members} payments={payments} />}
      </main>

      <nav className="bottom-nav">
        {BOTTOM_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`bottom-nav-item ${tab === t.key ? 'active' : ''}`}
            onClick={() => setTab(t.key)}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

export default App
