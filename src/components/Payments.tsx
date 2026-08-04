import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { User } from 'firebase/auth'
import type { Member, Payment } from '../lib/types'
import { addPayment, deletePayment } from '../lib/firestore'
import { computeMemberDue, currencyFormat, currentMonthKey, monthLabel, todayISO } from '../lib/utils'

interface BulkPaymentItem {
  memberId: string
  memberName: string
  month: string
  dueAmount: number
  amount: string
  selected: boolean
}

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
  const [mode, setMode] = useState<'single' | 'bulk'>('single')
  const [selectedMonths, setSelectedMonths] = useState<string[]>([])
  const [filterMonth, setFilterMonth] = useState('all')
  const [filterMember, setFilterMember] = useState('all')
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [showBulkForm, setShowBulkForm] = useState(false)
  const [bulkSearch, setBulkSearch] = useState('')
  const [bulkDate, setBulkDate] = useState(todayISO())
  const [bulkNote, setBulkNote] = useState('')
  const [bulkItems, setBulkItems] = useState<BulkPaymentItem[]>([])
  const [bulkError, setBulkError] = useState('')

  const monthOptions = useMemo(() => {
    const set = new Set(payments.map((p) => p.month))
    set.add(currentMonthKey())
    return Array.from(set).sort().reverse()
  }, [payments])

  const selectedMember = members.find((m) => m.id === form.memberId) ?? null

  const memberDues = useMemo(() => {
    if (!selectedMember) return []
    return computeMemberDue(selectedMember, payments, currentMonthKey())
  }, [selectedMember, payments])

  const allDueItems = useMemo(
    () =>
      members
        .flatMap((member) =>
          computeMemberDue(member, payments, currentMonthKey()).map((due) => ({
            memberId: member.id,
            memberName: member.name,
            month: due.month,
            dueAmount: due.remaining,
          })),
        )
        .sort((a, b) => a.month.localeCompare(b.month) || a.memberName.localeCompare(b.memberName)),
    [members, payments],
  )

  const openAddForm = () => {
    setForm({ ...emptyForm, month: currentMonthKey(), date: todayISO() })
    setMode('single')
    setSelectedMonths([])
    setError('')
    setShowForm(true)
  }

  const openBulkForm = () => {
    setBulkItems(
      allDueItems.map((item) => ({
        ...item,
        amount: String(item.dueAmount),
        selected: false,
      })),
    )
    setBulkSearch('')
    setBulkDate(todayISO())
    setBulkNote('')
    setBulkError('')
    setShowBulkForm(true)
  }

  const closeForm = () => {
    setError('')
    setShowForm(false)
  }

  const closeBulkForm = () => {
    setBulkError('')
    setShowBulkForm(false)
  }

  const handleMemberChange = (memberId: string) => {
    const member = members.find((m) => m.id === memberId)
    setMode('single')
    setSelectedMonths([])
    setForm({ ...form, memberId, amount: member ? String(member.monthlyFee) : form.amount })
  }

  const enableBulkMode = () => {
    setMode('bulk')
    setSelectedMonths(memberDues.map((d) => d.month))
  }

  const toggleSelectedMonth = (month: string) => {
    setSelectedMonths((prev) => (prev.includes(month) ? prev.filter((m) => m !== month) : [...prev, month]))
  }

  const memberBulkTotal = memberDues
    .filter((d) => selectedMonths.includes(d.month))
    .reduce((sum, d) => sum + d.remaining, 0)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!form.memberId) return

    if (mode === 'bulk') {
      const monthsToPay = memberDues.filter((d) => selectedMonths.includes(d.month))
      if (monthsToPay.length === 0) return
      try {
        await Promise.all(
          monthsToPay.map((d) =>
            addPayment({
              accountEmail: user.email ?? '',
              memberId: form.memberId,
              month: d.month,
              amount: d.remaining,
              date: form.date,
              note: form.note.trim(),
            }),
          ),
        )
        setForm({ ...emptyForm, date: todayISO() })
        setMode('single')
        setSelectedMonths([])
        setShowForm(false)
      } catch {
        setError('Kaydedilemedi. Firestore güvenlik kurallarını kontrol edin.')
      }
      return
    }

    const amount = Number(form.amount)
    if (!form.month || Number.isNaN(amount) || amount <= 0) return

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

  const filteredBulkItems = bulkItems.filter((item) => {
    const q = bulkSearch.trim().toLocaleLowerCase('tr-TR')
    if (!q) return true
    return item.memberName.toLocaleLowerCase('tr-TR').includes(q) || monthLabel(item.month).toLocaleLowerCase('tr-TR').includes(q)
  })

  const visibleBulkKeys = new Set(filteredBulkItems.map((item) => `${item.memberId}:${item.month}`))
  const visibleSelectedCount = filteredBulkItems.filter((item) => item.selected).length
  const allVisibleSelected = filteredBulkItems.length > 0 && visibleSelectedCount === filteredBulkItems.length
  const selectedBulkItems = bulkItems.filter((item) => item.selected)
  const bulkTotal = selectedBulkItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)

  const toggleBulkItem = (memberId: string, month: string) => {
    setBulkItems((prev) =>
      prev.map((item) =>
        item.memberId === memberId && item.month === month ? { ...item, selected: !item.selected } : item,
      ),
    )
  }

  const setBulkItemAmount = (memberId: string, month: string, amount: string) => {
    setBulkItems((prev) =>
      prev.map((item) => (item.memberId === memberId && item.month === month ? { ...item, amount } : item)),
    )
  }

  const toggleSelectVisible = () => {
    setBulkItems((prev) =>
      prev.map((item) =>
        visibleBulkKeys.has(`${item.memberId}:${item.month}`) ? { ...item, selected: !allVisibleSelected } : item,
      ),
    )
  }

  const handleBulkSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setBulkError('')

    if (selectedBulkItems.length === 0) {
      setBulkError('Kaydetmek için en az bir borç seçin.')
      return
    }

    const invalidItem = selectedBulkItems.find((item) => {
      const amount = Number(item.amount)
      return Number.isNaN(amount) || amount <= 0 || amount > item.dueAmount
    })
    if (invalidItem) {
      setBulkError('Seçili kalemlerde tutar 0’dan büyük olmalı ve kalan borcu aşmamalı.')
      return
    }

    try {
      await Promise.all(
        selectedBulkItems.map((item) =>
          addPayment({
            accountEmail: user.email ?? '',
            memberId: item.memberId,
            month: item.month,
            amount: Number(item.amount),
            date: bulkDate,
            note: bulkNote.trim(),
          }),
        ),
      )
      closeBulkForm()
    } catch {
      setBulkError('Toplu ödemeler kaydedilemedi. Firestore güvenlik kurallarını kontrol edin.')
    }
  }

  const currentMonthDue = memberDues.find((d) => d.month === form.month)

  return (
    <div>
      <div className="page-title">
        <h1>Ödemeler</h1>
        <p>Aylık yardım ödemelerini kaydedin ve takip edin</p>
      </div>

      <div className="page-actions">
        <button type="button" className="btn btn-secondary" onClick={openBulkForm} disabled={allDueItems.length === 0}>
          Toplu Ödeme
        </button>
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
          <>
            <div className="table-wrap payments-desktop-table">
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

            <div className="payments-mobile-list">
              {filteredPayments.map((p) => (
                <div key={p.id} className="payments-mobile-card">
                  <div className="payment-mobile-main">
                    <div className="payment-mobile-name">{memberName(p.memberId)}</div>
                    <div className="payment-mobile-meta">
                      <span>{monthLabel(p.month)}</span>
                      <span>{p.date}</span>
                    </div>
                  </div>
                  <div className="payment-mobile-side">
                    <div className="payment-mobile-amount">{currencyFormat(p.amount)}</div>
                    <button type="button" className="btn btn-danger btn-small" onClick={() => handleDelete(p.id)}>
                      Sil
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <button type="button" className="fab" onClick={openAddForm} aria-label="Ödeme Kaydet">
        +
      </button>

      {showBulkForm && (
        <div className="modal-overlay" onClick={closeBulkForm}>
          <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Toplu Ödeme Girişi</h2>
                <p className="hint">Ödenmemiş aidatları seçin, tutarları girin ve tek seferde kaydedin.</p>
              </div>
              <button type="button" className="modal-close" onClick={closeBulkForm} aria-label="Kapat">
                ×
              </button>
            </div>
            <form onSubmit={handleBulkSubmit}>
              {bulkError && <div className="form-error">{bulkError}</div>}
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="bulkDate">Ortak Ödeme Tarihi</label>
                  <input id="bulkDate" type="date" value={bulkDate} onChange={(e) => setBulkDate(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="bulkNote">Ortak Not</label>
                  <input
                    id="bulkNote"
                    value={bulkNote}
                    onChange={(e) => setBulkNote(e.target.value)}
                    placeholder="İsteğe bağlı"
                  />
                </div>
              </div>

              <div className="bulk-toolbar">
                <input
                  className="bulk-search"
                  value={bulkSearch}
                  onChange={(e) => setBulkSearch(e.target.value)}
                  placeholder="Üye veya dönem ara"
                />
                <label className="bulk-select-all">
                  <input type="checkbox" checked={allVisibleSelected} onChange={toggleSelectVisible} />
                  <span>Tümünü Seç</span>
                </label>
              </div>

              {filteredBulkItems.length === 0 ? (
                <div className="empty-state">Seçilebilecek gecikmiş borç bulunamadı.</div>
              ) : (
                <div className="bulk-table-wrap">
                  <table className="data bulk-table">
                    <thead>
                      <tr>
                        <th></th>
                        <th>Üye</th>
                        <th>Dönem</th>
                        <th>Kalan Borç</th>
                        <th>Ödenecek</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBulkItems.map((item) => (
                        <tr key={`${item.memberId}:${item.month}`} className={item.selected ? 'bulk-row-selected' : ''}>
                          <td data-label="Seç">
                            <input
                              type="checkbox"
                              checked={item.selected}
                              onChange={() => toggleBulkItem(item.memberId, item.month)}
                            />
                          </td>
                          <td data-label="Üye">{item.memberName}</td>
                          <td data-label="Dönem">{monthLabel(item.month)}</td>
                          <td data-label="Kalan Borç">{currencyFormat(item.dueAmount)}</td>
                          <td data-label="Ödenecek">
                            <input
                              className="bulk-amount-input"
                              type="number"
                              min="0"
                              max={item.dueAmount}
                              step="1"
                              value={item.amount}
                              onChange={(e) => setBulkItemAmount(item.memberId, item.month, e.target.value)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="bulk-footer">
                <div className="bulk-summary">
                  {selectedBulkItems.length} seçili · Toplam <strong>{currencyFormat(bulkTotal)}</strong>
                </div>
                <div className="form-actions">
                  <button type="button" className="btn btn-secondary" onClick={closeBulkForm}>
                    İptal
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={selectedBulkItems.length === 0}>
                    {selectedBulkItems.length} Ödemeyi Kaydet
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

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
              </div>

              {selectedMember && memberDues.length > 0 && (
                <div className="payment-mode">
                  <button
                    type="button"
                    className={`mode-btn ${mode === 'single' ? 'active' : ''}`}
                    onClick={() => setMode('single')}
                  >
                    Tek Ay
                  </button>
                  <button type="button" className={`mode-btn ${mode === 'bulk' ? 'active' : ''}`} onClick={enableBulkMode}>
                    Toplu Ödeme ({memberDues.length} ay gecikmiş)
                  </button>
                </div>
              )}

              {mode === 'bulk' && selectedMember ? (
                <>
                  <div className="bulk-months">
                    {memberDues.map((d) => (
                      <label key={d.month} className="bulk-month-row">
                        <input
                          type="checkbox"
                          checked={selectedMonths.includes(d.month)}
                          onChange={() => toggleSelectedMonth(d.month)}
                        />
                        <span className="bulk-month-label">{monthLabel(d.month)}</span>
                        <span className="bulk-month-amount">
                          {currencyFormat(d.remaining)}
                          {d.remaining < d.fee ? ' (kısmi ödenmiş)' : ''}
                        </span>
                      </label>
                    ))}
                  </div>
                  <div className="form-grid">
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
                  <p className="hint">
                    Seçili {selectedMonths.length} ay için toplam <strong>{currencyFormat(memberBulkTotal)}</strong> kaydedilecek.
                  </p>
                </>
              ) : (
                <>
                  <div className="form-grid">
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
                  {currentMonthDue && (
                    <p className="hint">
                      {monthLabel(currentMonthDue.month)} için kalan borç: <strong>{currencyFormat(currentMonthDue.remaining)}</strong>.
                      Tutarı daha düşük girerek kısmi ödeme kaydedebilirsiniz.
                    </p>
                  )}
                </>
              )}

              <div className="form-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={members.length === 0 || (mode === 'bulk' && selectedMonths.length === 0)}
                >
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
