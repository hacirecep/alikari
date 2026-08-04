import type { Member, Payment } from '../lib/types'
import { computeMemberDue, currencyFormat, currentMonthKey, monthLabel } from '../lib/utils'

interface Props {
  members: Member[]
  payments: Payment[]
}

function Dashboard({ members, payments }: Props) {
  const month = currentMonthKey()
  const activeMembers = members.filter((m) => m.active)
  const expected = activeMembers.reduce((sum, m) => sum + m.monthlyFee, 0)
  const collectedThisMonth = payments
    .filter((p) => p.month === month)
    .reduce((sum, p) => sum + p.amount, 0)
  const collectedAllTime = payments.reduce((sum, p) => sum + p.amount, 0)
  const rate = expected > 0 ? Math.min(100, Math.round((collectedThisMonth / expected) * 100)) : 0

  const dueList = activeMembers.map((m) => {
    const monthDues = computeMemberDue(m, payments, month)
    const overdueMonths = monthDues.filter((d) => d.month < month)
    const currentUnpaid = monthDues.some((d) => d.month === month)
    const debt = monthDues.reduce((sum, d) => sum + d.remaining, 0)
    return { member: m, overdueMonths, currentUnpaid, debt }
  })

  const overdueMembers = dueList.filter((d) => d.overdueMonths.length > 0)
  const upcomingMembers = dueList.filter((d) => d.overdueMonths.length === 0 && d.currentUnpaid)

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
        <h2>Geciken Üyeler ({overdueMembers.length})</h2>
        {overdueMembers.length === 0 ? (
          <div className="empty-state">Geciken ödemesi olan üye yok.</div>
        ) : (
          <>
            <div className="table-wrap dashboard-overdue-desktop">
              <table className="data">
                <thead>
                  <tr>
                    <th>Üye</th>
                    <th>Telefon</th>
                    <th>Gecikme</th>
                    <th>Borç</th>
                  </tr>
                </thead>
                <tbody>
                  {overdueMembers.map(({ member: m, overdueMonths, debt }) => (
                    <tr key={m.id}>
                      <td data-label="Üye">{m.name}</td>
                      <td data-label="Telefon">{m.phone || '-'}</td>
                      <td data-label="Gecikme">
                        <span className="badge badge-danger">{overdueMonths.length} ay</span>
                      </td>
                      <td data-label="Borç">{currencyFormat(debt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="dashboard-overdue-mobile-list">
              {overdueMembers.map(({ member: m, overdueMonths, debt }) => (
                <div key={m.id} className="dashboard-overdue-mobile-card">
                  <div className="dashboard-overdue-main">
                    <div className="dashboard-overdue-name">{m.name}</div>
                    <div className="dashboard-overdue-meta">{overdueMonths.length} ay gecikme</div>
                  </div>
                  <div className="dashboard-overdue-amount">{currencyFormat(debt)}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="section card">
        <h2>Yaklaşan Ödemeler ({upcomingMembers.length})</h2>
        {upcomingMembers.length === 0 ? (
          <div className="empty-state">Bu ay için bekleyen ödeme yok.</div>
        ) : (
          <>
            <div className="table-wrap dashboard-upcoming-desktop">
              <table className="data">
                <thead>
                  <tr>
                    <th>Üye</th>
                    <th>Telefon</th>
                    <th>Aylık Tutar</th>
                  </tr>
                </thead>
                <tbody>
                  {upcomingMembers.map(({ member: m }) => (
                    <tr key={m.id}>
                      <td data-label="Üye">{m.name}</td>
                      <td data-label="Telefon">{m.phone || '-'}</td>
                      <td data-label="Aylık Tutar">{currencyFormat(m.monthlyFee)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="dashboard-upcoming-mobile-list">
              {upcomingMembers.map(({ member: m }) => (
                <div key={m.id} className="dashboard-simple-mobile-card">
                  <div className="dashboard-simple-main">
                    <div className="dashboard-simple-name">{m.name}</div>
                    <div className="dashboard-simple-meta">Bu ay bekleniyor</div>
                  </div>
                  <div className="dashboard-simple-amount">{currencyFormat(m.monthlyFee)}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="section card">
        <h2>Son Ödemeler</h2>
        {recentPayments.length === 0 ? (
          <div className="empty-state">Henüz kayıtlı ödeme yok.</div>
        ) : (
          <>
            <div className="table-wrap dashboard-recent-desktop">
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

            <div className="dashboard-recent-mobile-list">
              {recentPayments.map((p) => (
                <div key={p.id} className="dashboard-simple-mobile-card">
                  <div className="dashboard-simple-main">
                    <div className="dashboard-simple-name">{memberName(p.memberId)}</div>
                    <div className="dashboard-simple-meta">
                      {monthLabel(p.month)} · {p.date}
                    </div>
                  </div>
                  <div className="dashboard-simple-amount">{currencyFormat(p.amount)}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default Dashboard
