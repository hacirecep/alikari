import { useState } from 'react'
import type { FormEvent } from 'react'
import type { User } from 'firebase/auth'
import type { Member, Payment } from '../lib/types'
import { addMember, deleteMember, deletePayment, updateMember } from '../lib/firestore'
import { currencyFormat, monthLabel, todayISO } from '../lib/utils'

interface Props {
  members: Member[]
  payments: Payment[]
  user: User
}

const emptyForm = {
  name: '',
  phone: '',
  address: '',
  monthlyFee: '',
  joinDate: todayISO(),
  active: true,
}

function Members({ members, payments, user }: Props) {
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [detailMember, setDetailMember] = useState<Member | null>(null)
  const [showForm, setShowForm] = useState(false)
  const defaultMonthlyFee = members[0]?.monthlyFee ?? 100

  const resetForm = () => {
    setForm({ ...emptyForm, joinDate: todayISO() })
    setEditingId(null)
  }

  const openAddForm = () => {
    setForm({ ...emptyForm, joinDate: todayISO(), monthlyFee: String(defaultMonthlyFee) })
    setEditingId(null)
    setError('')
    setShowForm(true)
  }

  const closeForm = () => {
    resetForm()
    setError('')
    setShowForm(false)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    const name = form.name.trim()
    const fee = Number(form.monthlyFee)
    if (!name || Number.isNaN(fee) || fee <= 0) return

    if (!editingId && members.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
      setError('Bu isimde bir üye zaten kayıtlı.')
      return
    }

    try {
      if (editingId) {
        await updateMember(editingId, {
          name,
          phone: form.phone.trim(),
          address: form.address.trim(),
          monthlyFee: fee,
          joinDate: form.joinDate,
          active: form.active,
        })
      } else {
        await addMember({
          accountEmail: user.email ?? '',
          name,
          phone: form.phone.trim(),
          address: form.address.trim(),
          monthlyFee: fee,
          joinDate: form.joinDate,
          active: form.active,
        })
      }
      resetForm()
      setShowForm(false)
    } catch {
      setError('Kaydedilemedi. Firestore güvenlik kurallarını kontrol edin.')
    }
  }

  const handleEdit = (m: Member) => {
    setEditingId(m.id)
    setForm({
      name: m.name,
      phone: m.phone,
      address: m.address,
      monthlyFee: String(m.monthlyFee),
      joinDate: m.joinDate,
      active: m.active,
    })
    setError('')
    setDetailMember(null)
    setShowForm(true)
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Bu üyeyi ve tüm ödeme kayıtlarını silmek istediğinize emin misiniz?')) return
    try {
      await Promise.all(payments.filter((p) => p.memberId === id).map((p) => deletePayment(p.id)))
      await deleteMember(id)
      setDetailMember(null)
    } catch {
      setError('Silinemedi. Firestore güvenlik kurallarını kontrol edin.')
    }
  }

  const toggleActive = (m: Member) => {
    updateMember(m.id, { active: !m.active })
  }

  const detailPayments = detailMember
    ? payments.filter((p) => p.memberId === detailMember.id).sort((a, b) => b.date.localeCompare(a.date))
    : []
  const detailTotalPaid = detailPayments.reduce((sum, p) => sum + p.amount, 0)

  return (
    <div>
      <div className="page-title">
        <h1>Üyeler</h1>
        <p>Üye bilgilerini ve aylık yardım tutarlarını yönetin</p>
      </div>

      <div className="card">
        <h2>Üye Listesi ({members.length})</h2>
        {members.length === 0 ? (
          <div className="empty-state">Henüz üye eklenmedi.</div>
        ) : (
          <>
            <div className="table-wrap members-desktop-table">
              <table className="data">
                <thead>
                  <tr>
                    <th>Ad Soyad</th>
                    <th>Telefon</th>
                    <th>Adres</th>
                    <th>Aylık Tutar</th>
                    <th>Katılım</th>
                    <th>Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td data-label="Ad Soyad">
                        <button type="button" className="member-name-link" onClick={() => setDetailMember(m)}>
                          {m.name}
                        </button>
                      </td>
                      <td data-label="Telefon">{m.phone || '-'}</td>
                      <td data-label="Adres">{m.address || '-'}</td>
                      <td data-label="Aylık Tutar">{currencyFormat(m.monthlyFee)}</td>
                      <td data-label="Katılım">{m.joinDate}</td>
                      <td data-label="Durum">
                        <button
                          type="button"
                          className={`badge ${m.active ? 'badge-success' : 'badge-danger'}`}
                          onClick={() => toggleActive(m)}
                        >
                          {m.active ? 'Aktif' : 'Pasif'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="members-mobile-list">
              {members.map((m) => (
                <div key={m.id} className="members-mobile-card">
                  <div className="member-summary">
                    <button type="button" className="member-name-link" onClick={() => setDetailMember(m)}>
                      {m.name}
                    </button>
                    <span className="member-join-mobile">Katılım {m.joinDate}</span>
                  </div>
                  <button
                    type="button"
                    className={`badge ${m.active ? 'badge-success' : 'badge-danger'}`}
                    onClick={() => toggleActive(m)}
                  >
                    {m.active ? 'Aktif' : 'Pasif'}
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <button type="button" className="fab" onClick={openAddForm} aria-label="Üye Ekle">
        +
      </button>

      {showForm && (
        <div className="modal-overlay" onClick={closeForm}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingId ? 'Üyeyi Düzenle' : 'Yeni Üye Ekle'}</h2>
              <button type="button" className="modal-close" onClick={closeForm} aria-label="Kapat">
                ×
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              {error && <div className="form-error">{error}</div>}
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="name">Ad Soyad</label>
                  <input
                    id="name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ad Soyad"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="phone">Telefon</label>
                  <input
                    id="phone"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="0532 000 00 00"
                  />
                </div>
                <div className="field">
                  <label htmlFor="address">Adres</label>
                  <input
                    id="address"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Adres"
                  />
                </div>
                {editingId && (
                  <div className="field">
                    <label htmlFor="fee">Aylık Tutar (₺)</label>
                    <input
                      id="fee"
                      type="number"
                      min="0"
                      step="1"
                      value={form.monthlyFee}
                      onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })}
                      placeholder="100"
                      required
                    />
                  </div>
                )}
                <div className="field">
                  <label htmlFor="joinDate">Katılım Tarihi</label>
                  <input
                    id="joinDate"
                    type="date"
                    value={form.joinDate}
                    onChange={(e) => setForm({ ...form, joinDate: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="active">Durum</label>
                  <select
                    id="active"
                    value={form.active ? 'active' : 'passive'}
                    onChange={(e) => setForm({ ...form, active: e.target.value === 'active' })}
                  >
                    <option value="active">Aktif</option>
                    <option value="passive">Pasif</option>
                  </select>
                </div>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  {editingId ? 'Kaydet' : 'Üye Ekle'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={closeForm}>
                  Vazgeç
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailMember && (
        <div className="modal-overlay" onClick={() => setDetailMember(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>{detailMember.name}</h2>
                <span className={`badge ${detailMember.active ? 'badge-success' : 'badge-danger'}`}>
                  {detailMember.active ? 'Aktif' : 'Pasif'}
                </span>
              </div>
              <div className="row-actions">
                <button type="button" className="btn btn-secondary btn-small" onClick={() => handleEdit(detailMember)}>
                  Düzenle
                </button>
                <button type="button" className="btn btn-danger btn-small" onClick={() => handleDelete(detailMember.id)}>
                  Sil
                </button>
                <button type="button" className="modal-close" onClick={() => setDetailMember(null)} aria-label="Kapat">
                  ×
                </button>
              </div>
            </div>

            <div className="member-detail-grid">
              <div className="member-detail-item">
                <div className="label">Kaydeden Hesap</div>
                <div className="value">{detailMember.accountEmail || '-'}</div>
              </div>
              <div className="member-detail-item">
                <div className="label">Telefon</div>
                <div className="value">{detailMember.phone || '-'}</div>
              </div>
              <div className="member-detail-item">
                <div className="label">Adres</div>
                <div className="value">{detailMember.address || '-'}</div>
              </div>
              <div className="member-detail-item">
                <div className="label">Aylık Tutar</div>
                <div className="value">{currencyFormat(detailMember.monthlyFee)}</div>
              </div>
              <div className="member-detail-item">
                <div className="label">Katılım Tarihi</div>
                <div className="value">{detailMember.joinDate}</div>
              </div>
              <div className="member-detail-item">
                <div className="label">Toplam Ödenen</div>
                <div className="value">{currencyFormat(detailTotalPaid)}</div>
              </div>
            </div>

            <h3>Ödeme Geçmişi</h3>
            {detailPayments.length === 0 ? (
              <div className="empty-state">Bu üyeye ait ödeme kaydı yok.</div>
            ) : (
              <>
                <div className="table-wrap member-detail-payments-desktop">
                  <table className="data">
                    <thead>
                      <tr>
                        <th>Tarih</th>
                        <th>Ay</th>
                        <th>Tutar</th>
                        <th>Not</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailPayments.map((p) => (
                        <tr key={p.id}>
                          <td data-label="Tarih">{p.date}</td>
                          <td data-label="Ay">{monthLabel(p.month)}</td>
                          <td data-label="Tutar">{currencyFormat(p.amount)}</td>
                          <td data-label="Not">{p.note || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="member-detail-payments-mobile-list">
                  {detailPayments.map((p) => (
                    <div key={p.id} className="member-detail-payment-card">
                      <div className="member-detail-payment-main">
                        <div className="member-detail-payment-month">{monthLabel(p.month)}</div>
                        <div className="member-detail-payment-meta">{p.date}</div>
                        {p.note && p.note !== '-' && <div className="member-detail-payment-meta">{p.note}</div>}
                      </div>
                      <div className="member-detail-payment-amount">{currencyFormat(p.amount)}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default Members
