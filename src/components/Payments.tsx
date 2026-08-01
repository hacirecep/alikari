import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { User } from 'firebase/auth'
import type { Member, Payment } from '../lib/types'
import { addPayment, deletePayment } from '../lib/firestore'
import { currencyFormat, currentMonthKey, monthLabel, todayISO } from '../lib/utils'

interface Props {
  members: Member[]
  payments: Payment[]
  user: User
}

const emptyForm = {
  memberId: '',
  month: currentMonthKey(),
  amount: '',
  date: todayISO(),
  note: '',
}

function Payments({ members, payments, user }: Props) {
  const [form, setForm] = useState(emptyForm)
  const [filterMonth, setFilterMonth] = useState('all')
  const [filterMember, setFilterMember] = useState('all')
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)

  const monthOptions = useMemo(() => {
    const set = new Set(payments.map((p) => p.month))
    set.add(currentMonthKey())
    return Array.from(set).sort().reverse()
  }, [payments])

  const openAddForm = () => {
    setForm({ ...emptyForm, month: currentMonthKey(), date: todayISO() })
    setError('')
    setShowForm(true)
  }

  const closeForm = () => {
    setError('')
    setShowForm(false)
  }

  const handleMemberChange = (memberId: string) => {
    const member = members.find((m) => m.id === memberId)
    setForm({ ...form, memberId, amount: member ? String(member.monthlyFee) : form.amount })
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    const amount = Number(form.amount)
    if (!form.memberId || !form.month || Number.isNaN(amount) || amount <= 0) return

    try {
      await addPayment({
        accountEmail: user.email ?? '',
        memberId: form.memberId,
        month: form.month,
        amount,
        date: form.date,
        note: form.note.trim(),
      })
      setForm({ ...emptyForm, month: form.month, date: todayISO() })
      setShowForm(false)
    } catch {
      setError('Kaydedilemedi. Firestore güvenlik kurallarını kontrol edin.')
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Bu ödeme kaydını silmek istediğinize emin misiniz?')) return
    try {
      await deletePayment(id)
    } catch {
      setError('Silinemedi. Firestore güvenlik kurallarını kontrol edin.')
    }
  }

  const memberName = (id: string) => members.find((m) => m.id === id)?.name ?? 'Bilinmeyen üye'

  const filteredPayments = payments
    .filter((p) => filterMonth === 'all' || p.month === filterMonth)
    .filter((p) => filterMember === 'all' || p.memberId === filterMember)
    .sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div>
      <div className="page-title">
        <h1>Ödemeler</h1>
        <p>Aylık yardım ödemelerini kaydedin ve takip edin</p>
      </div>

      <div className="card">
        <h2>Ödeme Geçmişi ({filteredPayments.length})</h2>
        <div className="filters">
          <select value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)}>
            <option value="all">Tüm Aylar</option>
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
          <select value={filterMember} onChange={(e) => setFilterMember(e.target.value)}>
            <option value="all">Tüm Üyeler</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        {filteredPayments.length === 0 ? (
          <div className="empty-state">Kayıt bulunamadı.</div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Tarih</th>
                  <th>Üye</th>
                  <th>Ay</th>
                  <th>Tutar</th>
                  <th>Not</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filteredPayments.map((p) => (
                  <tr key={p.id}>
                    <td data-label="Tarih">{p.date}</td>
                    <td data-label="Üye">{memberName(p.memberId)}</td>
                    <td data-label="Ay">{monthLabel(p.month)}</td>
                    <td data-label="Tutar">{currencyFormat(p.amount)}</td>
                    <td data-label="Not">{p.note || '-'}</td>
                    <td data-label="İşlem">
                      <button type="button" className="btn btn-danger btn-small" onClick={() => handleDelete(p.id)}>
                        Sil
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <button type="button" className="fab" onClick={openAddForm} aria-label="Ödeme Kaydet">
        +
      </button>

      {showForm && (
        <div className="modal-overlay" onClick={closeForm}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Ödeme Kaydet</h2>
              <button type="button" className="modal-close" onClick={closeForm} aria-label="Kapat">
                ×
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              {error && <div className="form-error">{error}</div>}
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="member">Üye</label>
                  <select id="member" value={form.memberId} onChange={(e) => handleMemberChange(e.target.value)} required>
                    <option value="">Seçiniz</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                        {!m.active ? ' (pasif)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="month">Ay</label>
                  <input
                    id="month"
                    type="month"
                    value={form.month}
                    onChange={(e) => setForm({ ...form, month: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="amount">Tutar (₺)</label>
                  <input
                    id="amount"
                    type="number"
                    min="0"
                    step="1"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="date">Ödeme Tarihi</label>
                  <input
                    id="date"
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="note">Not</label>
                  <input
                    id="note"
                    value={form.note}
                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                    placeholder="İsteğe bağlı"
                  />
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={members.length === 0}>
                  Ödeme Kaydet
                </button>
                <button type="button" className="btn btn-secondary" onClick={closeForm}>
                  Vazgeç
                </button>
              </div>
              {members.length === 0 && <p className="hint">Ödeme kaydetmek için önce üye eklemelisiniz.</p>}
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default Payments
