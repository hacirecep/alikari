import type { Member, Payment } from '../lib/types'
import { currencyFormat, currentMonthKey, monthLabel } from '../lib/utils'

interface Props {
  members: Member[]
  payments: Payment[]
}

function Dashboard({ members, payments }: Props) {
  const month = currentMonthKey()
  const activeMembers = members.filter((m) => m.active)
  const paidIdsThisMonth = new Set(
    payments.filter((p) => p.month === month).map((p) => p.memberId),
  )
  const unpaidActive = activeMembers.filter((m) => !paidIdsThisMonth.has(m.id))
  const expected = activeMembers.reduce((sum, m) => sum + m.monthlyFee, 0)
  const collectedThisMonth = payments
    .filter((p) => p.month === month)
    .reduce((sum, p) => sum + p.amount, 0)
  const collectedAllTime = payments.reduce((sum, p) => sum + p.amount, 0)
  const rate = expected > 0 ? Math.min(100, Math.round((collectedThisMonth / expected) * 100)) : 0

  const recentPayments = [...payments].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)

  const memberName = (id: string) => members.find((m) => m.id === id)?.name ?? 'Bilinmeyen üye'

  return (
    <div>
      <div className="page-title">
        <h1>Genel Durum</h1>
        <p>{monthLabel(month)} özeti</p>
      </div>

      <div className="card stats-card">
        <div className="stats-grid">
          <div className="stat-card stat-purple">
            <div className="label">Toplam Üye</div>
            <div className="value">{members.length}</div>
            <div className="sub">{activeMembers.length} aktif</div>
          </div>
          <div className="stat-card stat-blue">
            <div className="label">Bu Ay Beklenen</div>
            <div className="value">{currencyFormat(expected)}</div>
          </div>
          <div className="stat-card stat-green">
            <div className="label">Bu Ay Toplanan</div>
            <div className="value">{currencyFormat(collectedThisMonth)}</div>
            <div className="progress">
              <div style={{ width: `${rate}%` }} />
            </div>
            <div className="sub">%{rate} tahsilat</div>
          </div>
          <div className="stat-card stat-orange">
            <div className="label">Toplam Gelir</div>
            <div className="value">{currencyFormat(collectedAllTime)}</div>
          </div>
        </div>
      </div>

      <div className="section card">
        <h2>Bu Ay Ödemesi Bekleyenler ({unpaidActive.length})</h2>
        {unpaidActive.length === 0 ? (
          <div className="empty-state">Tüm aktif üyeler bu ayki yardımını ödedi.</div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Üye</th>
                  <th>Telefon</th>
                  <th>Aylık Tutar</th>
                </tr>
              </thead>
              <tbody>
                {unpaidActive.map((m) => (
                  <tr key={m.id}>
                    <td data-label="Üye">{m.name}</td>
                    <td data-label="Telefon">{m.phone || '-'}</td>
                    <td data-label="Aylık Tutar">{currencyFormat(m.monthlyFee)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="section card">
        <h2>Son Ödemeler</h2>
        {recentPayments.length === 0 ? (
          <div className="empty-state">Henüz kayıtlı ödeme yok.</div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Tarih</th>
                  <th>Üye</th>
                  <th>Ay</th>
                  <th>Tutar</th>
                </tr>
              </thead>
              <tbody>
                {recentPayments.map((p) => (
                  <tr key={p.id}>
                    <td data-label="Tarih">{p.date}</td>
                    <td data-label="Üye">{memberName(p.memberId)}</td>
                    <td data-label="Ay">{monthLabel(p.month)}</td>
                    <td data-label="Tutar">{currencyFormat(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default Dashboard
