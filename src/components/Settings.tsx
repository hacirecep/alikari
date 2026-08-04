import { useState } from 'react'
import type { FormEvent } from 'react'
import type { User } from 'firebase/auth'
import type { Member, Payment } from '../lib/types'
import { getProfile, logoutUser } from '../lib/auth'
import { updateMember } from '../lib/firestore'
import { buildFeeHistory, currentMonthKey, nextMonthKey } from '../lib/utils'

interface Props {
  user: User
  members: Member[]
  payments: Payment[]
}

function Settings({ user, members, payments }: Props) {
  const profile = getProfile(user.uid)
  const [monthlyFeeInput, setMonthlyFeeInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const handleBulkFeeUpdate = async (e: FormEvent) => {
    e.preventDefault()
    setMessage('')

    const nextFee = Number(monthlyFeeInput)
    if (Number.isNaN(nextFee) || nextFee <= 0) {
      setMessage('Geçerli bir aidat tutarı girin.')
      return
    }
    if (members.length === 0) {
      setMessage('Güncellenecek üye bulunamadı.')
      return
    }

    const shouldContinue = window.confirm(
      `${members.length} üyenin aylık aidatı bu aydan itibaren ${nextFee} olarak güncellenecek. Devam edilsin mi?`,
    )
    if (!shouldContinue) return

    setSaving(true)
    try {
      const effectiveMonth = currentMonthKey()
      const nextEffectiveMonth = nextMonthKey(effectiveMonth)
      await Promise.all(
        members.map((m) => {
          const hasPaymentThisMonth = payments.some((p) => p.memberId === m.id && p.month === effectiveMonth)
          const applyMonth = hasPaymentThisMonth ? nextEffectiveMonth : effectiveMonth
          return updateMember(m.id, {
            monthlyFee: nextFee,
            feeHistory: buildFeeHistory(m, nextFee, applyMonth),
          })
        }),
      )
      setMonthlyFeeInput('')
      setMessage(
        `Bu ay ödeme yapan üyelerde yeni aidat ${nextEffectiveMonth}, diğerlerinde ${effectiveMonth} itibarıyla ${nextFee} olarak uygulandı.`,
      )
    } catch {
      setMessage('Toplu güncelleme başarısız oldu. Firestore kurallarını kontrol edin.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className="page-title">
        <h1>Ayarlar</h1>
        <p>Hesap bilgilerinizi görüntüleyin ve oturumunuzu yönetin</p>
      </div>

      <div className="card">
        <h2>Profil Bilgileri</h2>
        <div className="member-detail-grid">
          <div className="member-detail-item">
            <div className="label">Ad Soyad</div>
            <div className="value">{user.displayName || 'Kullanıcı'}</div>
          </div>
          <div className="member-detail-item">
            <div className="label">E-posta</div>
            <div className="value">{user.email || '-'}</div>
          </div>
          <div className="member-detail-item">
            <div className="label">Telefon</div>
            <div className="value">{profile?.phone || '-'}</div>
          </div>
          <div className="member-detail-item">
            <div className="label">Adres</div>
            <div className="value">{profile?.address || '-'}</div>
          </div>
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-danger" onClick={() => logoutUser()}>
            Çıkış Yap
          </button>
        </div>
      </div>

      <div className="card section">
        <h2>Toplu Aidat Güncelle</h2>
        <p className="hint">Bu ay ödeme yapan üyelerde yeni tutar bir sonraki aydan başlar, geçmiş aylar aynı kalır.</p>
        <form onSubmit={handleBulkFeeUpdate}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="bulkFee">Yeni Aylık Aidat</label>
              <input
                id="bulkFee"
                type="number"
                min="0"
                step="1"
                value={monthlyFeeInput}
                onChange={(e) => setMonthlyFeeInput(e.target.value)}
                placeholder="Örn: 20"
                required
              />
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving || members.length === 0}>
              {saving ? 'Uygulanıyor...' : `Tüm Üyelere Uygula (${members.length})`}
            </button>
          </div>
          {message && <p className="hint">{message}</p>}
        </form>
      </div>
    </div>
  )
}

export default Settings
